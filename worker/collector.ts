import { geocode, now, type Env } from "./index";

export type Candidate = {
  extId: string;
  type: "free" | "coupons" | "deals" | "clearance" | "events";
  category: "food" | "supermarket" | "shopping" | "fashion" | "beauty" | "home" | "tech" | "travel" | "entertainment" | "tickets" | "family" | "fuel" | "services";
  title: string;
  placeName: string;
  postcode?: string;
  lat?: number;
  lng?: number;
  startAt?: number;
  endAt: number;
  valueLabel: string;
  savingPence?: number;
  sourceUrl?: string;
  online?: boolean; // no place: shown in the Online section, never in nearby search
};

export type Adapter = {
  name: string;
  enabled: (env: Env) => boolean;
  fetch: (env: Env) => Promise<Candidate[]>;
};

const UK_BOX = { minLat: 49.8, maxLat: 61, minLng: -8.7, maxLng: 1.8 };
const inUk = (lat: number, lng: number) =>
  lat >= UK_BOX.minLat && lat <= UK_BOX.maxLat && lng >= UK_BOX.minLng && lng <= UK_BOX.maxLng;

/* ---------- Ticketmaster (official Discovery API, free key) ---------- */
// Events in the next 7 days, UK only, with a lowest ticket price of £10 or less.
const ticketmaster: Adapter = {
  name: "ticketmaster",
  enabled: env => !!env.TICKETMASTER_KEY,
  async fetch(env) {
    const out: Candidate[] = [];
    const t = now();
    const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.\d+Z$/, "Z");
    // 5 pages x 200 = up to 1000 events per run (API paging cap); well inside the 5,000/day quota at 48 runs/day.
    for (let page = 0; page < 5; page++) {
      const u = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
      u.searchParams.set("apikey", env.TICKETMASTER_KEY!);
      u.searchParams.set("countryCode", "GB");
      u.searchParams.set("size", "200");
      u.searchParams.set("page", String(page));
      u.searchParams.set("sort", "date,asc");
      u.searchParams.set("startDateTime", iso(t));
      u.searchParams.set("endDateTime", iso(t + 7 * 86400));
      const r = await fetch(u);
      if (r.status === 429) throw new Error("Ticketmaster rate limit reached");
      if (!r.ok) throw new Error(`Ticketmaster HTTP ${r.status}`);
      const d = (await r.json()) as any;
      const events: any[] = d?._embedded?.events ?? [];
      for (const e of events) {
        const price = (e.priceRanges ?? []).find((p: any) => p.currency === "GBP");
        if (!price || typeof price.min !== "number" || price.min > 10) continue;
        const venue = e?._embedded?.venues?.[0];
        const lat = parseFloat(venue?.location?.latitude), lng = parseFloat(venue?.location?.longitude);
        const start = e?.dates?.start?.dateTime ? Math.floor(Date.parse(e.dates.start.dateTime) / 1000) : 0;
        if (!start) continue;
        out.push({
          extId: String(e.id),
          type: "events",
          category: "tickets",
          title: String(e.name),
          placeName: String(venue?.name ?? "Venue"),
          postcode: venue?.postalCode,
          lat: Number.isFinite(lat) ? lat : undefined,
          lng: Number.isFinite(lng) ? lng : undefined,
          endAt: start + 3 * 3600,
          valueLabel: price.min === 0 ? "Free" : `From £${price.min.toFixed(price.min % 1 ? 2 : 0)}`,
          sourceUrl: e.url,
        });
      }
      if (events.length < 200) break;
    }
    return out;
  },
};

/* ---------- Awin (publisher Offers API: vouchers and promotions from UK online shops) ---------- */
// Needs a free Awin publisher account. Only shops we have joined return codes and tracking links.
// Links go through Awin, so these offers are marked as affiliate links in the app.
const awin: Adapter = {
  name: "awin",
  enabled: env => !!env.AWIN_TOKEN && !!env.AWIN_PUBLISHER_ID,
  async fetch(env) {
    const out: Candidate[] = [];
    const t = now();
    for (let page = 1; page <= 5; page++) {
      const r = await fetch(`https://api.awin.com/publisher/${encodeURIComponent(env.AWIN_PUBLISHER_ID!)}/promotions`, {
        method: "POST",
        headers: { authorization: `Bearer ${env.AWIN_TOKEN}`, "content-type": "application/json" },
        body: JSON.stringify({ filters: { membership: "joined", regionCodes: ["GB"], status: "active", type: "all" }, pagination: { page, pageSize: 200 } }),
      });
      if (r.status === 401 || r.status === 403) throw new Error("Awin token not accepted");
      if (!r.ok) throw new Error(`Awin HTTP ${r.status}`);
      const d = (await r.json()) as any;
      const list: any[] = Array.isArray(d) ? d : d?.data ?? d?.promotions ?? d?.offers ?? [];
      for (const o of list) {
        const end = o.endDate ? Math.floor(Date.parse(o.endDate + (String(o.endDate).endsWith("Z") ? "" : "Z")) / 1000) + 86399 : t + 7 * 86400;
        const shop = String(o?.advertiser?.name ?? "").trim();
        const link = String(o.urlTracking || o.url || "");
        if (!o.promotionId || !shop || !String(o.title ?? "").trim() || !/^https:\/\//.test(link)) continue;
        const code: string | null = o?.voucher?.code ?? null;
        out.push({
          extId: String(o.promotionId),
          type: code ? "coupons" : "deals",
          category: "shopping",
          title: `${shop}: ${String(o.title).trim()}`,
          placeName: shop,
          online: true,
          endAt: end,
          valueLabel: code ? `Code ${code}` : "Online deal",
          sourceUrl: link,
        });
      }
      if (list.length < 200) break;
    }
    return out;
  },
};

export const ADAPTERS: Adapter[] = [ticketmaster, awin];

/* ---------- Pipeline: clean, de-duplicate, save ---------- */
async function save(env: Env, source: string, c: Candidate): Promise<"saved" | "skipped"> {
  const t = now();
  if (!c.title || !c.endAt || c.endAt <= t) return "skipped";
  let lat = c.lat, lng = c.lng, pc = (c.postcode ?? "").toUpperCase().trim();
  const online = !!c.online;
  if (online) { lat = 0; lng = 0; pc = "-"; }
  else {
    if (lat == null || lng == null || !inUk(lat, lng)) {
      if (!pc) return "skipped";
      try { const g = await geocode(env, pc); lat = g.lat; lng = g.lng; } catch { return "skipped"; }
    }
    if (!inUk(lat!, lng!)) return "skipped";
  }
  const title = c.title.slice(0, 140), place = c.placeName.slice(0, 100), value = c.valueLabel.slice(0, 30);
  const known = await env.DB.prepare("SELECT item_id FROM ext_map WHERE source=? AND ext_id=?").bind(source, c.extId).first<{ item_id: number }>();
  if (known) {
    await env.DB.prepare("UPDATE items SET title=?, place_name=?, end_at=?, value_label=?, saving_pence=?, source_url=?, checked_at=? WHERE id=?")
      .bind(title, place, c.endAt, value, c.savingPence ?? 0, c.sourceUrl ?? null, t, known.item_id).run();
    return "saved";
  }
  const res = await env.DB.prepare(
    `INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at,online)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0,?,?)`
  ).bind(c.type, c.category, title, place, pc || "-", lat, lng, c.startAt ?? t, c.endAt, value, c.savingPence ?? 0, source, c.sourceUrl ?? null, t, t, online ? 1 : 0).run();
  await env.DB.prepare("INSERT OR REPLACE INTO ext_map (source, ext_id, item_id) VALUES (?,?,?)")
    .bind(source, c.extId, res.meta.last_row_id).run();
  return "saved";
}

async function cleanup(env: Env) {
  const cutoff = now() - 7 * 86400;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM ext_map WHERE item_id IN (SELECT id FROM items WHERE end_at<? AND source!='manual')").bind(cutoff),
    env.DB.prepare("DELETE FROM reports WHERE item_id IN (SELECT id FROM items WHERE end_at<?)").bind(cutoff),
    env.DB.prepare("DELETE FROM items WHERE end_at<?").bind(cutoff),
    env.DB.prepare("DELETE FROM source_runs WHERE ran_at<?").bind(now() - 14 * 86400),
    env.DB.prepare("DELETE FROM submissions WHERE status!='pending' AND created_at<?").bind(now() - 30 * 86400),
  ]);
}

export async function runCollectors(env: Env, adapters: Adapter[] = ADAPTERS) {
  const results: Record<string, unknown>[] = [];
  for (const a of adapters) {
    if (!a.enabled(env)) { results.push({ source: a.name, status: "off (no key)" }); continue; }
    let fetched = 0, saved = 0, skipped = 0, error: string | null = null;
    try {
      const list = await a.fetch(env);
      fetched = list.length;
      for (const c of list) (await save(env, a.name, c)) === "saved" ? saved++ : skipped++;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e); // one broken source never stops the others
    }
    await env.DB.prepare("INSERT INTO source_runs (source,ran_at,fetched,saved,skipped,error) VALUES (?,?,?,?,?,?)")
      .bind(a.name, now(), fetched, saved, skipped, error).run();
    results.push({ source: a.name, fetched, saved, skipped, error });
  }
  await cleanup(env);
  return results;
}
