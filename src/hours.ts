import { ukClock, ukMonthDay } from "./today";
// A small reader for OpenStreetMap opening_hours ("Mo-Sa 10:00-17:00; Su 11:00-16:00", "24/7"). Anything it cannot read safely gives null (unknown).
const D = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
type Span = [number, number]; // minutes from midnight

function dayList(s: string): number[] | null {
  const out: number[] = [];
  for (const part of s.split(",")) {
    const m = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/.exec(part.trim());
    if (!m) return null;
    const a = D.indexOf(m[1]), b = m[2] ? D.indexOf(m[2]) : a;
    for (let i = a; ; i = (i + 1) % 7) { out.push(i); if (i === b) break; }
  }
  return out;
}
const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

export function parseHours(raw: string): (Span[] | null)[] | null {
  const week: (Span[] | null)[] = [null, null, null, null, null, null, null]; // null = no rule yet
  // "|| second floor hours" and quoted notes are extras: the first set is the place itself.
  const txt = raw.split("||")[0].replace(/"[^"]*"/g, " ").trim();
  if (txt === "24/7") return D.map(() => [[0, 1440]] as Span[]);
  for (const rule of txt.split(";")) {
    const r = rule.trim();
    if (!r) continue;
    if (/^(PH|SH)\b/.test(r)) continue; // holidays are not handled; the page says hours may differ
    const m = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?\s*(.*)$/.exec(r);
    if (!m) return null;
    const days = m[1] ? dayList(m[1]) : [0, 1, 2, 3, 4, 5, 6];
    if (!days) return null;
    const rest = m[2].trim();
    let spans: Span[];
    if (/^(off|closed)$/i.test(rest)) spans = [];
    else if (rest === "") return null;
    else {
      spans = [];
      for (const t of rest.split(",")) {
        const x = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/.exec(t.trim());
        if (!x) return null;
        let a = mins(x[1]), b = mins(x[2]);
        if (b <= a) b += 1440; // runs past midnight
        spans.push([a, b]);
      }
    }
    for (const d of days) week[d] = spans;
  }
  return week.some(w => w !== null) ? week : null;
}

const cache = new Map<string, (Span[] | null)[] | null>();
const fmt = (m: number) => { const x = m % 1440; return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };

const londonNow = (now: number) => { const c = ukClock(now); return { dow: (c.day + 6) % 7, min: c.min }; };

export type OpenState = { open: boolean; text: string } | null;
export function openState(raw: string | null | undefined, now: number): OpenState {
  if (!raw) return null;
  if (!cache.has(raw)) cache.set(raw, parseHours(raw));
  const week = cache.get(raw);
  if (!week) return null;
  if (raw.trim() === "24/7") return { open: true, text: "Open 24/7" };
  const { dow, min } = londonNow(now);
  if (dow < 0) return null;
  if (ukMonthDay(now) === "12-25") return { open: false, text: "Closed today: Christmas Day" };
  const today = week[dow] ?? [], yest = week[(dow + 6) % 7] ?? [];
  for (const [, b] of yest) if (b > 1440 && min < b - 1440) return { open: true, text: `Open now · closes ${fmt(b)}` };
  // Boxing Day and New Year's Day: the usual hours do not hold, so "open until 22:00" would be a guess. Say nothing; the radar then says "Check the hours".
  if (["12-26", "01-01"].includes(ukMonthDay(now)) && today.some(([a, b]) => min >= a && min < b)) return null;
  for (const [a, b] of today) if (min >= a && min < b) return { open: true, text: `Open now · closes ${fmt(b)}` };
  for (const [a] of today) if (a > min) return { open: false, text: `Closed · opens ${fmt(a)}` };
  for (let k = 1; k <= 7; k++) {
    const s = week[(dow + k) % 7];
    if (s && s.length) return { open: false, text: `Closed · opens ${k === 1 ? "tomorrow" : D[(dow + k) % 7]} ${fmt(s[0][0])}` };
  }
  return { open: false, text: "Closed" };
}

/** "17:00" when it is open at that moment, else null. */
export function openUntil(raw: string | null | undefined, at: number): string | null {
  const o = openState(raw, at);
  return o?.open ? /closes (\d\d:\d\d)/.exec(o.text)?.[1] ?? null : null;
}
