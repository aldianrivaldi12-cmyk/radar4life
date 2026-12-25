// Puts real, crawlable content (heading, list of live offers, structured data) into the HTML of the home page and city pages.
// React replaces this content as soon as the app starts, so people see the normal app; crawlers that do not run JavaScript see the offers.
import { KID_DEALS, onDay, weekAhead, type KidDeal } from "../src/kids.ts";
import type { Nearest } from "./branches";
import { CITIES, TOPICS, TOPIC_TEXT, cityTopic, type City } from "../src/cities";

export const KIDS_ROUTES = ["/kids", ...CITIES.map(c => "/kids/" + c.slug)];
// Built as <path>/index.html: asked for with a slash so visitors and Google are not sent through a redirect first.
export const FOLDER_PAGES = ["/about", "/free-help", "/savings", "/game", "/contact", "/how-we-are-paid", "/venues", "/privacy", "/terms"];
export const SEO_ROUTES = ["/", ...CITIES.map(c => "/" + c.slug), ...CITIES.flatMap(c => TOPICS.map(t => `/${c.slug}/${t}`))];
export type SeoItem = { id: number; type: string; category: string; title: string; place_name: string; postcode: string; start_at: number; end_at: number; value_label: string; source_url: string | null; online: number; img?: string | null };

export const seoCity = (path: string): City | null => CITIES.find(c => path === "/" + c.slug) ?? cityTopic(path)?.city ?? null;
export const seoTopic = (path: string) => cityTopic(path)?.topic ?? null;
export const seoPath = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ldJson = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const WHEN = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const when = (sec: number) => WHEN.format(new Date(sec * 1000));
const iso = (sec: number) => new Date(sec * 1000).toISOString();

export function structured(path: string, city: City | null, items: SeoItem[]) {
  const site = "https://radar4life.com";
  const blocks: unknown[] = [];
  if (path === "/") {
    blocks.push({ "@context": "https://schema.org", "@type": "Organization", name: "Radar4Life", url: site + "/", logo: site + "/icon-512.png", sameAs: ["https://www.instagram.com/radar4life.team/", "https://www.tiktok.com/@radar4life", "https://www.pinterest.co.uk/radar4lifeteam/"] });
    blocks.push({ "@context": "https://schema.org", "@type": "WebSite", name: "Radar4Life", url: site + "/" });
  }
  const events = items.filter(i => !i.online && (i.type === "events" || i.type === "free") && i.start_at > 0 && i.end_at > i.start_at);
  if (events.length) {
    blocks.push({
      "@context": "https://schema.org", "@type": "ItemList", name: city ? `Free and cheap things in ${city.name}` : "Free and cheap things near you",
      itemListElement: events.map((i, n) => ({
        "@type": "ListItem", position: n + 1,
        item: {
          "@type": "Event", name: i.title, startDate: iso(i.start_at), endDate: iso(i.end_at),
          // Only facts we hold: the title, place and value line. No made-up organiser or performer; image only when the offer has a real one.
          description: [i.title, i.place_name ? `at ${i.place_name}` : "", i.value_label ? `(${i.value_label})` : ""].filter(Boolean).join(" ").replace(/\s+/g, " ").trim() + ". Listed on Radar4Life with its source and last check.",
          ...(i.img ? { image: [`${site}/api/img/i${i.id}`] } : {}),
          eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          location: { "@type": "Place", name: i.place_name, address: { "@type": "PostalAddress", ...(i.postcode && i.postcode !== "-" ? { postalCode: i.postcode } : { streetAddress: i.place_name }), addressCountry: "GB" } },
          ...(i.type === "free" ? { isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "GBP", availability: "https://schema.org/InStock", url: i.source_url || site + path } } : {}),
        },
      })),
    });
  }
  return blocks.map(ldJson).join("");
}

function body(path: string, city: City | null, items: SeoItem[]) {
  const topic = seoTopic(path);
  const h1 = city && topic ? TOPIC_TEXT[topic].h1(city.name) : city ? `Free and cheap things in ${city.name} today` : "Free and cheap offers near you across the UK";
  const intro = city && topic ? TOPIC_TEXT[topic].intro(city.name) + " Offers show where they came from and when they were last checked." : city
    ? `A live radar of free events, sessions, coupons, deals and clearance in and around ${city.name}. Offers show where they came from and when they were last checked.`
    : "A live radar of free events, community sessions, coupons, deals and clearance across the UK. Offers show where they came from and when they were last checked.";
  const list = items.length
    ? `<ul>${items.map(i => `<li><b>${esc(i.title)}</b>, ${esc(i.online ? "online" : i.place_name)}${i.value_label ? `, ${esc(i.value_label)}` : ""}. ${i.type === "events" && i.start_at >= Math.floor(Date.now() / 1000) - 86400 && i.end_at > Date.now() / 1000 ? esc(when(i.start_at)) : ""}</li>`).join("")}</ul>`
    : "<p>Open the radar to see what is live near you right now.</p>";
  const others = CITIES.filter(c => c.slug !== city?.slug).map(c => `<a href="/${c.slug}${topic ? "/" + topic : ""}">${esc(c.name)}</a>`).join(" · ");
  const more = city ? TOPICS.filter(t => t !== topic).map(t => `<a href="/${city.slug}/${t}">${esc(TOPIC_TEXT[t].h1(city.name))}</a>`).join(" · ") : "";
  return `<section id="seo-content"><h1>${esc(h1)}</h1><p>${esc(intro)}</p>${list}${more ? `<p>${more}</p>` : ""}<p>Other cities: ${others}</p><p><a href="/online">Online offers</a> · <a href="/how-we-are-paid">How we are paid</a> · <a href="/about">About</a></p></section>`;
}

export function withSeo(res: Response, path: string, items: SeoItem[]): Response {
  const city = seoCity(path);
  const head = structured(path, city, items);
  const noindex = seoTopic(path) !== null && items.length === 0;
  const out = new HTMLRewriter()
    .on("div#root", { element(e) { e.append(body(path, city, items), { html: true }); } })
    .on("head", { element(e) { if (head) e.append(head, { html: true }); } })
    .transform(res);
  const headers = new Headers(out.headers);
  headers.delete("etag");
  headers.set("cache-control", "public, max-age=300");
  if (noindex) headers.set("x-robots-tag", "noindex, follow"); // an empty topic page is thin content, so keep it out of search until it has offers
  return new Response(out.body, { status: out.status, headers });
}

/** The kids guide as plain HTML: who feeds children free today, the nearest branch in a city, and the coming week. The page itself shows the same. */
export function kidsHtml(city: City | null, today: string, b: { known: string[]; near: Record<string, Nearest> } | null): string {
  const far = (d: KidDeal) => !!(b && (d.few || (d.chain && b.known.includes(d.chain) && !b.near[d.chain])));
  const line = (d: KidDeal) => { const n = d.chain ? b?.near[d.chain] : undefined; return `<li><b>${esc(d.place)}</b> (${esc(d.price)}): ${esc(d.deal)}. ${esc(d.note)}${n && (n.area || n.postcode) ? ` Nearest: ${esc(n.area || n.postcode)}, ${n.miles} miles from the centre.` : ""}</li>`; };
  const on = KID_DEALS.filter(d => onDay(d, today) && !far(d)), where = city ? ` in ${city.name}` : "";
  const w = weekAhead(today, far), week = w.days.map(d => `<li><b>${d.name}</b>: ${esc(d.text)}.</li>`).join("");
  return `<h1>Kids eat free${esc(where)} today</h1><p>Where children eat free or for £1${esc(where || " in the UK")}, with free playgrounds, museums and family sessions nearby. Check with the branch before you go.</p>`
    + (on.length ? `<ul>${on.map(line).join("")}</ul>` : "<p>Most places are closed on Christmas Day.</p>")
    + `<h2>Kids eat free${esc(where)} by day of the week</h2><p>Every day: free at ${esc(w.daily.free.join(", "))}${w.daily.low.length ? esc(`; £1 or less at ${w.daily.low.join(", ")}`) : ""}.</p><ul>${week}</ul><p>${CITIES.filter(c => c !== city).map(c => `<a href="/kids/${c.slug}">Kids eat free in ${esc(c.name)}</a>`).join(" · ")}</p>`;
}
export const withKids = (res: Response, city: City | null, today: string, b: Parameters<typeof kidsHtml>[2]): Response =>
  new HTMLRewriter().on("#seo-content", { element(e) { e.setInnerContent(kidsHtml(city, today, b), { html: true }); } }).transform(res);

// The static sitemap lists every city topic page, but an empty one is served with noindex. Drop those entries so the sitemap
// only lists pages Google is allowed to index; they come back by themselves as soon as the page has offers.
export function dropFromSitemap(xml: string, emptyPaths: Set<string>): string {
  return xml.replace(/<url><loc>https:\/\/radar4life\.com(\/[^<]*)<\/loc>[\s\S]*?<\/url>\s*/g, (m, p: string) => (emptyPaths.has(seoPath(p)) ? "" : m));
}


// Plain pages (not city or kids pages) are single-page-app routes, so crawlers that do not run JavaScript only saw the home title.
// This gives each public page its own title, description, canonical and share tags in the HTML itself.
export const PAGE_SEO: Record<string, [string, string]> = {
  "/radar": ["Live radar: free and cheap things near you | Radar4Life", "Free entry, deals, clearance and events near you across the UK, nearest first. Each one shows its source and when it was checked."],
  "/map": ["Map of free and cheap places, toilets, petrol and walks | Radar4Life", "A UK map of free museums, deals, public toilets, petrol prices, playgrounds, food banks and walks near you."],
  "/january": ["January energy price rise: what to do now | Radar4Life", "A short checklist for the 1 January energy price change: your new monthly cost, when to send a meter reading and where to get help."],
  "/hunt": ["The hunt: twelve real offers, one bag | Radar4Life", "Go through twelve UK sales, codes and freebies one by one, keep what you like and send the bag to a friend. Your favourite shops come first."],
  "/learn": ["Free courses, library books and audiobooks in the UK | Radar4Life", "Free online courses, jobs training, ebooks and audiobooks you can borrow in the UK, with links to the official pages."],
  "/explore": ["Browse free and cheap things by kind | Radar4Life", "Free places, sessions, food, shops, tickets and money help near you in the UK, one tap each."],
  "/submit": ["Add a free or cheap offer you spotted | Radar4Life", "Seen something free or cheap? Send it in. Free to list, and we check each one before it goes live."],
  "/ideas": ["Ideas board: tell us what to build next | Radar4Life", "Suggest a feature or vote for one. No sign-up needed."],
  "/insights": ["What is free right now, in numbers | Radar4Life", "How many free and cheap things are live, by kind and source. Counts only, no personal data."],
  "/alerts": ["Alerts for free things near you | Radar4Life", "Get a phone alert when something free or cheap appears near you. No marketing."],
  "/game": ["Radar Catch: a radar game with real offers | Radar4Life", "A 45 second radar game with real free and cheap offers near you."],
  "/contact": ["Contact | Radar4Life", "Contact Radar4Life: questions, feedback, listing a venue, or a request about your data."],
  "/privacy": ["Privacy Policy | Radar4Life", "How Radar4Life handles your data: location stays on your device, no tracking cookies, no selling of data."],
  "/terms": ["Terms of Use | Radar4Life", "Terms of use for Radar4Life, a free guide to offers near you."],
  "/savings": ["Savings Finder: money you could claim in the UK | Radar4Life", "Check what you could claim in the UK: benefits, discounts and help with bills. A guide with official links, free to use."],
  "/money": ["Money help: bills, social tariffs and free support | Radar4Life", "Plain guides to cutting bills and finding free official help in the UK."],
  "/sales": ["Boxing Day and winter sales 2026: UK sales on now, biggest cuts first | Radar4Life", "UK winter sales shop by shop, biggest cuts first: Next, M&S, IKEA, Boots, Argos and more, with the day we read each one, what opens next and who is open on Boxing Day."],
  "/free-day": ["Plan your £0 day out in the UK | Radar4Life", "Build a free day out near you from real free places, sessions and offers."],
  "/fuel": ["Cheapest petrol and diesel near you | Radar4Life", "Find cheaper fuel stations near you across the UK, updated from official price data."],
  "/social-tariffs": ["Social tariffs: cheaper broadband and mobile in the UK | Radar4Life", "Social tariffs are low-price broadband and mobile plans for people on certain benefits. See who offers them and how to ask."],
  "/free-help": ["Free official help in the UK | Radar4Life", "Support you may be able to claim from official UK sources, with links."],
  "/newsletter": ["Free and cheap things in your inbox, weekly | Radar4Life", "One short email on Fridays with free and cheap things near you. No spam, leave any time."],
  "/venues": ["For venues: list your free events and offers | Radar4Life", "Venues and local businesses can list free events and offers on Radar4Life at no cost."],
  "/post": ["Post a free or cheap offer for your business | Radar4Life", "Add a free or low-cost offer in about a minute. Free to post, checked by our team within one working day."],
  "/about": ["About Radar4Life: a free UK radar for free and cheap | Radar4Life", "Who we are, where our data comes from and how we credit our sources."],
  "/how-we-are-paid": ["How Radar4Life is paid | Radar4Life", "Plain answer on how the site earns money and what we never do."],
  "/feed": ["Feed: free and cheap finds near you, newest first | Radar4Life", "A daily feed of free and cheap things near you in the UK: like, comment and share what is worth it. No sign-up."],
  "/how-it-works": ["What is Radar4Life? A guide to finding free and cheap things near you", "What Radar4Life is, how to use it in five short steps you can try, and what you get. Free to use, no account, all over the UK."],
  "/season": ["What’s coming up in the UK: Christmas, sales, half term, Easter | Radar4Life", "The next dates to plan for, with free and cheap things near you for each one, and a button to add the day to your calendar."],
  "/best": ["Best free and cheap things near you this week | Radar4Life", "The best free and cheap offers near you right now."],
};

export function withThreadMeta(res: Response, path: string, title: string, desc: string): Response {
  const out = withMeta(res, path, `${title} | Radar4Life`, desc), h = new Headers(out.headers);
  h.set("x-robots-tag", "noindex");
  return new Response(out.body, { status: out.status, headers: h });
}
export function withPageMeta(res: Response, path: string): Response {
  const m = PAGE_SEO[path];
  return m ? withMeta(res, path, m[0], m[1]) : res;
}
function withMeta(res: Response, path: string, title: string, desc: string): Response {
  const url = "https://radar4life.com" + path;
  const out = new HTMLRewriter()
    .on("title", { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute("content", desc); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute("href", url); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute("content", title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute("content", desc); } })
    .on('meta[property="og:url"]', { element(e) { e.setAttribute("content", url); } })
    .transform(res);
  const headers = new Headers(out.headers);
  headers.delete("etag");
  return new Response(out.body, { status: out.status, headers });
}
