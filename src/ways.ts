import { type Item, effectiveType, isFreeWithSpend } from "./lib";
import { codeOf } from "./steals";

/** What kind of thing an offer is, and what somebody has to do for it. Apart from the drawing in Slip.tsx, so that a test can read it. */
export type SlipKind = "code" | "off" | "free" | "price";
export const slipKind = (i: Item): SlipKind => codeOf(i) ? "code" : effectiveType(i) === "free" && !isFreeWithSpend(i) ? "free" : /%|½|⅓|\boff\b|half price|\d for \d|save/i.test(`${i.valueLabel}`) || isFreeWithSpend(i) || !/[£\d]p?/.test(i.valueLabel) ? "off" : "price";
/** The three ways to pay less, in the order people meet them (26 December 2026, owner: "one page is simpler, but arrange it so that people understand"). Each says what YOU have to do. */
export type Way = "off" | "code" | "free";
export const wayOf = (i: Item): Way => { const k = slipKind(i); return k === "price" ? "off" : k; };
export const WAYS: { id: Way; name: string; sub: string }[] = [
  { id: "off", name: "Already cheaper", sub: "No code needed. Just go to the shop." },
  { id: "code", name: "Use a code", sub: "Copy it, then paste it at the checkout." },
  { id: "free", name: "Free", sub: "Nothing to pay. Some have rules." },
];
