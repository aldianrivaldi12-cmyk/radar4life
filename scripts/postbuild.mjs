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
  h = h.replace("</head>", `<link rel="canonical" href="${SITE}/${c.slug}" /></head>`);
  mkdirSync(`dist/${c.slug}`, { recursive: true });
  writeFileSync(`dist/${c.slug}/index.html`, h);
}
const pages = ["", "explore", "best", "online", "venues", "submit", "privacy", "terms", ...cities.map(c => c.slug)];
const day = new Date().toISOString().slice(0, 10);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${SITE}/${p}</loc><lastmod>${day}</lastmod></url>`).join("\n")}\n</urlset>\n`);
console.log(`postbuild: ${cities.length} city pages + sitemap`);
