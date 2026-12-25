import { type CSSProperties, type ReactNode, Children, createElement as h, isValidElement, useEffect, useRef } from "react";
import "./say.css";

/** The lettering of every title on the site (25 December 2026, owner: "not like a magazine, nearly the same on every page: artistic, modern, alive, professional, not overdone, and each part to be told apart").
 *  One typeface (Anybody, OFL, licence in src/fonts) whose letters can be narrow or wide. In every title ONE word acts out what it means, the rest stays quiet: "cuts" gets smaller, "near" comes closer, "free" opens up, "kids" hop.
 *  One colour a part (--say in say.css), never two in a title. The words stay real text: for search engines and for screen readers it is one sentence. */
type Act = "wide" | "cut" | "grow" | "hop" | "slim" | "lift";
const ACTS: [Act, RegExp][] = [
  ["cut", /^(cuts?|less|cheap|cheaper|cheapest|low|lower|off|ending|ended|over|removed|£1|95p|cost)$/],
  ["grow", /^(near|nearby|soon|coming|next|more|likely|starting|opening|newest|new|close|closer)$/],
  ["hop", /^(kids|family|families|fun|love|play|ideas|surprise)$/],
  ["slim", /^(bills?|money|paid|tariffs?|checklist|need|privacy|terms)$/],
  ["lift", /^(up|help|learn|read|say|post|list|join|follow|thank|gets?|works?|steps)$/],
  ["wide", /^(free|best|biggest|shops?|places?|home|uk|online|open|now|today|tomorrow|everything|numbers|britain|good|inside|codes)$/],
];
const plain = (w: string) => w.toLowerCase().replace(/[^\p{L}\d£]/gu, "");
/* Elements of our own (s-title, s-word, s-letter): the old styles speak to every span, i and b inside a heading, and would paint over them. */
/** Which word acts, and how. Nothing with a meaning of its own: the longest word stands a little wider. */
export function actOf(text: string): { at: number; act: Act } {
  const words = text.split(" ").map(plain);
  for (const [act, re] of ACTS) { const at = words.findIndex(w => re.test(w)); if (at >= 0) return { at, act }; }
  let at = 0; words.forEach((w, k) => { if (w.length > words[at].length) at = k; });
  return { at, act: "wide" };
}
/** Width in %, size in em and height in em of letter k of n. */
export function shape(act: Act, k: number, n: number): [number, number, number] {
  const t = n > 1 ? k / (n - 1) : 0;
  return act === "cut" ? [142 - 74 * t, 1.06 - 0.26 * t, 0] : act === "grow" ? [70 + 72 * t, 0.96 + 0.16 * t, 0] : act === "hop" ? [104, 1, [0, 0.13, 0.02, 0.1][k % 4]] : act === "slim" ? [134 - 78 * t, 1, 0] : act === "lift" ? [104, 1, 0.16 * t] : [138, 1, 0];
}
const flat = (n: ReactNode): (string | ReactNode)[] => { const out: (string | ReactNode)[] = []; Children.forEach(n, c => { if (typeof c === "string" || typeof c === "number") { const l = out.length - 1; if (typeof out[l] === "string") out[l] = (out[l] as string) + c; else out.push(String(c)); } else if (isValidElement<{ children?: ReactNode }>(c) && typeof c.type === "symbol") out.push(...flat(c.props.children)); else if (c != null && typeof c !== "boolean") out.push(c); }); return out; };

export function Say({ children, act, still }: { children: ReactNode; /** another act than the word itself suggests */ act?: Act; /** no movement when it comes into sight */ still?: boolean }) {
  const ref = useRef<HTMLElement>(null), parts = flat(children), text = parts.filter((p): p is string => typeof p === "string").join(" ");
  useEffect(() => {
    const e = ref.current; if (still || !e || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver(x => { if (x[0].isIntersecting) { e.classList.add("go"); o.disconnect(); } }, { rootMargin: "0px 0px -6% 0px" }); o.observe(e); return () => o.disconnect();
  }, [text, still]);
  let done = false;
  return h("s-title", { class: "say", ref }, ...parts.map((p, i) => {
    if (typeof p !== "string") return p;
    const words = p.trim().split(/\s+/).filter(Boolean), a = actOf(words.join(" ")), mine = !done && words.length > 0, how = act ?? a.act; if (mine) done = true;
    return h("s-text", { key: i, role: "img", "aria-label": p.trim() }, words.map((w, k) => [k > 0 || i > 0 ? " " : "", h("s-word", { key: k, class: mine && k === a.at ? `a-${how}` : undefined }, mine && k === a.at ? [...w].map((c, j, all) => { const [wd, sz, up] = shape(how, j, all.length); return h("s-letter", { key: j, style: { fontStretch: `${wd.toFixed(0)}%`, fontSize: sz === 1 ? undefined : `${sz.toFixed(3)}em`, top: up ? `${-up.toFixed(2)}em` : undefined, "--j": j } as CSSProperties }, c); }) : w)]).flat());
  }));
}
