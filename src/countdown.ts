// Countdown for the Feed: only for an official end date, shown in London time, only inside the last 7 days.
// Pure functions (no React), so the rules can be tested on their own: scripts/test-countdown.ts.

export const COUNTDOWN_WINDOW_S = 7 * 86400;
export const COUNTDOWN_SOON_S = 48 * 3600;

export type Countdown = {
  /** "2d 4h", "5h 20m", "42 min" */
  text: string;
  /** "Ends today, 6:00 pm", "Ends tomorrow, 9:00 am", "Ends Sat 26 Dec, 6:00 pm" (London time) */
  dateText: string;
  /** Share of the 7-day window that is left, 0..1 (the bar) */
  frac: number;
  /** Last 48 hours */
  soon: boolean;
  /** Full sentence for screen readers */
  label: string;
};

type Src = { source: string; officialEndAt: number | null };

// Sessions (OpenActive) end when the session ends, which says nothing about an offer running out; map places never expire.
const NO_COUNTDOWN = new Set(["openactive", "osm"]);

const LONDON = "Europe/London";
const dayKey = (t: number) => new Date(t * 1000).toLocaleDateString("en-CA", { timeZone: LONDON }); // yyyy-mm-dd
const dayNum = (key: string) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };

export function londonClock(t: number): string {
  const s = new Date(t * 1000).toLocaleTimeString("en-GB", { timeZone: LONDON, hour: "numeric", minute: "2-digit", hour12: true });
  return s.replace(/\s?(am|pm)$/i, (_m, ap: string) => " " + ap.toLowerCase());
}

export function endsText(end: number, now: number): string {
  const diff = dayNum(dayKey(end)) - dayNum(dayKey(now));
  const clock = londonClock(end);
  if (diff <= 0) return `Ends today, ${clock}`;
  if (diff === 1) return `Ends tomorrow, ${clock}`;
  const d = new Date(end * 1000).toLocaleDateString("en-GB", { timeZone: LONDON, weekday: "short", day: "numeric", month: "short" }).replace(",", "");
  return `Ends ${d}, ${clock}`;
}

export function leftText(left: number): string {
  const days = Math.floor(left / 86400), h = Math.floor((left % 86400) / 3600), m = Math.floor((left % 3600) / 60);
  if (days >= 1) return h > 0 ? `${days}d ${h}h` : `${days}d`;
  if (h >= 1) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return m >= 1 ? `${m} min` : "<1 min";
}

export function countdownFor(post: Src, now: number): Countdown | null {
  if (post.officialEndAt == null || !Number.isFinite(post.officialEndAt)) return null;
  if (NO_COUNTDOWN.has(post.source)) return null;
  const left = post.officialEndAt - now;
  if (left <= 0 || left > COUNTDOWN_WINDOW_S) return null;
  const text = leftText(left);
  const dateText = endsText(post.officialEndAt, now);
  return {
    text,
    dateText,
    frac: Math.min(1, Math.max(0.03, left / COUNTDOWN_WINDOW_S)),
    soon: left <= COUNTDOWN_SOON_S,
    label: `${text} left. ${dateText}.`,
  };
}

/** The Feed shows at most one extra visual per post. Later visuals (radar, calendar, tiles) are added here, in priority order. */
export type PostVisual = { kind: "countdown"; countdown: Countdown };
export function visualFor(post: Src, now: number): PostVisual | null {
  const c = countdownFor(post, now);
  if (c) return { kind: "countdown", countdown: c };
  return null;
}
