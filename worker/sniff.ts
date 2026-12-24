import { facts, pageText } from "./sweep.ts";

/*
  The sniffer: reads the page the checker has just opened (so no shop is asked twice) and picks out offers we do not have yet.
  It only proposes. A line comes word for word from the shop's page and is published only after the owner presses "Pakai" in the Office.
*/
const OFFER = /\b(?:(?:up to |extra |save (?:up to )?|get )?\d{1,2}% off|save (?:up to )?\d{1,2}%|half price|(?:save|get) (?:up to )?£\d+(?: off)?|£\d+(?:\.\d\d)? off|\d for \d|\d for £\d+(?:\.\d\d)?|buy (?:one|1),? get (?:one|1) (?:free|half price)|two for one|free (?:entry|sample|samples|delivery on|gift with|tickets?))\b/i;
const NOT = /\b(apr|interest|credit|finance|insurance|cookie|terms|conditions|exclud|refer a friend|gift card|wine|gin|beer|vodka|whisk|spirits?|champagne|prosecco|18\+|only applies|applies to|you'?ll receive|there is no|student|student beans|unidays|totum|blue light|nhs|military|defence|emergency services|members?|loyalty|ticket holders?|your .{0,12}ticket|match ?day|partner|vape|bet|casino|loan|sign in|log in|basket|javascript|was this|iphone|aged|ambassador|with code when|refine|filter|sort by|by discount|by price|subscribe|newsletter|expired|ended|black friday|cyber monday)\b/i;
const PLAIN = new Set("shop now offer offers sale save extra with from when your first order over spend selected online store only this that full price half code free items item more all off get the and for buy view see discover find deals deal new our you use until ends today".split(" "));
const words = (s: string) => [...new Set(s.toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter(w => w.length > 3 && !PLAIN.has(w)))];

/** Small print, partner pages and pages for one group: what stands there is not an offer for everybody. */
export const quietPage = (url: string) => /\/legal\b|competition|giveaway|polic(?:y|ies)\b|cookies?\b|terms|conditions|t-and-c|faq|partner|kids-pass|student|blue-?light|nhs|privacy|careers|\/join\b|membership|railcard|collective|young-|under-?2[56]/i.test(url);
/** A page for another country: a folder or ending such as /us/, -us, /en-us/, a foreign address, or prices in another currency. "about-us" and "contact-us" are ours (24 December 2026: Ted Baker and Charles Tyrwhitt went live from their pages for America). */
const LAND = "(?:us|usa|uk-us|us-en|en-us|int|intl|eu|row|ie|fr|de|es|it|nl|au|nz|ca|ae|sg|hk|jp)";
export function abroad(url: string, html = ""): boolean {
  let u: URL; try { u = new URL(url); } catch { return true; }
  if (/\.(?:ie|fr|de|es|it|nl|us|ca|eu|com\.au|co\.nz)$/i.test(u.host) || new RegExp(`^${LAND}\\.`, "i").test(u.host)) return true;
  const p = u.pathname.toLowerCase(); if (new RegExp(`(?:^|/)${LAND}(?:/|$)`).test(p) || new RegExp(`(?<!about|contact|join|with|follow|find|trust|love|visit|why)[-_]${LAND}(?:/|$)`).test(p)) return true;
  if (/(?:currency|country|region)=(?:usd|us|eur|aud|cad)\b/i.test(u.search)) return true;
  const other = (html.match(/(?:US?\$|\$|€)\s?\d/g) ?? []).length, ours = (html.match(/(?:£|&pound;|&#163;)\s?\d/g) ?? []).length;
  return /"?priceCurrency"?\s*[:=]\s*"(?:USD|EUR|AUD|CAD)"/i.test(html) && !/"?priceCurrency"?\s*[:=]\s*"GBP"/i.test(html) || (other >= 5 && other > ours * 2);
}
/** A shouting line, or one with its own closing date, needs a person to write it down properly. */
const shouts = (s: string) => { const l = s.replace(/[^a-z]/gi, ""); return l.length > 8 && l.replace(/[^A-Z]/g, "").length > l.length * 0.6; };
const DATED = /\b(?:ends?|until|till|valid)\b.{0,20}\d/i;
/** "Get 25% off your first box." becomes "25% off your first box". */
const clean = (s: string) => s.replace(/\p{Extended_Pictographic}|\uFE0F/gu, "").replace(/\b(?:shop|buy|order|book) now\b\.?/gi, "").replace(/\s+/g, " ").trim().replace(/^(?:get|enjoy|grab) (?=[£\d])/i, "").replace(/[.!\s]+$/, "");

const tidy = (s: string) => s.replace(/^(get|extra) /i, "").replace(/^./, c => c.toUpperCase()).slice(0, 30);

/** A line that breaks off in the middle ("50% off train tickets with the") is not a sentence to publish. */
const broken = (s: string) => /\b(?:the|a|an|with|and|or|for|on|of|to|your|our|from|in|at|selected|all|up)$/i.test(s);
export const worthy = (line: string) => !NOT.test(line) && !broken(line) && !/^[\w' ]{3,20}: (?:get|save)/i.test(line);
/** How much a find is worth to a visitor, 0 to 90: decides who keeps a place on the owner's desk. */
export const strength = (f: { line: string; figure: string }): number => {
  const s = f.figure.toLowerCase(), pct = Number(/(\d{1,2})%/.exec(s)?.[1] ?? 0), pound = Number(/£(\d+)/.exec(s)?.[1] ?? 0);
  const base = pct ? pct * (/up to/.test(s) ? 0.8 : 1.2) : /half price/.test(s) ? 60 : /two for one|one free|2 for 1/.test(s) ? 60 : /\d for \d/.test(s) ? 40 : /\d for £/.test(s) ? 34 : /^free (?:entry|ticket|sample)/.test(s) ? 45 : /^free/.test(s) ? 22 : pound ? Math.min(60, 18 + pound / 2) : 15;
  return Math.min(90, base + (/\b(everything|sitewide|whole)\b/i.test(f.line) ? 15 : 0) - (/\b(first|new customers?|when you spend|over £)\b/i.test(f.line) ? 10 : 0));
};

export type Find = { line: string; figure: string };
export function sniff(html: string, known: { title: string; label: string }[], max = 2): Find[] {
  const rows = html.replace(/<(script|style|noscript|template|svg|nav|footer|header)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\/?(?:p|div|li|ul|h[1-6]|section|article|br|a|button|td|tr|figure|figcaption|label|option)\b[^>]*>/gi, "\n").split("\n").map(pageText);
  const have = known.map(k => ({ f: facts(k.title, k.label), w: words(k.title) })), out: Find[] = [], seen = new Set<string>();
  for (const raw of rows) {
    const line = clean(raw);
    if (shouts(line) || DATED.test(line)) continue;
    if (line.length < 14 || line.length > 110 || !worthy(line)) continue;
    const m = OFFER.exec(line); if (!m) continue;
    const w = words(line.replace(m[0], " ")), f = facts(line, "");
    if (!w.length || w.length > 14) continue; // "Up to 50% off" alone does not say what
    const key = line.toLowerCase().replace(/[^a-z0-9£%]/g, ""); if (seen.has(key)) continue; seen.add(key);
    // The same offer told twice on one page ("2 for £17 on mugs", then again in the small print) is one find.
    if (out.some(o => o.figure.toLowerCase() === tidy(m[0]).toLowerCase() && words(o.line).some(x => w.includes(x)))) continue;
    if (have.some(h => (f.length ? f.some(x => h.f.includes(x)) : true) && h.w.some(x => w.includes(x)))) continue;
    out.push({ line, figure: tidy(m[0]) });
  }
  return out.slice(0, max);
}
