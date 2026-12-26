import { Say } from "./Say";
import { Scene } from "./Scene";
import { useEffect, useState } from "react";
import { CalendarPlus, Check, ExternalLink, Share2 } from "lucide-react";

import { downloadIcs } from "./ics";
import { navigate } from "./lib";

// Figures: Ofgem, "Summary of changes to the energy price cap, 1 January to 31 March 2027" (typical yearly bill). Read 13 Dec 2026.
const PAY = [
  { id: "dd", label: "Direct Debit", was: 1723, now: 2166 },
  { id: "pp", label: "Prepayment", was: 1678, now: 2108 },
  { id: "sc", label: "Pay when billed", was: 1861, now: 2328 },
] as const;
const OFGEM = "https://www.ofgem.gov.uk/news/changes-energy-price-cap-between-1-january-and-31-march-2027";
const HEP = "https://www.gov.uk/government/news/100-household-energy-payment-factsheet";
const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const SHARE = "Energy prices go up on 1 January. A quick checklist for your home: https://radar4life.com/january";

const Out = ({ href, children }: { href: string; children: React.ReactNode }) =>
  <a className="jnLink" href={href} target="_blank" rel="noopener noreferrer">{children}<ExternalLink size={14} aria-hidden="true" /></a>;

type Nation = "eng" | "sco" | "wal" | "ni";
type Pay = (typeof PAY)[number]["id"] | "fix";
type Answers = { nation: Nation; pay: Pay; smart: boolean; done: string[] };
const KEY = "r4l-january";
const START: Answers = { nation: "eng", pay: "dd", smart: false, done: [] };
const load = (): Answers => { try { return { ...START, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return START; } };

function Choice<T extends string | boolean>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <fieldset className="jnAsk"><legend>{label}</legend>
      <div>{options.map(([v, l]) => <button key={String(v)} type="button" className={v === value ? "on" : ""} aria-pressed={v === value} onClick={() => onPick(v)}>{l}</button>)}</div>
    </fieldset>
  );
}

export function JanuaryPage() {
  const [a, setA] = useState<Answers>(load);
  const [bill, setBill] = useState("");
  const set = (x: Partial<Answers>) => setA(o => ({ ...o, ...x }));
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private mode: answers just are not kept */ } }, [a]);
  useEffect(() => { document.title = "January Shield: get ready for the 1 January energy price rise | Radar4Life"; }, []);

  const gb = a.nation !== "ni";
  const p = PAY.find(x => x.id === a.pay);
  const amount = Number(bill);
  const next = p && amount > 0 && amount < 10000 ? amount * p.now / p.was : null;
  const days = Math.ceil((Date.UTC(2027, 0, 1) - Date.now()) / 86400000);
  const meter = !!p && p.id !== "pp" && !a.smart;
  const skipped = a.pay === "fix" ? "Your fixed price does not change on 1 January, so there is no new cost to work out and no meter deadline. Check when your fix ends."
    : a.pay === "pp" ? "You pay up front, so there is no 31 December meter reading to send."
    : a.smart ? "Your working smart meter sends readings for you, so there is nothing to send on 31 December." : null;

  const steps: { id: string; title: string; body: React.ReactNode }[] = [];
  if (p) steps.push({ id: "cost", title: "See your new monthly cost", body: <>
    <p>A typical home paying this way goes from <b>{gbp(p.was)}</b> to <b>{gbp(p.now)}</b> a year.</p>
    <label className="jnBill">What you pay now for gas and electricity, per month
      <span><em>£</em><input type="number" inputMode="decimal" min="0" value={bill} onChange={e => setBill(e.target.value)} placeholder="for example 120" /></span>
    </label>
    {next != null && <output className="jnOut"><small>Same energy at January prices</small><b>about {gbp(next)} a month</b><span>{gbp(next - amount)} more</span></output>}
    <p className="jnFine">A rough guide. Your own figure depends on your home and tariff, and a Direct Debit may change at a different time.</p>
  </> });
  if (meter) steps.push({ id: "meter", title: "Send a meter reading on 31 December", body: <>
    <p>Photograph your meter and send the numbers to your supplier. Then December is not billed at January prices.</p>
    <button type="button" className="jnBtn" onClick={() => downloadIcs("meter")}><CalendarPlus size={18} aria-hidden="true" />Remind me on 31 December</button>
  </> });
  if (a.nation === "eng") steps.push({ id: "hep", title: "Get your £100", body: <>
    <p>For homes in council tax <b>bands A to D</b>. Payments start 4 January. If your council asks for bank details, send them by <b>1 March 2027</b>.</p>
    <p className="jnWarn">Only use your council's own website. Never reply to a text or email offering the money.</p>
    <Out href="https://www.gov.uk/council-tax-bands">Check my council tax band</Out>
    <Out href={HEP}>Official GOV.UK details</Out>
    <button type="button" className="jnBtn ghosty" onClick={() => downloadIcs("hep")}><CalendarPlus size={18} aria-hidden="true" />Remind me of the dates</button>
  </> });
  if (a.nation === "wal") steps.push({ id: "wal", title: "Get your £100 in Wales", body: <>
    <p>For homes in council tax <b>bands A to D</b>, and for anyone who gets Council Tax Reduction, in any band. Paid from January. Most people who pay by Direct Debit do nothing.</p>
    <Out href="https://www.gov.wales/household-energy-payment-scheme-wales-2026">Official GOV.WALES details of the £100</Out>
    <p>Heat with <b>oil or LPG</b> and get Council Tax Reduction? There is also a one-off <b>£250</b>. Apply by 28 February 2027 if your council invites you.</p>
    <Out href="https://www.gov.wales/node/80825">Official GOV.WALES details of the £250</Out>
  </> });
  if (a.nation === "sco") steps.push({ id: "sco", title: "Get your £100 in Scotland", body: <>
    <p>Scotland gives the £100 as a <b>credit on your council tax account</b>, not as money in your bank. It is for bands A to D, and for some homes in higher bands that get Council Tax Reduction. Councils aim to add it before the end of March.</p>
    <p className="jnWarn">Only use your council's own website. Never reply to a text or email offering the money.</p>
    <Out href="https://www.gov.scot/publications/local-government-finance-circular-11-2026-gbp100-energy-payment-guidance-for-local-authorities/">Official GOV.SCOT details</Out>
  </> });
  const todo = steps.filter(s => !a.done.includes(s.id)).length;
  const tick = (id: string) => set({ done: a.done.includes(id) ? a.done.filter(x => x !== id) : [...a.done, id] });

  return (
    <div className="jn">
      <Scene id="january" title="Wrap up before bills go up" big={days > 0 ? String(days) : "26%"} unit={days > 0 ? (days > 1 ? "days left" : "day left") : "more, in force now"} seal={{ big: "£100", post: "for many homes" }}><p>Energy prices rise 26% on 1 January for a typical home.</p></Scene>

      <section className="jnStep">
        <h3><Say>First, tell us about your home</Say></h3>
        <Choice<Nation> label="Where do you live?" value={a.nation} onPick={nation => set({ nation })} options={[["eng", "England"], ["sco", "Scotland"], ["wal", "Wales"], ["ni", "N. Ireland"]]} />
        {gb && <Choice<Pay> label="How do you pay for energy?" value={a.pay} onPick={pay => set({ pay })} options={[["dd", "Direct Debit"], ["pp", "Prepayment"], ["sc", "When billed"], ["fix", "Fixed tariff"]]} />}
        {gb && (a.pay === "dd" || a.pay === "sc") && <Choice<boolean> label="Do you have a working smart meter?" value={a.smart} onPick={smart => set({ smart })} options={[[false, "No"], [true, "Yes"]]} />}
        <p className="jnFine">Your answers stay on this device.</p>
      </section>

      {!gb ? <section className="jnStep"><p>This price rise is for England, Scotland and Wales. Northern Ireland has its own energy prices, so these checks do not apply to you.</p></section> : <>
        <div className="jnCount" aria-live="polite"><h3><Say>Your checklist</Say></h3><span>{todo === 0 ? "All done" : `${todo} to do`}</span></div>
        {skipped && <p className="jnSkip">{skipped}</p>}
        {steps.map((s, i) => { const done = a.done.includes(s.id); return (
          <section key={s.id} className={"jnStep" + (done ? " done" : "")}>
            <h3><i>{done ? <Check size={16} aria-hidden="true" /> : i + 1}</i>{s.title}</h3>
            {!done && s.body}
            <button type="button" className="jnTick" aria-pressed={done} onClick={() => tick(s.id)}>{done ? "Done. Tap to open again" : "Mark as done"}</button>
          </section>); })}
        <section className="jnStep">
          <h3><Say>Cannot pay? Get help</Say></h3>
          <p>Tell your supplier early and ask for a payment plan you can afford.</p>
          <Out href="https://www.citizensadvice.org.uk/consumer/energy/energy-supply/get-help-paying-your-bills/">Citizens Advice: help with energy bills</Out>
          {a.nation === "eng" && <Out href="https://www.gov.uk/find-local-council">Emergency help from your council</Out>}
          {a.nation === "sco" && <Out href="https://www.mygov.scot/scottish-welfare-fund">Scottish Welfare Fund (crisis grant)</Out>}
          {a.nation === "wal" && <Out href="https://www.gov.wales/get-help-unexpected-costs-such-food-and-heating">Discretionary Assistance Fund</Out>}
          <button type="button" className="jnBtn ghosty" onClick={() => navigate("/savings")}>Check other money I can claim</button>
        </section>
      </>}

      <section className="jnShare">
        <h3><Say>Know someone who needs this?</Say></h3>
        <a className="jnBtn solid" href={"https://wa.me/?text=" + encodeURIComponent(SHARE)} target="_blank" rel="noopener noreferrer"><Share2 size={18} aria-hidden="true" />Share on WhatsApp</a>
      </section>

      <p className="jnFine">Checked 13 December 2026 against <a href={OFGEM} target="_blank" rel="noopener noreferrer">Ofgem</a> and official government pages. A guide, not financial advice.</p>
    </div>
  );
}
