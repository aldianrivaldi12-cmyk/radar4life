/*
  Offer checker core: does the shop's own page still show what our card says?
  Pure functions only (no network, no database), so every rule here can be tested.
  Rules: "unreadable" is never treated as "gone" (many shops draw offers with JavaScript), and a page that robots.txt
  closes to us is never read. Only "missing" goes to review. Nothing here hides or edits a public offer.
*/
export type Verdict = "seen" | "missing" | "unreadable" | "gone";

const BOT = "radar4lifebot";

/** robots.txt: longest matching rule wins, Allow wins a tie, and a group naming our bot replaces the * group. */
export function allowedByRobots(txt: string, path: string, bot = BOT): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let cur: (typeof groups)[number] | null = null, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, "").match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2];
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase()); lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (key === "allow" || key === "disallow") && val) cur.rules.push({ allow: key === "allow", path: val });
    }
  }
  const own = groups.filter(g => g.agents.some(a => a !== "*" && bot.includes(a)));
  const rules = (own.length ? own : groups.filter(g => g.agents.includes("*"))).flatMap(g => g.rules);
  let best = { len: -1, allow: true };
  for (const r of rules) {
    const re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(path) && (r.path.length > best.len || (r.path.length === best.len && r.allow))) best = { len: r.path.length, allow: r.allow };
  }
  return best.allow;
}

export function pageText(html: string): string {
  return html
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ")
    .replace(/&pound;|&#163;|&#xa3;/gi, "£").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/&#0?37;/g, "%").replace(/&(?:l|r)?dquo;|&quot;|&#(?:34|8220|8221);/gi, "\"").replace(/&(?:l|r)squo;|&apos;|&#(?:0?39|8216|8217);|&#x27;/gi, "'").replace(/&(?:n|m)dash;|&#(?:8211|8212);/gi, "-")
    .replace(/\s+/g, " ").trim();
}

/** The facts a shopper relies on: prices, percentages, multibuys and codes in our own card. */
export function facts(title: string, label: string): string[] {
  const s = `${title} ${label}`, out = new Set<string>();
  for (const m of s.matchAll(/£\d+(?:\.\d{1,2})?|\b\d{1,2}p\b|\b\d{1,2}%|\b\d+ for \d+\b/gi)) out.add(m[0].toLowerCase());
  for (const m of s.matchAll(/\b(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z0-9]{5,}\b/g)) out.add(m[0]);
  const code = s.match(/\bcode ([A-Za-z0-9]{4,})/i); if (code) out.add(code[1]);
  return [...out];
}

const has = (text: string, f: string) => {
  const esc = f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*").replace(/^£(\d+)$/, "£\\s*$1(?:\\.00)?").replace(/%$/, "\\s*%");
  return new RegExp(`(?<![\\d.£a-z])${esc}(?![\\da-z]|\\.\\d)`, "i").test(text);
};

// Words that say nothing about WHICH offer it is.
const PLAIN = new Set("offer offers sale save saving extra free code codes with from when your first order over spend each every this that full price half selected online store shop only until member members members' members’ through discount items item more most less than".split(" "));
const own = (title: string) => [...new Set(title.toLowerCase().replace(/[^a-z\u00c0-\u017f' ]/g, " ").split(/\s+/).filter(w => w.length > 3 && !PLAIN.has(w)))];
/** "10%" somewhere on a long page proves nothing: a word of our own title has to stand near the figure. */
function together(text: string, f: string, words: string[]): boolean {
  const low = text.toLowerCase(), core = f.toLowerCase().replace(/ /g, "");
  if (/[a-z]\d|\d[a-z]{2}/i.test(f) && f.length >= 6) return true; // a code is proof by itself
  const bare = low.replace(/£\s+/g, "£").replace(/(\d)\s+%/g, "$1%");
  for (let at = bare.indexOf(core); at >= 0; at = bare.indexOf(core, at + 1)) { const near = bare.slice(Math.max(0, at - 220), at + 220); if (words.some(w => near.includes(w.replace(/s$/, "")))) return true; }
  return !bare.includes(core); // written in a way we cannot place ("1 p"): `has` already found it
}
const OVER = /\b(this|the|our) (offer|promotion|sale|code|deal|competition) (has |have |is )?(now )?(ended|expired|closed|finished|no longer available)\b/i;

export function judge(html: string, title: string, label: string): { verdict: Verdict; missing: string[] } {
  const text = pageText(html), want = facts(title, label);
  if (text.length < 4000 && OVER.test(text)) return { verdict: "gone", missing: ["ended"] };
  if (text.length < 400 || !want.length) return { verdict: "unreadable", missing: [] };
  const missing = want.filter(f => !has(text, f));
  if (missing.length) return { verdict: "missing", missing };
  const words = own(title);
  return { verdict: words.length && want.some(f => together(text, f, words)) ? "seen" : "unreadable", missing: [] };
}
