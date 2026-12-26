import { type Item, effectiveType, isFreeWithSpend } from "./lib";
import { codeOf } from "./steals";

/** What kind of thing an offer is, and what somebody has to do for it. Apart from the drawing in Slip.tsx, so that a test can read it. */
export type SlipKind = "code" | "off" | "free" | "price";
export const slipKind = (i: Item): SlipKind => codeOf(i) ? "code" : effectiveType(i) === "free" && !isFreeWithSpend(i) ? "free" : /%|½|⅓|\boff\b|half price|\d for \d|save/i.test(`${i.valueLabel}`) || isFreeWithSpend(i) || !/[£\d]p?/.test(i.valueLabel) ? "off" : "price";
/** The three colours of Shop offers, neighbours on the wheel so that the row stays calm (owner, 26 December 2026: "professional, fun, not messy, and different from the other pages"). The raised word, the button of the kind and the titles below share one; next to each other never the same. */
export type Hue = "indigo" | "violet" | "berry";
export const HUES: Record<string, Hue> = { all: "indigo", fashion: "violet", home: "indigo", beauty: "berry", tech: "indigo", gifts: "berry", more: "violet", food: "berry", tickets: "indigo", sessions: "berry", places: "violet", money: "indigo", students: "violet" };
export const hueOf = (cat: string): Hue => HUES[cat] ?? "indigo";
/** The three ways to pay less, in the order people meet them (26 December 2026, owner: "one page is simpler, but arrange it so that people understand"). Each says what YOU have to do. */
export type Way = "off" | "code" | "free";
export const wayOf = (i: Item): Way => { const k = slipKind(i); return k === "price" ? "off" : k; };
export const WAYS: { id: Way; name: string; sub: string }[] = [
  { id: "off", name: "Already cheaper", sub: "No code needed. Just go to the shop." },
  { id: "code", name: "Use a code", sub: "Copy it, then paste it at the checkout." },
  { id: "free", name: "Free", sub: "Nothing to pay. Some have rules." },
];
