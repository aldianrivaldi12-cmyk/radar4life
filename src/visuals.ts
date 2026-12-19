// Layout rules for the Feed: which post gets which generated visual. One place, so the rules cannot drift apart.
//
// Priority for a post (first that applies):
//   1. a real photo (official og image that passed the photo checks): nothing is added on top of it
//   2. countdown: an official end date within 7 days
//   3. mini radar: offline, within 1.5 mi
//   4. big price (typography only): high-value offers (see priceValue.ts)
//   5. plain text with the thin category line
// The weekly sessions strip is a visual too and takes one position in the stream.
// Spacing: two generated visuals are never closer than VISUAL_GAP positions (so at most 1 in 4), never side by side.
// A post that loses its box keeps its facts as plain text ("Ends in 3 days", distance), so a true deadline is never hidden.
import { countdownFor, type Countdown } from "./countdown";
import { radarFor, type LatLng, type Radar, type RadarPost } from "./radar";

export const VISUAL_GAP = 4;       // stream positions between two generated visuals: positions i and j need |i - j| >= 4
export const STRIP_BEFORE = 6;     // the sessions strip sits before the 7th post (or before the last one in a short list)

export type PostVisual =
  | { kind: "countdown"; countdown: Countdown }
  | { kind: "radar"; radar: Radar };
export type VisualKind = PostVisual["kind"];

type VPost = RadarPost & { source: string; officialEndAt: number | null; postKey: string; coverImageUrl: string | null };
export type VisualPlan = { visuals: ReadonlyMap<string, VisualKind>; stripIndex: number | null };

export const stripIndexFor = (n: number) => Math.max(1, Math.min(STRIP_BEFORE, n - 1));

export function planStream(posts: VPost[], now: number, user: LatLng | null, opts: { strip: boolean; total?: number }): VisualPlan {
  const total = opts.total ?? posts.length;
  const stripIndex = opts.strip && total >= 2 ? stripIndexFor(total) : null;
  // position of post i in the stream (the strip takes the position before post `stripIndex`)
  const pos = (i: number) => (stripIndex != null && i >= stripIndex ? i + 1 : i);
  const used: number[] = stripIndex != null ? [stripIndex] : [];
  const free = (p: number) => used.every(u => Math.abs(u - p) >= VISUAL_GAP);
  const visuals = new Map<string, VisualKind>();
  const pass = (kind: VisualKind, eligible: (p: VPost) => boolean) => {
    posts.forEach((p, i) => {
      if (visuals.has(p.postKey) || p.coverImageUrl || !eligible(p)) return;
      const at = pos(i);
      if (!free(at)) return;
      visuals.set(p.postKey, kind);
      used.push(at);
    });
  };
  pass("countdown", p => countdownFor(p, now) != null);   // time-critical first
  pass("radar", p => radarFor(p, user) != null);
  return { visuals, stripIndex };
}

export function visualFor(post: VPost, now: number, ctx: { user: LatLng | null; plan: ReadonlyMap<string, VisualKind> }): PostVisual | null {
  const kind = ctx.plan.get(post.postKey);
  if (kind === "countdown") { const c = countdownFor(post, now); if (c) return { kind, countdown: c }; }
  if (kind === "radar") { const r = radarFor(post, ctx.user); if (r) return { kind, radar: r }; }
  return null;
}
