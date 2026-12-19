// The Feed shows at most ONE extra visual per post. This file decides which, in priority order:
//   1. countdown (time-critical), 2. mini radar (only some nearby posts, so the Feed does not fill up with maps).
// Later visuals (sessions calendar, Money help tiles, price bar) are added here.
import { countdownFor, type Countdown } from "./countdown";
import { radarFor, type LatLng, type Radar, type RadarPost } from "./radar";

export type PostVisual =
  | { kind: "countdown"; countdown: Countdown }
  | { kind: "radar"; radar: Radar };

type VPost = RadarPost & { source: string; officialEndAt: number | null; postKey: string };
export type VisualCtx = { user: LatLng | null; radarKeys: ReadonlySet<string> };

export function visualFor(post: VPost, now: number, ctx: VisualCtx): PostVisual | null {
  const c = countdownFor(post, now);
  if (c) return { kind: "countdown", countdown: c };
  if (ctx.radarKeys.has(post.postKey)) {
    const r = radarFor(post, ctx.user);
    if (r) return { kind: "radar", radar: r };
  }
  return null;
}

/** Radar goes on every third eligible post (nearby, offline, no countdown), in feed order, starting with the first.
 *  Spacing counts eligible posts only. Paging adds posts at the end, so earlier choices never change. */
export function pickRadarKeys(posts: VPost[], now: number, user: LatLng | null): Set<string> {
  const keys = new Set<string>();
  let skip = 0;
  for (const p of posts) {
    if (countdownFor(p, now) || !radarFor(p, user)) continue;
    if (skip > 0) { skip--; continue; }
    keys.add(p.postKey);
    skip = 2;
  }
  return keys;
}
