// One price format for the whole Feed. Pure functions: scripts/test-feedprice.ts.
//
// The labels come from many sources and arrive as "Up to 70% Off", "£24", "From £5.50", "2 for £13", "Free with adult main".
// Same size, same slot, same casing and the same money format for every post, so prices can be compared at a glance.
// Nothing is invented: a word is only added ("From") when the post's own title says it, and a figure is only re-formatted, never changed.

// Plain function words are written in lower case after the first word ("Up to 70% off"). Names such as "Universal Credit" stay as they are.
const SMALL = new Set(["off", "free", "entry", "delivery", "gift", "spend", "only", "price", "half", "for", "from", "up", "to", "and", "per", "each", "with", "on", "under", "over", "or", "of", "the", "a", "year", "month", "week", "day"]);

const money = (w: string): string => {
  // "£5.5" -> "£5.50", "£5.00" -> "£5"; anything that is not a plain amount is returned untouched
  const m = w.match(/^([£€])(\d+(?:,\d{3})*)(?:\.(\d+))?([^\d]*)$/);
  if (!m) return w;
  const [, cur, whole, dec, tail] = m;
  if (dec == null) return w;
  if (/^0+$/.test(dec)) return `${cur}${whole}${tail}`;
  return dec.length === 1 ? `${cur}${whole}.${dec}0${tail}` : w;
};

export function tidyPrice(label: string): string {
  const words = label.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  return words
    .map((w, i) => {
      if (/[0-9£€%]/.test(w)) return money(w);
      if (i > 0 && SMALL.has(w.toLowerCase()) && w !== w.toUpperCase()) return w.toLowerCase();
      return i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    })
    .join(" ");
}

const BARE_AMOUNT = /^£\d+(?:,\d{3})*(?:\.\d{2})?$/;

export type FeedPrice = { text: string; free: boolean; note: string | null };

/** The one price string for a post. `title` is only read to see whether the post itself says "from £…". */
export function feedPrice(p: { pureFree: boolean; valueLabel: string; title: string }): FeedPrice {
  if (p.pureFree) return { text: "£0", free: true, note: "Pure free" };
  let text = tidyPrice(p.valueLabel);
  if (BARE_AMOUNT.test(text) && /\bfrom\s+£/i.test(p.title)) text = `From ${text}`;
  return { text, free: false, note: null };
}
