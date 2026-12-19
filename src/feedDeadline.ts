// One deadline, shown once. Pure function: scripts/test-feedprice.ts.
//
// A post with an official end date can show it in three places: the countdown block, the small "left" chip in the header and the
// "Ends in …" fact. Exactly one of them is used:
//   - the countdown block when the post has one (it carries the time left and the end date itself),
//   - otherwise the header chip when under 48 hours are left,
//   - otherwise the fact line.
export const URGENT_S = 48 * 3600;

export type DeadlineView = { chip: string | null; fact: string | null };

export function deadlineView(leftSec: number | null, hasCountdown: boolean, endsIn: string | null): DeadlineView {
  if (leftSec == null || endsIn == null || hasCountdown) return { chip: null, fact: null };
  if (leftSec > 0 && leftSec <= URGENT_S) return { chip: `${endsIn.replace(/^Ends in /, "")} left`, fact: null };
  return { chip: null, fact: endsIn };
}
