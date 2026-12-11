import { useEffect, useMemo, useState } from "react";
import { navigate } from "./lib";
import { EMPTY, answered, daysOut, match, totals, type Ans, type Ben, type Extra, type Kid, type Match } from "./saver";

const KEY = "r4l_saver";
const load = (): Ans => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return EMPTY; } };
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

function Card({ m, n }: { m: Match; n: number }) {
  return (
    <a className={"svCard" + (m.sure ? " sure" : "")} style={{ ["--n" as string]: n }} href={m.url} target="_blank" rel="noopener noreferrer">
      <b>{m.title}</b>
      <span className="svVal">{m.value}</span>
      <span className="svWhy">{m.why}</span>
      <span className="svHow">{m.how}</span>
      <span className="svSrc">Official source: {m.src} ↗</span>
    </a>
  );
}

export function SaverPage() {
  const [a, setA] = useState<Ans>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private mode */ } }, [a]);
  const ready = answered(a);
  const m = useMemo(() => (ready ? match(a) : []), [a, ready]);
  const t = totals(m);
  const likely = m.filter(x => x.sure), maybe = m.filter(x => !x.sure);
  const set = <K extends keyof Ans>(k: K, v: Ans[K]) => setA(p => ({ ...p, [k]: v }));
  return (
    <div className="saver">
      <section className="rHero">
        <div className="hGridBg" aria-hidden="true" />
        <span className="rKick">Savings Finder</span>
        <h2>What could you be saving?</h2>
        <p>Answer a few taps. We list the official help, discounts and cards that fit you. Your answers stay on this phone.</p>
      </section>

      <Q title="Where do you live?" opts={[["eng", "England"], ["sco", "Scotland"], ["wal", "Wales"], ["ni", "Northern Ireland"]]} val={a.nation} set={v => set("nation", v)} />
      <Q title="Who lives with you?" opts={[["alone", "Just me"], ["couple", "Me and a partner"], ["family", "Family with children"]]} val={a.home} set={v => set("home", v)} />
      <QM<Kid> title="Children or pregnancy" hint="Pick all that apply, or skip." opts={[["preg", "Pregnant"], ["u4", "Under 4"], ["s4_7", "Age 4 to 7"], ["s8_11", "Age 8 to 11"], ["t12_16", "Age 12 to 16"]]} val={a.kids} toggle={v => set("kids", flip(a.kids, v))} />
      <Q title="Your age" opts={[["u26", "Under 26"], ["a26_30", "26 to 30"], ["a31_59", "31 to 59"], ["a60_65", "60 to 65"], ["a66", "66 or over"]]} val={a.age} set={v => set("age", v)} />
      <QM<Ben> title="Benefits you get" hint="Pick all that apply, or skip if none or not sure." opts={[["uc", "Universal Credit"], ["pc", "Pension Credit"], ["other", "Other (Income Support, JSA, ESA)"]]} val={a.ben} toggle={v => set("ben", flip(a.ben, v))} />
      <QM<Extra> title="Good to know" opts={[["work", "I work and pay for childcare"], ["banded", "My home is council tax band A to D"], ["disab", "I have a disability"]]} val={a.extra} toggle={v => set("extra", flip(a.extra, v))} />

      {!ready && <p className="svNudge">Answer the first, second and fourth questions to see your list.</p>}
      {ready && (
        <>
          <section className="svTotal" aria-live="polite">
            <small>Counted from official fixed amounts</small>
            <b>{t.sure > 0 ? `About £${t.sure}` : "Money-saving help for you"}</b>
            <span>{t.sure > 0 ? "you may be owed this winter, before the other help below." : "Amounts below come from each official page."}{t.upTo > 0 && ` Plus up to £${t.upTo.toLocaleString("en-GB")} a year per child on childcare.`}</span>
          </section>
          {likely.length > 0 && <><h3 className="svH">Likely for you<small>{likely.length}</small></h3>{likely.map((x, i) => <Card key={x.id} m={x} n={i} />)}</>}
          {maybe.length > 0 && <><h3 className="svH">Worth checking<small>{maybe.length}</small></h3>{maybe.map((x, i) => <Card key={x.id} m={x} n={i} />)}</>}
          {daysOut(a).length > 0 && <>
            <h3 className="svH">£1 days out<small>{daysOut(a).length}</small></h3>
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
        {ready && <button type="button" className="ghost" onClick={() => setA(EMPTY)}>Clear my answers</button>}
      </div>
      <p className="svFine">This is a guide, not advice. Rules and amounts change, so check the official page before you claim. We earn nothing from these links.</p>
    </div>
  );
}
