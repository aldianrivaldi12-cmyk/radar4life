import type { Env } from "./index";
import { issueOf, isFriday, shortDate, type Issue, type Pick } from "../src/friday";
import { londonNow, online } from "./speaker";
import type { Item } from "../src/lib";
import { fit, giant, logo, mark, text, turn, type Art } from "./card";

/*
  Radar Friday: chosen on Friday morning, kept in `office_state` (friday:<day>), shown at /friday, and drawn as an email.
  Nothing here sends anything. Which service sends it is the owner's choice; until then he sees it in the Office and on /friday.
*/
const SITE = "https://radar4life.com", INK = "#0b1626", FOREST = "#006c4d", CLAY = "#a8391f", GREY = "#46566a", LINE = "#e3e8ee";
export const FIRST = "2027-01-01";

export async function issues(env: Env, n = 1): Promise<Issue[]> {
  const rows = (await env.DB.prepare("SELECT v FROM office_state WHERE k LIKE 'friday:2%' ORDER BY k DESC LIMIT ?").bind(n).all<{ v: string }>()).results ?? [];
  return rows.map(r => JSON.parse(r.v) as Issue);
}
export async function issueFor(env: Env, day: string): Promise<Issue | null> {
  const r = await env.DB.prepare("SELECT v FROM office_state WHERE k=?").bind(`friday:${day}`).first<{ v: string }>(); return r ? (JSON.parse(r.v) as Issue) : null;
}
/** What an issue of today would hold, without keeping it. */
export async function draft(env: Env, toItem: Parameters<typeof online>[1], day = londonNow().day): Promise<Issue | null> {
  const before = new Set((await issues(env, 3)).flatMap(i => i.picks.map(p => p.id))); return issueOf(await online(env, toItem), day, Math.floor(Date.now() / 1000), before);
}
/** Fridays from seven: once a week, or not at all when too few offers are good enough. */
export async function fridayTick(env: Env, toItem: Parameters<typeof online>[1], ring: (title: string, body: string) => Promise<unknown>): Promise<void> {
  const { day, min } = londonNow(); if (!isFriday(day) || day < FIRST || min < 7 * 60 || (await issueFor(env, day))) return;
  const i = await draft(env, toItem, day); if (!i) return;
  const made = await env.DB.prepare("INSERT OR IGNORE INTO office_state (k,v) VALUES (?,?)").bind(`friday:${day}`, JSON.stringify(i)).run();
  if (made.meta.changes) await ring("Radar Friday siap", i.subject);
}

const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (path: string) => `${SITE}${path}${path.includes("?") ? "&" : "?"}s=email-friday`;
const btn = (href: string, label: string, bg = INK, ink = "#ffffff") => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${bg}" style="border-radius:999px"><a href="${href}" style="display:inline-block;padding:13px 24px;font-size:16px;font-weight:bold;color:${ink};text-decoration:none">${e(label)}</a></td></tr></table>`;
const pick = (p: Pick, n: number) => `<tr><td style="padding:22px 28px;${n ? `border-top:1px solid ${LINE}` : ""}">
<div style="font-size:14px;font-weight:bold;color:${GREY}">${e(p.shop)}</div>
<a href="${link(`/feed/item-${p.id}`)}" style="display:block;margin:4px 0 6px;font-size:28px;line-height:1.1;font-weight:bold;letter-spacing:-.5px;color:${/free/i.test(p.fig) ? FOREST : CLAY};text-decoration:none">${e(p.fig)}</a>
<div style="font-size:16px;line-height:1.5;color:${INK}">${e(p.line)}</div>
${p.code ? `<div style="margin-top:10px"><span style="display:inline-block;padding:7px 14px;border:2px dashed #b58a32;border-radius:9px;background:#fbf4e2;font-size:16px;font-weight:bold;color:${INK}">Code ${e(p.code)}</span></div>` : ""}
<div style="margin-top:9px;font-size:13px;color:${GREY}">${p.ends ? `<b style="color:${CLAY}">${e(p.ends)}</b> &nbsp; ` : ""}Checked ${shortDate(p.checked)} &nbsp; <a href="${link(`/feed/item-${p.id}`)}" style="color:${FOREST};font-weight:bold">See the offer</a></div></td></tr>`;

const weekNo = (day: string) => Math.round((Date.parse(day + "T12:00:00Z") - Date.parse(FIRST + "T12:00:00Z")) / 6048e5);
/** The email. `out` is the unsubscribe address the sending service fills in; without it this is the page on our own site. */
export function mailHtml(i: Issue, out?: string): string {
  const head = (t: string) => `<div style="font-size:22px;font-weight:bold;letter-spacing:-.3px;color:${INK}">${t}</div>`;
  const kids = i.kids.length ? `<tr><td bgcolor="#eaf6f0" style="padding:26px 28px">${head("Kids eat free this weekend")}${i.kids.map(k => `<div style="margin-top:16px;font-size:16px;line-height:1.5;color:${INK}"><b>${e(k.place)}</b><br>${e(k.deal)}<div style="font-size:14px;color:${GREY}">${e(k.note)} Checked ${shortDate(k.checked)}.</div></div>`).join("")}<div style="margin-top:20px">${btn(link("/kids"), "Find one near you", FOREST)}</div></td></tr>` : "";
  const day = i.moment ? `<tr><td style="padding:26px 28px">${head(`${e(i.moment.name)}, ${e(i.moment.when)}`)}<div style="margin:6px 0 0;font-size:16px;line-height:1.5;color:${INK}">${e(i.moment.line)}. <a href="${link(i.moment.to)}" style="color:${FOREST};font-weight:bold">See what is on</a></div></td></tr>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${e(i.subject)}</title></head>
<body style="margin:0;padding:0;background:#eaeff3"><div style="display:none;max-height:0;overflow:hidden">${e(i.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eaeff3"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-radius:22px;overflow:hidden;font-family:Helvetica,Arial,sans-serif">
<tr><td><a href="${link("/")}"><img src="${SITE}/api/card/friday-${i.day}.png" width="600" alt="${e(`Radar Friday, ${shortDate(i.day)}: ${i.picks.map(p => `${p.shop} ${p.fig}`).join(", ")}`)}" style="display:block;width:100%;height:auto;border:0;font-size:28px;font-weight:bold;color:${INK}"></a></td></tr>
<tr><td style="padding:26px 28px 6px;font-size:17px;line-height:1.55;color:${INK}">${e(i.hello)}</td></tr>
${i.picks.map(pick).join("")}
<tr><td style="padding:2px 28px 30px">${btn(link("/online"), "See every offer")}</td></tr>
${kids}${day}
<tr><td bgcolor="${INK}" style="padding:24px 28px;font-size:13px;line-height:1.7;color:#c6d3e3"><b style="color:#ffffff">Radar4Life</b><br>Free and cheap things in the UK, checked and dated. No shop paid to be in this email. Offers can change or sell out, so look at the shop's page before you buy.<br>
<a href="mailto:hello@radar4life.com" style="color:#ffffff">hello@radar4life.com</a>${out ? ` &nbsp; <a href="${SITE}/friday/${i.day}" style="color:#ffffff">Read it in your browser</a><br>You get this because you joined the Friday list. <a href="${out}" style="color:#ffffff">Unsubscribe</a>` : ` &nbsp; <a href="${SITE}/newsletter" style="color:#ffffff">Get it by email</a>`}</td></tr>
</table></td></tr></table></body></html>`;
}
export function mailText(i: Issue, out?: string): string {
  return [`RADAR FRIDAY, ${shortDate(i.day)}`, "", i.hello, "", ...i.picks.flatMap(p => [`${p.shop}: ${p.fig}`, p.line, [p.code && `Code ${p.code}`, p.ends, `Checked ${shortDate(p.checked)}`].filter(Boolean).join(". "), link(`/feed/item-${p.id}`), ""]),
    ...(i.kids.length ? ["KIDS EAT FREE THIS WEEKEND", "", ...i.kids.map(k => `${k.place}: ${k.deal}. ${k.note} Checked ${shortDate(k.checked)}.`), link("/kids"), ""] : []),
    ...(i.moment ? [`${i.moment.name}, ${i.moment.when}: ${i.moment.line}. ${link(i.moment.to)}`, ""] : []),
    "Radar4Life. No shop paid to be in this email. Offers can change or sell out.", "hello@radar4life.com", ...(out ? [`Unsubscribe: ${out}`] : [])].join("\n");
}

/** For the shop icons in the header. */
export const headItems = (i: Issue): Item[] => i.picks.map(p => ({ id: p.id, placeName: p.shop, title: p.line, sourceUrl: p.url, website: null }) as unknown as Item);
const TICKETS: [string, string][] = [["#e3b04b", INK], ["#8fe3c4", INK], ["#ffffff", INK], [CLAY, "#ffffff"], [FOREST, "#ffffff"]], TILT = [-4, 3, -2.5, 4, -3], DROP = [0, 26, 6, 30, 8];
/** "Up to 50% off" stands as a small, a giant and a small line; other labels are broken where they fit. */
export function figureRows(fig: string): { s: string; big: boolean }[] {
  const f = fig.replace(/, was .*/, ""), m = /^(up to|at least|from|save|kids eat)?\s*(\d for (?:£\d+|\d)|£?[\d.]+(?:%|p)?|[½⅓¼]|free)\s*(.*)$/i.exec(f);
  return m ? [m[1], m[2], m[3]].map((s, k) => ({ s: s ?? "", big: k === 1 })).filter(r => r.s) : [{ s: f, big: true }];
}
/** The top of the email IS this week's list: the five figures on tickets with the shops' own icons. No stock photo, so no two weeks look alike. */
export function headerSvg(i: Issue, art: Art): string {
  const W = 1200, H = 600, n = i.picks.length, gap = 20, w = (W - 96 - gap * (n - 1)) / n, h = 306, g = giant("RADAR FRIDAY", 46, 150, 800, 48, "start"), items = headItems(i), turnBy = weekNo(i.day);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${INK}"/><g fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="3">${[160, 300, 440, 580, 720].map(r => `<circle cx="600" cy="420" r="${r}"/>`).join("")}</g>${g.svg.replaceAll(`fill="${INK}"`, 'fill="#fff"')}`;
  out += `<circle cx="1112" cy="80" r="37" fill="#fff"/>` + mark(1080, 48, 64) + text(shortDate(i.day), 1056, 94, "bold", 34, "#e3b04b", `text-anchor="end"`);
  i.picks.forEach((p, k) => {
    const x = 48 + k * (w + gap), y = 218 + DROP[k], [bg, ink] = turn(TICKETS, k + turnBy), mid = x + w / 2, rows = figureRows(p.fig), px = rows.map(r => (r.big ? fit(r.s, "poster", w - 30, 112, 30) : fit(r.s, "bold", w - 30, 28, 17)));
    const high = rows.reduce((t, r, j) => t + (r.big ? px[j] * 0.74 : px[j]) + 10, 0); let ty = y + 96 + (h - 96 - 52 - high) / 2;
    out += `<g transform="rotate(${TILT[k]} ${mid} ${y + h / 2})"><path fill-rule="evenodd" fill="${bg}" d="M${x + 24} ${y}H${x + w - 24}A24 24 0 0 1 ${x + w} ${y + 24}V${y + h - 24}A24 24 0 0 1 ${x + w - 24} ${y + h}H${x + 24}A24 24 0 0 1 ${x} ${y + h - 24}V${y + 24}A24 24 0 0 1 ${x + 24} ${y}Z"/>${logo(items[k], art, mid - 36, y + 20, 72)}`;
    rows.forEach((r, j) => { ty += r.big ? px[j] * 0.72 : px[j] * 0.8; out += text(r.s, mid, ty, r.big ? "poster" : "bold", px[j], ink, `text-anchor="middle"`); ty += r.big ? 12 : px[j] * 0.2 + 10; });
    out += text(p.shop, mid, y + h - 24, "bold", fit(p.shop, "bold", w - 24, 25, 13), ink, `text-anchor="middle"`) + "</g>";
  });
  return out + "</svg>";
}
