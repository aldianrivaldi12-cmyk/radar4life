import { useEffect, useState } from "react";
import { withYear } from "./ends";

// One shared 1-second clock for every live countdown on the page, so 40 cards do not run 40 timers.
const subs = new Set<(n: number) => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(f: (n: number) => void) {
  subs.add(f);
  if (!timer) timer = setInterval(() => { const n = Math.floor(Date.now() / 1000); subs.forEach(s => s(n)); }, 1000);
  return () => { subs.delete(f); if (!subs.size && timer) { clearInterval(timer); timer = undefined; } };
}

const pad = (n: number) => String(n).padStart(2, "0");
// Ticks every second in the last 24 hours ("Ends in 2h 14m", in the last hour "Ends in 42m 34s": figures without a unit could be minutes or hours); longer official end dates show the exact date ("Ends 31 Dec").
export function LiveLeft({ end, now }: { end: number; now: number }) {
  const [t, setT] = useState(now);
  const close = end - now < 86400;
  useEffect(() => (close ? subscribe(setT) : undefined), [close]);
  const s = end - Math.max(t, now);
  if (s <= 0) return <span className="live ended">Ended</span>;
  if (s >= 86400) return <span className="live">Ends {new Date(end * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", ...withYear(end, now) })}</span>;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return <span className={"live tick" + (s < 3600 ? " hot" : "")} aria-label={`Ends in ${h} ${h === 1 ? "hour" : "hours"} ${m} ${m === 1 ? "minute" : "minutes"}`}><i aria-hidden="true" />Ends in {h > 0 ? `${h}h ${pad(m)}m` : m > 0 ? `${m}m ${pad(sec)}s` : `${sec}s`}</span>;
}

// The real price from the first frame; the board just flickers on like a forecourt sign (never shows a wrong number).
export function RollNum({ value, digits = 1 }: { value: number; digits?: number }) {
  return <span className="ledOn">{value.toFixed(digits)}</span>;
}
