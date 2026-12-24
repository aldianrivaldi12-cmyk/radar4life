// After vite build: one static HTML page per city (own title, description, canonical) + sitemap.xml.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const SITE = "https://radar4life.com";
const src = readFileSync("src/cities.ts", "utf8");
const cities = [...src.matchAll(/slug: "([a-z]+)", name: "([A-Za-z ]+)"/g)].map(m => ({ slug: m[1], name: m[2] }));
const base = readFileSync("dist/index.html", "utf8");
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
for (const c of cities) {
  const title = `Free and cheap things in ${c.name} today | Radar4Life`;
  const desc = `Free events, coupons, deals and clearance near you in ${c.name}, on a live radar. Checked by the community, free to use.`;
  let h = base
    .replace(/<title>.*?<\/title>/s, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`);
  h = h.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}/${c.slug}" />`).replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${SITE}/${c.slug}" />`);
  mkdirSync(`dist/${c.slug}`, { recursive: true });
  writeFileSync(`dist/${c.slug}/index.html`, h);
}
const TOPICS = {
  free: [c => `Free things to do in ${c} today`, c => `Free events, sessions, samples and freebies in and around ${c}, live on a radar. Every offer shows its source and when it was last checked.`],
  deals: [c => `Deals and cheap offers in ${c} today`, c => `Cheap deals and offers in and around ${c}: set menus, meal deals and discounts, live on a radar with the source shown on each.`],
  events: [c => `Free and cheap events in ${c} this week`, c => `Free and cheap events in and around ${c} this week, from community sessions to markets, with the date, place and source shown.`],
  clearance: [c => `Clearance and sale offers in ${c}`, c => `Clearance and sale offers in shops around ${c}, live on a radar with the discount, the shop and the last check shown.`],
};
const topicPages = [];
for (const c of cities) for (const [t, [h, d]] of Object.entries(TOPICS)) {
  const title = `${h(c.name)} | Radar4Life`, desc = d(c.name), url = `${SITE}/${c.slug}/${t}`;
  const out = base
    .replace(/<title>.*?<\/title>/s, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`);
  mkdirSync(`dist/${c.slug}/${t}`, { recursive: true });
  writeFileSync(`dist/${c.slug}/${t}/index.html`, out);
  topicPages.push(`${c.slug}/${t}`);
}
const STATIC = {
  about: ["About Radar4Life | Free and cheap, near you", "Radar4Life is a live UK radar of free events, community sessions, coupons, deals and clearance, with the source and last check shown on every offer.", "About Radar4Life", "Radar4Life is a live radar of free and cheap things across the UK. Every offer shows where it came from and when it was last checked."],
  "free-help": ["Free help you may be owed | Radar4Life", "Official UK schemes and discounts: Healthy Start, free school meals, Warm Home Discount, NHS help with costs and more, with links to the official pages.", "Free help you may be owed", "Official schemes and discounts across the UK, with links to the official pages. Rules differ by nation and council."],
  savings: ["Savings finder: UK help you may be owed | Radar4Life", "Answer a few questions and see UK schemes you may qualify for: Winter Fuel Payment, Household Energy Payment, Healthy Start, free courses and £1 days out. Official sources only.", "What could you be saving?", "A private savings finder for the UK. Answer a few questions and see the schemes you may qualify for, with links to the official pages. Your answers stay on your device."],
  game: ["Radar Catch: a radar game with real offers | Radar4Life", "A 45 second radar game. Real free and cheap offers near you appear as dots in their true direction. Catch them, build combos and earn points.", "Radar Catch", "A 45 second game on a live radar. Real free and cheap offers near you appear as dots. Catch them and earn points. Points are just for fun."],
  online: ["Online offers across the UK: samples, codes and deals | Radar4Life", "Free samples, first-order codes, student discounts and clearance from UK shops and brands online, each with its source and the date it was last checked.", "Online offers across the UK", "Free samples, codes, deals and clearance from UK brands, each with its source and the date it was last checked."],
  contact: ["Contact | Radar4Life", "Contact Radar4Life: questions, feedback, listing a venue, or a request about your data.", "Contact Radar4Life", "Email hello@radar4life.com for questions, feedback, listing a venue or data requests."],
  "how-we-are-paid": ["How Radar4Life is paid | Radar4Life", "How Radar4Life earns money: labelled affiliate links and sponsored listings. Money never decides the order of offers.", "How Radar4Life is paid", "Radar4Life is free to use. We may earn a commission from labelled affiliate links and from sponsored listings. Neither decides the order of offers."],
  venues: ["List your free or cheap offer | Radar4Life", "List a free or cheap offer for free on Radar4Life and reach people nearby when it matters.", "Got a free or cheap offer? Get found.", "Radar4Life puts your offer in front of people nearby. It is free to list."],
  privacy: ["Privacy Policy | Radar4Life", "How Radar4Life handles your data: location stays on your device, no tracking cookies, no selling of data.", "Privacy Policy", "Your location stays in your browser. We use no advertising or tracking cookies and do not sell your data."],
  terms: ["Terms of Use | Radar4Life", "Terms of use for Radar4Life, a free guide to offers near you.", "Terms of Use", "Radar4Life is a free guide to offers near you. Offers can change, so check with the venue first."],
};
for (const [slug, [title, desc, h1, text]] of Object.entries(STATIC)) {
  let h = base
    .replace(/<title>.*?<\/title>/s, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${SITE}/${slug}" />`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}/${slug}" />`)
    .replace('<div id="root"></div>', `<div id="root"><section id="seo-content"><h1>${esc(h1)}</h1><p>${esc(text)}</p></section></div>`);
  mkdirSync(`dist/${slug}`, { recursive: true });
  writeFileSync(`dist/${slug}/index.html`, h);
}
// Kids guide: the offers are also written into the HTML, so search engines see them without running the app.
const kidsSrc = readFileSync("src/kids.ts", "utf8");
const today = new Date().toISOString().slice(0, 10);
const deals = [...kidsSrc.matchAll(/place: "([^"]+)", price: "([^"]+)".*?until: (RECHECK|"[0-9-]+").*?deal: "([^"]+)"/g)]
  .filter(m => (m[3] === "RECHECK" ? kidsSrc.match(/const RECHECK = "([0-9-]+)"/)[1] : m[3].slice(1, -1)) >= today);
const list = `<ul>${deals.map(m => `<li><b>${esc(m[1])}</b>: ${esc(m[4])}</li>`).join("")}</ul>`;
const kidPages = [{ slug: "kids", name: null }, ...cities.map(c => ({ slug: `kids/${c.slug}`, name: c.name }))];
for (const k of kidPages) {
  const title = k.name ? `Kids eat free in ${k.name} today | Radar4Life` : "Kids eat free near you: today and by weekday | Radar4Life";
  const h1 = k.name ? `Kids eat free in ${k.name}` : "Kids eat free today";
  const desc = `Where children eat free or for £1${k.name ? ` in ${k.name}` : " in the UK"} today, with free playgrounds, museums and family sessions nearby. Each offer links to its terms.`;
  const url = `${SITE}/${k.slug}`;
  const h = base
    .replace(/<title>.*?<\/title>/s, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
    .replace('<div id="root"></div>', `<div id="root"><section id="seo-content"><h1>${esc(h1)}</h1><p>${esc(desc)}</p>${list}<p>${cities.map(c => `<a href="/kids/${c.slug}">${esc(c.name)}</a>`).join(" · ")}</p></section></div>`);
  mkdirSync(`dist/${k.slug}`, { recursive: true });
  writeFileSync(`dist/${k.slug}/index.html`, h);
}
const pages = [...kidPages.map(k => k.slug), "", "explore", "best", "online", "venues", "submit", "privacy", "terms", "about", "contact", "how-we-are-paid", "free-help", "savings", "sales", "feed", "season", "how-it-works", "game", "fuel", "radar", "map", "january", "learn", "money", "social-tariffs", "free-day", "zero-saturday", "newsletter", "post", "ideas", ...cities.map(c => c.slug), ...topicPages];
const day = new Date().toISOString().slice(0, 10);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${SITE}/${p}</loc><lastmod>${day}</lastmod></url>`).join("\n")}\n</urlset>\n`);
console.log(`postbuild: ${cities.length} city pages + ${topicPages.length} topic pages + sitemap`);
