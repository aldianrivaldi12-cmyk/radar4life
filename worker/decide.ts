import type { Verdict } from "./sweep.ts";

/** What happens to an offer after one look. Pure, so the rule can be tested. */
export function decide(v: Verdict, o: { ok_at: number | null; bad: number | null; bad_at: number | null; hidden: number }, t: number): { bad: number; badAt: number | null; hide: boolean; show: boolean } {
  if (v === "seen") return { bad: 0, badAt: null, hide: false, show: o.hidden === 4 };
  const counts = v === "gone" || (v === "missing" && o.ok_at != null);
  if (!counts) return { bad: o.bad ?? 0, badAt: o.bad_at, hide: false, show: false };
  if (o.bad && o.bad_at && t - o.bad_at < 20 * 3600) return { bad: o.bad, badAt: o.bad_at, hide: false, show: false };
  const bad = (o.bad ?? 0) + 1;
  return { bad, badAt: t, hide: bad >= 2 && o.hidden === 0, show: false };
}
