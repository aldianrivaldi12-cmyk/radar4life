/* A look at a new design on a real phone, nothing more. It has no database, no keys and no Office; it reads the public answers of radar4life.com and keeps nothing. Never merge this into main. */
import { serveMark } from "./marks";
const LIVE = "https://radar4life.com";
const OPEN = /^\/api\/(items|fuel|sky|stats|img|brand|photo|fresh|card|feed|heat|sport|outdoors|openactive|kids|kids-near|sessions|travel|place|geocode|ideas)(\/|$)/;
export default {
  async fetch(req: Request, env: { ASSETS: { fetch(r: Request): Promise<Response> } }, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    const url = new URL(req.url); let res: Response;
    if (/^\/(office|admin|moderation|mcp)\b/.test(url.pathname)) return new Response("Not here", { status: 404 });
    if (url.pathname.startsWith("/api/mark/")) return serveMark(req, ctx, url.pathname.slice(10));
    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "GET") return Response.json({ ok: true, test: true }); // likes, forms and visits go nowhere
      if (!OPEN.test(url.pathname)) return Response.json({}, { status: 404 });
      res = await fetch(LIVE + url.pathname + url.search, { headers: { accept: req.headers.get("accept") ?? "*/*", "user-agent": "Radar4LifeBot (design test, headless)" } });
    } else res = await env.ASSETS.fetch(/\.[a-z0-9]+$/i.test(url.pathname) ? req : new Request(url.origin + "/", req)); // every page is the one page
    const out = new Response(res.body, res); out.headers.set("x-robots-tag", "noindex, nofollow"); return out;
  },
};
