import { geocode, now, type Env } from "./index";
import { fetchOpenActive } from "./openactive";
import { feedGuess } from "../src/today.ts";
import { fetchOsm } from "./osm";
import { hideTwins } from "./twins";
import { onlineOffers, localOffers, RETIRED } from "./online";
import { resolveOgImageCached } from "./og";

export type Candidate = {
  extId: string;
  type: "free" | "coupons" | "deals" | "clearance" | "events";
  category: "food" | "supermarket" | "shopping" | "fashion" | "beauty" | "home" | "tech" | "travel" | "entertainment" | "tickets" | "family" | "fuel" | "services" | "bills" | "freebies" | "community";
  title: string;
  placeName: string;
  postcode?: string;
  lat?: number;
  lng?: number;
  startAt?: number;
  endAt: number;
  officialEndAt?: number | null; // only set when the source states a real end date/time
  recheckAt?: number | null;     // internal re-verification schedule, never shown as "Ends"
  valueLabel: string;
  savingPence?: number;
  sourceUrl?: string;
  website?: string;   // the place's own website
  imageUrl?: string;  // only from sources that allow reuse (Wikimedia Commons, ticketing and affiliate feeds)
  imagePage?: string; // page that names the author and licence of the image
  hours?: string; // opening hours as written in OpenStreetMap (opening_hours syntax)
  checkedAt?: number; // when a person last verified it, if the source says so (curated offers); default is now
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
          officialEndAt: start + 3 * 3600,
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
        const hasEnd = !!o.endDate;
        const end = hasEnd ? Math.floor(Date.parse(o.endDate + (String(o.endDate).endsWith("Z") ? "" : "Z")) / 1000) + 86399 : t + 90 * 86400;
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
          officialEndAt: hasEnd ? end : null,
          recheckAt: hasEnd ? null : t + 7 * 86400,
          valueLabel: code ? `Code ${code}` : "Online deal",
          sourceUrl: link,
        });
      }
      if (list.length < 200) break;
    }
    return out;
  },
};

/* ---------- tickts.co.uk (public syndication feed, no key) ---------- */
// Their developer page invites listing sites to pull GET /api/v1/feed/events, but states no reuse terms.
// Off until TICKTS_ON=1 is set, after confirming terms with tickts. Never re-pulls everything: uses `since`.
// Field names follow their published example; anything missing is skipped, never guessed.
const tickts: Adapter = {
  name: "tickts",
  enabled: env => env.TICKTS_ON === "1",
  async fetch(env) {
    void env;
    const out: Candidate[] = [];
    const t = now();
    const day = (s: number) => new Date(s * 1000).toISOString().slice(0, 10);
    let url: string | null = `https://tickts.co.uk/api/v1/feed/events?country=GB&per_page=200&from=${day(t)}&to=${day(t + 14 * 86400)}`;
    for (let page = 0; url && page < 10; page++) {
      const r: Response = await fetch(url, { headers: { accept: "application/json", "user-agent": "Radar4Life/1.0 (hello@radar4life.com)" } });
      if (r.status === 429) throw new Error("tickts rate limit reached");
      if (!r.ok) throw new Error(`tickts HTTP ${r.status}`);
      const d = (await r.json()) as any;
      for (const e of d?.data ?? []) {
        if (e.status && e.status !== "on_sale" && e.status !== "scheduled" && e.status !== "published") continue;
        const price = e?.tickets?.cheapest;
        const cur = e?.tickets?.currency ?? "GBP";
        if (typeof price !== "number" || cur !== "GBP" || price > 10) continue;
        const start = e.start_at ? Math.floor(Date.parse(e.start_at) / 1000) : 0;
        const v = e.venue ?? {};
        const lat = parseFloat(v.lat), lng = parseFloat(v.lng);
        if (!start || !e.id || !e.title || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        out.push({
          extId: String(e.id),
          type: "events",
          category: "tickets",
          title: String(e.title),
          placeName: String(v.name ?? "Venue"),
          postcode: v.postcode,
          lat, lng,
          endAt: start + 3 * 3600,
          officialEndAt: start + 3 * 3600,
          valueLabel: price === 0 ? "Free" : `From £${price.toFixed(price % 1 ? 2 : 0)}`,
          sourceUrl: e.date_url ?? e.url,
        });
      }
      url = d?.meta?.next ?? null;
    }
    return out;
  },
};

/* ---------- OpenActive (free community sessions, open data under CC BY 4.0, no key) ---------- */
// Credit "Open Sessions" (London Sport) is shown in the footer. See worker/openactive.ts.
const openactive: Adapter = {
  name: "openactive",
  enabled: () => true,
  fetch: env => fetchOpenActive(env, now()),
};

/* ---------- OpenStreetMap (free places: community fridges, free museums, free book swaps; ODbL, no key) ---------- */
const osm: Adapter = {
  name: "osm",
  enabled: () => true,
  fetch: env => fetchOsm(env),
};

// Each Worker invocation may make a limited number of subrequests (every D1 query counts), so the heavy
// OpenStreetMap adapter runs in its own cron invocation (15 and 45 minutes past), apart from the others.
// Hand-checked online offers (worker/online.ts): link-only, expire 14 days after their last check.
const curated: Adapter = { name: "curated", enabled: () => true, fetch: async () => [...onlineOffers(now()), ...localOffers(now())] };

export const ADAPTERS: Adapter[] = [ticketmaster, awin, tickts, openactive];
// curated runs here, in its own invocation, so it never competes with the OpenActive sync for the per-invocation D1 query limit.
export const OSM_ADAPTERS: Adapter[] = [osm, curated];

/* ---------- Pipeline: clean, de-duplicate, save (with instant cached og:image lookup) ---------- */
export async function save(env: Env, source: string, c: Candidate, ogBudget: { rem: number }): Promise<"saved" | "skipped"> {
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
  const officialEndAt = c.officialEndAt !== undefined ? c.officialEndAt : (source === "openactive" ? c.endAt : null);
  const recheckAt = c.recheckAt ?? null;
  let checkedAt = c.checkedAt;
  type KnownRow = { item_id: number; type: string; title: string; place_name: string; end_at: number; official_end_at: number | null; recheck_at: number | null; value_label: string; saving_pence: number; source_url: string | null; checked_at: number; postcode: string };
  let known = await env.DB.prepare(
    "SELECT m.item_id, i.type, i.title, i.place_name, i.end_at, i.official_end_at, i.recheck_at, i.value_label, i.saving_pence, i.source_url, i.checked_at, i.postcode FROM ext_map m JOIN items i ON i.id=m.item_id WHERE m.source=? AND m.ext_id=?"
  ).bind(source, c.extId).first<KnownRow>();
  if (!known && source === "curated") {
    // The id of a curated offer contains the venue name, so a slightly different name ("Brighton Dome Brighton" vs "Brighton Dome") used to create a second row for the same offer.
    // Reuse the row with the same title, in the same spot (about 1 km) or online, whose venue name is the same once spaces and punctuation are ignored, or one contains the other.
    // Different venues that share a title ("10% off for students" at H&M and at Nike) are different offers and are never merged.
    const squash = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
    const mine = squash(place);
    const cands = (await env.DB.prepare(
      `SELECT i.id AS item_id, i.type, i.title, i.place_name, i.end_at, i.official_end_at, i.recheck_at, i.value_label, i.saving_pence, i.source_url, i.checked_at, i.postcode
       FROM items i WHERE i.source=? AND i.hidden=0 AND lower(i.title)=lower(?) AND i.online=?
         AND (? = 1 OR (ABS(i.lat-?)<0.01 AND ABS(i.lng-?)<0.015))
       ORDER BY i.id LIMIT 30`
    ).bind(source, title, online ? 1 : 0, online ? 1 : 0, lat ?? 0, lng ?? 0).all<KnownRow>()).results ?? [];
    const twin = cands.find(r => {
      const theirs = squash(r.place_name);
      return mine.length >= 4 && theirs.length >= 4 && (mine === theirs || mine.includes(theirs) || theirs.includes(mine));
    });
    if (twin) {
      await env.DB.prepare("INSERT OR REPLACE INTO ext_map (source, ext_id, item_id) VALUES (?,?,?)").bind(source, c.extId, twin.item_id).run();
      known = twin;
    }
  }
  // The checker may have seen this offer on the shop's page after we wrote it down: the later date is the true one, as long as the offer itself is the same.
  if (known && source === "curated" && checkedAt && known.checked_at > checkedAt && known.value_label === value && known.title === title && known.source_url === (c.sourceUrl ?? null)) checkedAt = known.checked_at;
  if (known) {
    // Nothing changed and it was checked recently: write nothing (saves D1 writes, which are capped per day on the free plan).
    // The "Checked … ago" stamp is refreshed every 3 hours at most.
    const same = known.type === c.type && known.title === title && known.place_name === place && known.end_at === c.endAt
      && (known.official_end_at ?? null) === officialEndAt && (known.recheck_at ?? null) === recheckAt
      && known.value_label === value
      && known.saving_pence === (c.savingPence ?? 0) && known.source_url === (c.sourceUrl ?? null) && (online || !pc || known.postcode === pc)
      && (c.checkedAt || !c.website) && !c.imageUrl && !c.imagePage && !c.hours; // sources that carry extra fields always update
    if (same && (checkedAt ? known.checked_at === checkedAt : t - known.checked_at < 3 * 3600)) return "saved";
    await env.DB.prepare("UPDATE items SET type=?, postcode=COALESCE(NULLIF(?,''),postcode), title=?, place_name=?, end_at=?, official_end_at=?, recheck_at=?, value_label=?, saving_pence=?, source_url=?, website=COALESCE(?,website), image_url=?, image_page=?, hours=COALESCE(?,hours), checked_at=? WHERE id=?")
      .bind(c.type, online ? "" : pc, title, place, c.endAt, officialEndAt, recheckAt, value, c.savingPence ?? 0, c.sourceUrl ?? null, c.website ?? null, c.imageUrl ?? null, c.imagePage ?? null, c.hours ?? null, checkedAt ?? t, known.item_id).run();
    return "saved";
  }
  let ogImg: string | null = null;
  let ogAt: number | null = null;
  if (!c.imageUrl && (c.sourceUrl || c.website)) {
    const r = await resolveOgImageCached(env, c.sourceUrl, c.website, source !== "osm" && ogBudget.rem > 0);
    if (r.checked) {
      ogImg = r.imageUrl;
      ogAt = t;
      if (!r.fromCache) {
        ogBudget.rem--;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }
  const res = await env.DB.prepare(
    `INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,official_end_at,recheck_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at,online,website,image_url,image_page,hours,og_image_url,og_checked_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0,?,?,?,?,?,?,?,?)`
  ).bind(c.type, c.category, title, place, pc || "-", lat, lng, c.startAt ?? t, c.endAt, officialEndAt, recheckAt, value, c.savingPence ?? 0, source, c.sourceUrl ?? null, c.checkedAt ?? t, t, online ? 1 : 0, c.website ?? null, c.imageUrl ?? null, c.imagePage ?? null, c.hours ?? null, ogImg, ogAt).run();
  await env.DB.prepare("INSERT OR REPLACE INTO ext_map (source, ext_id, item_id) VALUES (?,?,?)")
    .bind(source, c.extId, res.meta.last_row_id).run();
  return "saved";
}

// OpenActive brings well over a thousand sessions at a time. Saving them one by one would pass D1's limit of 1000 queries per run, so they are compared and written in groups.
const NEW_PER_RUN = 220; // two statements each; the rest is picked up by the next run, 30 minutes later
/** Sessions stored before we knew better: a timetable's guess for Christmas Day, Boxing Day or New Year's Day is set aside (hidden = 5) and never comes back. */
export async function hideGuesses(env: Env): Promise<number> {
  const { results } = await env.DB.prepare("SELECT id, title, source, source_url sourceUrl, start_at startAt FROM items WHERE hidden=0 AND source='openactive' AND end_at>? AND strftime('%m-%d',start_at,'unixepoch') IN ('12-25','12-26','01-01')").bind(now()).all<{ id: number; title: string; source: string; sourceUrl: string | null; startAt: number }>();
  const ids = (results ?? []).filter(feedGuess).map(r => r.id);
  for (let i = 0; i < ids.length; i += 90) { const part = ids.slice(i, i + 90); await env.DB.prepare(`UPDATE items SET hidden=5 WHERE id IN (${part.map(() => "?").join(",")})`).bind(...part).run(); }
  return ids.length;
}
export async function saveSessions(env: Env, list: Candidate[]): Promise<{ saved: number; skipped: number }> {
  const t = now(), ready = list.filter(c => c.title && c.endAt > t && c.lat != null && c.lng != null && inUk(c.lat, c.lng));
  const have = new Map<string, any>();
  for (let i = 0; i < ready.length; i += 90) {
    const part = ready.slice(i, i + 90);
    const { results } = await env.DB.prepare(`SELECT m.ext_id, m.item_id, i.title, i.place_name, i.end_at, i.value_label, i.source_url, i.checked_at FROM ext_map m JOIN items i ON i.id=m.item_id WHERE m.source='openactive' AND m.ext_id IN (${part.map(() => "?").join(",")})`).bind(...part.map(c => c.extId)).all<any>();
    for (const r of results ?? []) have.set(r.ext_id, r);
  }
  const fresh: number[] = [], stmts: D1PreparedStatement[] = [], edits: D1PreparedStatement[] = [];
  let saved = 0, skipped = list.length - ready.length, added = 0, changed = 0;
  for (const c of ready) {
    const title = c.title.slice(0, 140), place = c.placeName.slice(0, 100), value = c.valueLabel.slice(0, 30), url = c.sourceUrl ?? null, k = have.get(c.extId);
    if (k) {
      if (k.title === title && k.place_name === place && k.end_at === c.endAt && k.value_label === value && (k.source_url ?? null) === url) { if (t - k.checked_at >= 3 * 3600) fresh.push(k.item_id); }
      else if (changed++ < 150) edits.push(env.DB.prepare("UPDATE items SET type=?, title=?, place_name=?, end_at=?, official_end_at=?, value_label=?, source_url=?, checked_at=? WHERE id=?").bind(c.type, title, place, c.endAt, c.endAt, value, url, t, k.item_id));
      saved++;
    } else if (added < NEW_PER_RUN) {
      added++; saved++;
      stmts.push(
        env.DB.prepare(`INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,official_end_at,recheck_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at,online,og_checked_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,NULL,?,0,'openactive',?,?,0,0,?,0,?)`).bind(c.type, c.category, title, place, (c.postcode ?? "").toUpperCase().trim() || "-", c.lat, c.lng, c.startAt ?? t, c.endAt, c.endAt, value, url, t, t, value === "Free" ? null : t), // paid timetable pages have no useful picture, so none is looked for
        env.DB.prepare("INSERT OR REPLACE INTO ext_map (source, ext_id, item_id) VALUES ('openactive', ?, last_insert_rowid())").bind(c.extId),
      );
    } else skipped++;
  }
  for (const g of [stmts, edits]) for (let i = 0; i < g.length; i += 100) await env.DB.batch(g.slice(i, i + 100)); // an even number per item keeps each pair inside one batch
  for (let i = 0; i < fresh.length; i += 90) { const part = fresh.slice(i, i + 90); await env.DB.prepare(`UPDATE items SET checked_at=? WHERE id IN (${part.map(() => "?").join(",")})`).bind(t, ...part).run(); }
  return { saved, skipped };
}

async function cleanup(env: Env) {
  const cutoff = now() - 7 * 86400;
  for (const id of RETIRED) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM items WHERE id IN (SELECT item_id FROM ext_map WHERE ext_id=?)").bind(id.slice(0, 190)),
      env.DB.prepare("DELETE FROM ext_map WHERE ext_id=?").bind(id.slice(0, 190)),
    ]);
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM ext_map WHERE item_id IN (SELECT id FROM items WHERE end_at<? AND source!='manual')").bind(cutoff),
    env.DB.prepare("DELETE FROM reports WHERE item_id IN (SELECT id FROM items WHERE end_at<?)").bind(cutoff),
    env.DB.prepare("DELETE FROM confirms WHERE item_id IN (SELECT id FROM items WHERE end_at<?)").bind(cutoff),
    env.DB.prepare("DELETE FROM misses WHERE day<?").bind(new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10)),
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
      const ogBudget = { rem: 20 };
      let one = list;
      if (a.name === "openactive") {
        await hideGuesses(env);
        const many = await saveSessions(env, list.filter(c => c.lat != null && c.lng != null));
        saved = many.saved; skipped = many.skipped;
        one = list.filter(c => c.lat == null || c.lng == null).slice(0, 40); // only a postcode is known: looked up one at a time
      }
      for (const c of one) (await save(env, a.name, c, ogBudget)) === "saved" ? saved++ : skipped++;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e); // one broken source never stops the others
    }
    await env.DB.prepare("INSERT INTO source_runs (source,ran_at,fetched,saved,skipped,error) VALUES (?,?,?,?,?,?)")
      .bind(a.name, now(), fetched, saved, skipped, error).run();
    results.push({ source: a.name, fetched, saved, skipped, error });
  }
  await cleanup(env);
  if (adapters === OSM_ADAPTERS) results.push({ source: "twins", ...(await hideTwins(env).catch(() => ({ aside: 0, back: 0 }))) });
  return results;
}
