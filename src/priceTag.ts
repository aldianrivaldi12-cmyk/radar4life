// Splits an offer's own label into the way a shop writes a price sticker: a small line, one big figure, a small line.
// Nothing is added or worked out: every word comes from the label. A label with no clear figure returns null and is shown as plain words.
export type Tag = { pre: string; big: string; post: string };

const MONEY = "[£€]\\d+(?:,\\d{3})*(?:\\.\\d+)?(?:\\s?-\\s?[£€]?\\d+)?|\\d+p\\b";
const tidy = (s: string) => s.replace(/^[\s,/:;·-]+|[\s,/:;·-]+$/g, "").replace(/\s+/g, " ");
const pence = (s: string) => s.replace(/\.00\b/, "").replace(/\s?-\s?(?=[£€\d])/, "–");
const unit = (s: string) => s.replace(/^\s*\/\s?mo(?:nth)?\b/i, " a month").replace(/^\s*\/\s?(?:yr|year)\b/i, " a year").replace(/^\s*\/\s?(?:wk|week)\b/i, " a week").replace(/^\s*\/\s?kg\b/i, " a kilo");

export function priceTag(label: string, title = ""): Tag | null {
  const s = label.trim();
  if (!s) return null;
  const cut = (at: number, len: number, big: string): Tag => ({ pre: tidy(s.slice(0, at)), big, post: tidy(unit(s.slice(at + len))) });
  // A code: say what it is worth when the title says so.
  if (/^code\s+\S+$/i.test(s) || /^[A-Z]+\d+$/.test(s)) {
    const v = /(?:£\d+(?:\.\d+)?|\d{1,3}\s?(?:%|per ?cent))(?=\s?off)/i.exec(title)?.[0];
    return v ? { pre: "", big: v.replace(/\s?per ?cent/i, "%").replace(/\s/g, ""), post: "off with code" } : { pre: "", big: "Code", post: "" };
  }
  const free = /\bfree\b/i.exec(s);
  // "Bucket with £5 spend": the figure is what you must spend, not the price.
  if (!free && /[£€]\d[\d.]*\s*\+?\s*spend/i.test(s)) return null;
  const spots: [number, number, string][] = [];
  const add = (re: RegExp, big: (m: RegExpExecArray) => string) => { const m = re.exec(s); if (m) spots.push([m.index, m[0].length, big(m)]); };
  if (free) spots.push([free.index, free[0].length, "Free"]);
  add(/\d{1,3}(?:\s?-\s?\d{1,3})?\s?%/, m => m[0].replace(/\s/g, "").replace("-", "–"));
  add(/\bhalf\b/i, () => "½");
  add(/\b([123])\/([34])\b/, m => ({ "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾" })[m[0]] ?? m[0]);
  add(/\b\d+[ -]for[ -]\d+\b/i, m => m[0].replace(/-/g, " ").toLowerCase());
  add(new RegExp(MONEY, "i"), m => pence(m[0]));
  if (!spots.length) return null;
  spots.sort((a, b) => a[0] - b[0]);
  const [at, len, big] = spots[0];
  const t = cut(at, len, big);
  // The title says "from £24": the sticker must not look like a fixed price.
  if (!t.pre && /^[£€]/.test(big) && title.toLowerCase().includes(`from ${big}`.toLowerCase())) t.pre = "From";
  return t.pre.length > 26 ? null : t;
}

/** Free for everybody who walks in: not only for under-2s, carers or people who also pay for something. */
export const freeForAll = (i: { title: string; valueLabel: string }) => !/\b(under|over|carers?|companions?|kids?|child|children|groups?|students?|babies|with|spend)\b/i.test(`${i.valueLabel} ${i.title}`);

/** Only some people can have it: an age band, students, a benefit, a membership. Fine to list, never the one answer we give everybody. */
export const forSome = (i: { title: string; valueLabel: string }) => /\b\d{2}\s?[-–]\s?\d{2}s?\b(?!\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|%))|\b(under|over)[- ]?\d+s?\b|\bages? \d|\b(students?|carers?|companions?|seniors?|nhs|blue light)\b|\b(universal|pension) credit\b|\bincome support\b|\bgroups?\b/i.test(`${i.valueLabel} ${i.title}`.replace(/\b(adult|person) (spends?|main)[^,)]*/gi, " "));

/** "Jubilee Library: free to use" at Jubilee Library, next to a sticker that says Free, says one thing three times. The name is enough. */
export function shortTitle(i: { title: string; placeName?: string | null; valueLabel?: string }): string {
  // A public bookcase named after its street says what it is.
  if (i.valueLabel === "Free books" && !/book|librar|shelf|exchange|swap/i.test(i.title)) return `Book swap, ${i.title}`;
  const plain = i.title.replace(/:\s*free (entry|to use|to visit)$/i, "");
  return plain !== i.title && plain.toLowerCase() === (i.placeName ?? "").toLowerCase() ? plain : i.title;
}
