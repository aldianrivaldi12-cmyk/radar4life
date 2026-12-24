import type { ReactNode } from "react";
import { type Sale, endOf, startOf } from "./sales";

/* The sales as a wall calendar: every shop is a bar from its first to its last day. A shop that gave no last day gets a bar that fades, never a guessed end. */
const DAY = 86400, dm = (t: number, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", ...o });
export function SaleCalendar({ sales, now, pic, proof }: { sales: Sale[]; now: number; pic: (s: Sale) => ReactNode; proof: (s: Sale) => ReactNode }) {
  const from = Math.floor(now / DAY) * DAY, to = Math.max(from + 28 * DAY, ...sales.filter(s => s.end).map(endOf)), x = (t: number) => Math.max(0, Math.min(100, ((t - from) / (to - from)) * 100));
  const weeks = Array.from({ length: Math.ceil((to - from) / (7 * DAY)) }, (_, k) => from + k * 7 * DAY);
  const list = [...sales].sort((a, b) => Number(!a.end) - Number(!b.end) || (a.end ? endOf(a) - endOf(b) : a.shop.localeCompare(b.shop)));
  return <div className="cl">
    <div className="clDays" aria-hidden="true">{weeks.map((w, k) => <span key={w} style={{ left: `${x(w)}%` }}><b>{dm(w, { day: "numeric" })}</b><small>{k ? dm(w, { month: "short" }) : "Today"}</small></span>)}</div>
    <ul>{list.map(s => { const a = x(startOf(s)), e = s.end ? x(endOf(s)) : Math.min(100, a + 34); return <li key={s.id}>
      <div className="clWho">{pic(s)}<a href={s.url} target="_blank" rel="noopener noreferrer"><b>{s.shop}</b><span>{s.what}</span></a>{proof(s)}</div>
      <div className={"clBar" + (s.end ? "" : " open") + (startOf(s) > now ? " later" : "")}><i style={{ left: `${a}%`, width: `${Math.max(3, e - a)}%` }} /><small style={e > 52 ? { right: `${100 - e}%` } : { left: `${e}%` }} className={e > 52 ? "in" : ""}>{startOf(s) > now ? `from ${dm(startOf(s))}${s.end ? ` to ${dm(endOf(s))}` : ""}` : s.end ? `until ${dm(endOf(s))}` : "no end date given"}</small></div>
      {s.note && now < startOf(s) + 4 * DAY && <p>{s.note}</p>}
    </li>; })}</ul>
  </div>;
}
