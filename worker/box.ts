// "Radar4Life Box": a small free panel other websites can show, a printable QR poster, and the page that hands out both.
// Plain server-made HTML with no cookies and no tracking, so a library or school can use it without a consent banner.
import { CITIES, type City } from "../src/cities";
import { QR } from "./qr";

export type BoxItem = { title: string; category: string; valueLabel: string; startAt: number; endAt: number; sourceUrl: string | null; website: string | null; miles: number; source: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const http = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : null);
export const boxCity = (slug: string | null): City => CITIES.find(c => c.slug === slug) ?? CITIES[0];

const SHELF = /book ?(swap|exchange|share)|little (free )?library|phone box|telephone box|book box/i;
const DAY = 86400;

/** Up to five things: dated events first, then one of each kind of free place, rotating daily so the box never looks frozen. */
export function pickForBox(items: BoxItem[], now: number): BoxItem[] {
  const day = Math.floor(now / DAY);
  const dated = items.filter(i => i.endAt - i.startAt <= 14 * DAY).sort((a, b) => a.startAt - b.startAt || a.miles - b.miles);
  const places = items.filter(i => i.endAt - i.startAt > 14 * DAY && !SHELF.test(`${i.title} ${i.placeName}`));
  const groups = new Map<string, BoxItem[]>();
  for (const p of places.sort((a, b) => a.miles - b.miles)) groups.set(p.valueLabel, [...(groups.get(p.valueLabel) ?? []), p]);
  const lists = [...groups.values()].map(l => l.slice(0, 7));
  const turn: BoxItem[] = [];
  for (let k = 0; k < 7; k++) for (const l of lists) if (k < l.length) turn.push(l[(k + day) % l.length]);
  const seen = new Set<string>();
  return [...dated.slice(0, 3), ...turn].filter(i => !seen.has(i.title) && !!seen.add(i.title)).slice(0, 5);
}

const when = (i: BoxItem) => (i.endAt - i.startAt > 14 * DAY ? "Check opening times" :
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(new Date(i.startAt * 1000)));

const BASE = `*{box-sizing:border-box;margin:0;padding:0}body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0e1a2b}a{color:inherit}`;
const page = (title: string, css: string, body: string, csp: string, cache = "public, max-age=900") =>
  new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>${BASE}${css}</style></head><body>${body}</body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": cache, "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "content-security-policy": csp },
  });
const LOCKED = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

export function boxPage(city: City, items: BoxItem[]): Response {
  const home = `https://radar4life.com/${city.slug}?s=box-${city.slug}`;
  const rows = items.map(i => {
    const href = http(i.website) ?? http(i.sourceUrl) ?? home;
    const name = i.title.replace(/: free (entry|to use)$/i, "");
    return `<li><a href="${esc(href)}" target="_blank" rel="noopener"><span><b>${esc(name)}</b><small>${esc(when(i))} · ${i.miles.toFixed(1)} mi from the centre</small></span><em>${esc(i.valueLabel || "Free")}</em></a></li>`;
  }).join("");
  const css = `body{background:transparent}.b{border:1px solid #dbe3ec;border-radius:16px;overflow:hidden;background:#fff}header{background:#0b1a2e;color:#fff;padding:14px 16px}header p{font-size:12px;font-weight:700;letter-spacing:.02em}header p i{font-style:normal;color:#19d38e}h1{font-size:18px;line-height:1.25;margin-top:4px}ul{list-style:none}li+li{border-top:1px solid #eef2f6}li a{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:11px 16px;text-decoration:none}li a:hover,li a:focus-visible{background:#f3f8f6}b{display:block;font-size:14px;line-height:1.3}small{display:block;font-size:12px;color:#5b6b80;margin-top:2px}em{font-style:normal;font-size:11px;font-weight:700;color:#07603f;background:#dcf7ec;border-radius:99px;padding:4px 9px;white-space:nowrap}.more{display:block;text-align:center;background:#19d38e;color:#06281b;font-weight:800;font-size:14px;padding:12px;text-decoration:none}footer{font-size:10px;color:#6b7a8f;padding:8px 16px;text-align:center}.none{padding:16px;font-size:14px}`;
  const body = `<div class="b"><header><p>Radar<i>4</i>Life</p><h1>Free near ${esc(city.name)}</h1></header>${rows ? `<ul>${rows}</ul>` : `<p class="none">Nothing listed right now.</p>`}<a class="more" href="${home}" target="_blank" rel="noopener">See more free things</a><footer>Check details before you go. Data: © OpenStreetMap contributors, OpenActive (CC BY 4.0)</footer></div>`;
  return page(`Free near ${city.name}`, css, body, `${LOCKED}; frame-ancestors *`);
}

export function posterPage(city: City): Response {
  const css = `@page{size:A4;margin:0}body{background:#eef2f6;-webkit-print-color-adjust:exact;print-color-adjust:exact}.p{width:210mm;min-height:297mm;margin:0 auto;background:#0b1a2e;color:#fff;padding:20mm 18mm;text-align:center;display:flex;flex-direction:column;justify-content:space-between;align-items:center;zoom:var(--z,1)}@media screen and (max-width:820px){.p{--z:.47}}.n{font-size:20pt;font-weight:800}.n i,h1 i{font-style:normal;color:#19d38e}h1{font-size:46pt;line-height:1.05;font-weight:900}h2{font-size:17pt;font-weight:400;color:#c6d3e3;line-height:1.4;margin-top:6mm}.q{width:96mm;height:96mm;background:#fff;border-radius:8mm;padding:5mm}.q svg{width:100%;height:100%}.s{font-size:22pt;font-weight:800}.f{font-size:11pt;color:#8fa3bd}.back{position:fixed;top:12px;left:12px;z-index:2;display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:99px;background:#fff;color:#0b1a2e;font-weight:800;text-decoration:none;box-shadow:0 8px 20px -10px rgba(0,0,0,.5)}@media print{.back{display:none}}`;
  const body = `<a class="back" href="/box-kit?area=${city.slug}">‹ Back</a><main class="p"><p class="n">Radar<i>4</i>Life</p><div><h1>Free things<br>near <i>${esc(city.name)}</i></h1><h2>Places to go, things to do<br>and books to take home.</h2></div><div class="q">${QR[city.slug]}</div><div><p class="s">Point your phone camera here</p><h2>No app. No account.</h2></div><p class="f">radar4life.com/${city.slug}</p></main>`;
  return page(`Poster: free things near ${city.name}`, css, body, LOCKED);
}

export function kitPage(city: City, nonce: string): Response {
  const code = `<iframe src="https://radar4life.com/box?area=${city.slug}" title="Free things near ${city.name}" loading="lazy" style="width:100%;max-width:420px;height:600px;border:0"></iframe>`;
  const css = `body{background:#f3f6f9;padding:0 16px 40px}.top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;max-width:560px;margin:0 auto;padding:max(10px,env(safe-area-inset-top)) 0 10px;background:#f3f6f9}.back{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;border:1px solid #cfd9e4;background:#fff;font-size:26px;line-height:1;text-decoration:none}.top b{font-size:19px;letter-spacing:-.02em}.hero{margin:0 -16px 18px;min-height:300px;display:flex;flex-direction:column;justify-content:flex-end;padding:22px 20px;border-radius:0 0 34px 34px;color:#fff;background:linear-gradient(180deg,rgba(8,16,30,.08),rgba(8,16,30,.92)),url(/photos/1764173039117-e1ef87b26ec4.jpg) center/cover}.hero h1{font-size:40px;line-height:1;letter-spacing:-.045em}.hero p{color:rgba(255,255,255,.88);margin-top:10px}main{max-width:560px;margin:0 auto}h2{font-size:20px;letter-spacing:-.02em;margin:26px 0 8px}p{line-height:1.5;color:#43546a}nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}nav a{border:1px solid #cfd9e4;background:#fff;border-radius:99px;padding:8px 14px;font-size:14px;text-decoration:none}nav a[aria-current]{background:#0b1a2e;color:#fff;border-color:#0b1a2e}iframe{width:100%;max-width:420px;height:600px;border:0}textarea{width:100%;height:110px;border:1px solid #cfd9e4;border-radius:12px;padding:10px;font:12px ui-monospace,monospace}button,.btn{display:inline-block;background:#19d38e;color:#06281b;border:0;border-radius:99px;padding:12px 20px;font-weight:800;font-size:15px;margin-top:8px;text-decoration:none}`;
  const body = `<div class="top"><a class="back" id="back" href="/" aria-label="Back">‹</a><b>Radar4Life</b></div><main><header class="hero"><h1>Free box for your website</h1><p>For libraries, schools and community groups. It shows free things near your town and updates by itself. No cost, no cookies, no sign-up.</p></header>
<nav>${CITIES.map(c => `<a href="/box-kit?area=${c.slug}"${c.slug === city.slug ? ' aria-current="page"' : ""}>${esc(c.name)}</a>`).join("")}</nav>
<h2>This is what visitors see</h2><iframe src="/box?area=${city.slug}" title="Preview"></iframe>
<h2>Copy this into your page</h2><textarea id="code" readonly>${esc(code)}</textarea><button id="copy" type="button">Copy the code</button>
<h2>No website? Put up a poster</h2><p>An A4 poster with a QR code for ${esc(city.name)}.</p><a class="btn" href="/poster?area=${city.slug}">Open the poster</a>
<h2>Questions</h2><p><a href="mailto:hello@radar4life.com">hello@radar4life.com</a> · <a href="/">radar4life.com</a></p></main>
<script nonce="${nonce}">document.getElementById("back").onclick=e=>{if(history.length>1&&document.referrer.startsWith(location.origin)){e.preventDefault();history.back()}};const b=document.getElementById("copy"),t=document.getElementById("code");b.onclick=async()=>{try{await navigator.clipboard.writeText(t.value)}catch(e){t.select();document.execCommand("copy")}b.textContent="Copied"}</script>`;
  return page("Free box for your website | Radar4Life", css, body, `default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, "no-store");
}
