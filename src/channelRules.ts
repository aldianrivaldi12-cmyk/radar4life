// LOCKED by the owner on 23 December 2026: "every sweep goes to the channel, good offers and special days get their own post, automatic, and it must not change".
// These numbers and words change only when he asks for it. `scripts/test-channel-rules.ts` holds a copy and fails on any difference.
export const CHANNEL_RULES = {
  /** Every sweep that brings something new and good makes a post. Nothing new: no post, never filler. */
  everySweepWithNews: true,
  /** The daily five are chosen from this minute of the London day, and go out from the second one. */
  chooseFrom: 7 * 60, sendFrom: 8 * 60, sendUntil: 20 * 60 + 30,
  five: 5,
  /** New finds of one sweep stand together in one post, at most this many. */
  perSweep: 3,
  /** At most this many posts about new finds a day, so followers stay. */
  newPostsPerDay: 5,
  /** Special days always get their own post, at noon. */
  specialDays: true, specialAt: 12 * 60,
  /** Only what stood on the shop's own page in the last days. */
  seenWithinDays: 4,
  /** Telegram sends by itself; WhatsApp has no door for programs, so the phone rings and the owner taps once. */
  telegram: "automatic", whatsapp: "ready, one tap",
} as const;
