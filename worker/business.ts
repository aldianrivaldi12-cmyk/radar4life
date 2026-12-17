// Business Feed Panel v1: structured text-only posts, passwordless magic-link email, strict eligibility gate,
// manual moderation queue (Aldian + Claude, 1 working day SLA, no auto-publish), 3-reports/24h auto-hide, blocklist, cron expiry.
import { isCat6 } from "../src/categories";
import { fetchOgImage } from "./feed";
import { geocode, now, type Env } from "./index";
import { ipKey, readJson } from "./auth";

export const BUSINESS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS business_posters (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, business_name TEXT NOT NULL, token_hash TEXT, token_expires_at INTEGER, session_hash TEXT, session_expires_at INTEGER, verified_at INTEGER, status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, last_post_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS business_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, poster_id INTEGER, email TEXT NOT NULL, business_name TEXT NOT NULL, category TEXT NOT NULL, family_tag INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, price_type TEXT NOT NULL, price_pence INTEGER NOT NULL DEFAULT 0, original_price_pence INTEGER, value_label TEXT NOT NULL DEFAULT '', conditions TEXT NOT NULL, spend_required INTEGER NOT NULL DEFAULT 0, effective_type TEXT NOT NULL, start_at INTEGER NOT NULL, end_at INTEGER NOT NULL, is_online INTEGER NOT NULL DEFAULT 0, postcode TEXT NOT NULL DEFAULT '-', lat REAL NOT NULL DEFAULT 0, lng REAL NOT NULL DEFAULT 0, url TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', risk_score INTEGER NOT NULL DEFAULT 0, risk_flags TEXT NOT NULL DEFAULT '[]', reject_reason TEXT, human_verified_at INTEGER, reviewed_by TEXT, reviewed_at INTEGER, item_id INTEGER, ip_hash TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_bposts_status ON business_posts (status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_bposts_end ON business_posts (status, end_at)`,
  `CREATE INDEX IF NOT EXISTS idx_bposts_item ON business_posts (item_id)`,
  `CREATE TABLE IF NOT EXISTS business_post_reports (post_id INTEGER NOT NULL, device_id TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, PRIMARY KEY (post_id, device_id))`,
  `CREATE INDEX IF NOT EXISTS idx_breports_time ON business_post_reports (post_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS business_blocklist (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, value TEXT NOT NULL UNIQUE, reason TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`,
];

export const REJECT_REASONS = [
  { code: "not_genuinely_free_or_cheap", label: "Not genuinely free or cheap" },
  { code: "hidden_spend_condition", label: "Hidden spend or purchase condition" },
  { code: "banned_category", label: "Prohibited category (gambling, credit, crypto, MLM, adult, alcohol headline)" },
  { code: "invalid_or_affiliate_link", label: "Invalid, shortened, or affiliate link" },
  { code: "missing_or_vague_terms", label: "Missing or unclear terms/dates" },
  { code: "duplicate_of_existing", label: "Duplicate of an existing curated or official offer" },
  { code: "spam_or_unverified_business", label: "Spam or unverified business" },
] as const;

const REJECT_CODES = new Set<string>(REJECT_REASONS.map(r => r.code));
const DAY = 86400;
const MAX_DAYS = 30;

const SHORTENER_HOSTS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "ow.ly", "rb.gy", "is.gd", "cutt.ly", "shorturl.at",
  "linktr.ee", "goo.gl", "buff.ly", "rebrand.ly", "tiny.cc", "amzn.to", "rstyle.me",
]);
const AFFILIATE_HOST_RE = /(awin1\.com|shareasale\.com|cj\.com|rakuten|skimresources\.com|viglink\.com|partnerize|impact\.com|tradedoubler|webgains)/i;
const AFFILIATE_PARAM_RE = /^(utm_|aff|ref$|tag$|awc$|clickid|subid|irgwc|gclid|fbclid)/i;

// Prohibited categories: gambling, credit/payday loans, crypto/NFT, MLM, adult, alcohol as headline.
const BANNED_RULES: [RegExp, string][] = [
  [/\b(gambl(e|ing)|casino|betting|bookmaker|slots|roulette|poker|bingo bonus|free spins|sportsbook)\b/i, "Gambling or betting is not allowed"],
  [/\b(payday loan|short[- ]term loan|credit card|apr\b|buy now pay later|bnpl|klarna|clearpay|debt consolidation|cash advance)\b/i, "Credit or loan promotions are not allowed"],
  [/\b(crypto|bitcoin|ethereum|nft|web3|forex|binary options|trading signals|memecoin)\b/i, "Crypto or speculative trading is not allowed"],
  [/\b(mlm|multi[- ]level|pyramid scheme|network marketing|be your own boss|passive income team)\b/i, "MLM or recruitment schemes are not allowed"],
  [/\b(escort|adult entertainment|strip club|onlyfans|xxx|porn|erotic|webcam)\b/i, "Adult content is not allowed"],
];
const ALCOHOL_HEADLINE_RE = /\b(beer|lager|ale|ipa|cider|wine|prosecco|champagne|cocktail|gin|vodka|whisky|whiskey|rum|tequila|shots?|pint|bottomless brunch|happy hour drinks?|booze|spirits?)\b/i;
const SPEND_COND_RE = /\b(spend|minimum|min\.?\s*£|£\s*\d+|purchase|buy\s|when you buy|adult main|full[- ]price|with an? order|with any order|per adult|booking fee|delivery fee)\b/i;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function shaHex(s: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

function randomToken(): string {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  return [...a].map(x => x.toString(16).padStart(2, "0")).join("");
}

function validateUrl(raw: string): { ok: true; url: string; host: string } | { ok: false; error: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { ok: false, error: "Enter a valid https:// link." }; }
  if (u.protocol !== "https:") return { ok: false, error: "Link must start with https://." };
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!host.includes(".")) return { ok: false, error: "Enter a full website domain." };
  if (SHORTENER_HOSTS.has(host)) return { ok: false, error: "URL shorteners are not allowed. Use your own website link." };
  if (AFFILIATE_HOST_RE.test(host)) return { ok: false, error: "Affiliate or tracking links are not allowed." };
  for (const k of u.searchParams.keys()) {
    if (AFFILIATE_PARAM_RE.test(k)) return { ok: false, error: "Remove affiliate or tracking parameters from the link." };
  }
  return { ok: true, url: u.toString(), host };
}

function parseYmd(s: string, endOfDay = false): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const ms = Date.parse(s + "T00:00:00Z");
  if (!Number.isFinite(ms)) return null;
  return Math.floor(ms / 1000) + (endOfDay ? DAY - 1 : 0);
}

async function checkBlocklist(env: Env, email: string, host: string, text: string): Promise<string | null> {
  const rows = (await env.DB.prepare("SELECT kind, value, reason FROM business_blocklist").all<{ kind: string; value: string; reason: string }>()).results;
  const em = email.toLowerCase(), lo = text.toLowerCase();
  for (const r of rows) {
    const v = r.value.toLowerCase();
    if (r.kind === "email" && em === v) return r.reason || "This email is blocked from posting.";
    if (r.kind === "domain" && (host === v || host.endsWith("." + v) || em.endsWith("@" + v))) return r.reason || "This domain is blocked from posting.";
    if (r.kind === "keyword" && lo.includes(v)) return r.reason || "This post contains a blocked term.";
  }
  return null;
}

async function verifyTurnstile(env: Env, token: string, ip: string): Promise<boolean> {
  const secret = (env as unknown as Record<string, string | undefined>).TURNSTILE_SECRET;
  if (!secret) return true; // Optional: only enforced when Turnstile secret is configured in Cloudflare.
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const d = (await r.json()) as { success?: boolean };
    return !!d.success;
  } catch { return false; }
}

function formatPriceLabel(priceType: string, pricePence: number, origPence: number | null, spendRequired: boolean): string {
  const fmt = (p: number) => (p % 100 === 0 ? `£${p / 100}` : `£${(p / 100).toFixed(2)}`);
  if (priceType === "free") return spendRequired ? "Free with spend" : "Free · £0";
  if (priceType === "fixed") return fmt(pricePence);
  if (priceType === "from") return `From ${fmt(pricePence)}`;
  if (priceType === "discount" && origPence && origPence > pricePence) {
    const pct = Math.round(((origPence - pricePence) / origPence) * 100);
    return pct >= 5 ? `${fmt(pricePence)} (was ${fmt(origPence)}, -${pct}%)` : `${fmt(pricePence)} (was ${fmt(origPence)})`;
  }
  return fmt(pricePence);
}

/* ---------- Public: Magic-link request (passwordless) ---------- */
export async function requestMagicLink(req: Request, env: Env): Promise<Response> {
  const ip = await ipKey(req);
  const t = now();
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const email = String(b.email ?? "").trim().toLowerCase();
  const businessName = String(b.businessName ?? "").trim().slice(0, 80);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid business email." }, 400);
  if (businessName.length < 2) return json({ error: "Enter your business name." }, 400);
  const blocked = await checkBlocklist(env, email, email.split("@")[1] ?? "", businessName);
  if (blocked) return json({ error: blocked }, 403);
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM business_posts WHERE ip_hash=? AND created_at>?").bind(ip, t - DAY).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 5) return json({ error: "Too many requests today. Try again tomorrow." }, 429);

  const token = randomToken();
  const tokenHash = await shaHex(token);
  await env.DB.prepare(
    `INSERT INTO business_posters (email, business_name, token_hash, token_expires_at, created_at)
     VALUES (?,?,?,?,?)
     ON CONFLICT(email) DO UPDATE SET business_name=excluded.business_name, token_hash=excluded.token_hash, token_expires_at=excluded.token_expires_at`
  ).bind(email, businessName, tokenHash, t + 1800, t).run();

  return json({
    ok: true,
    message: "Email recorded for passwordless magic-link verification. You can submit your offer below — our team reviews every post within 1 working day.",
  });
}

/* ---------- Public: Verify magic-link token ---------- */
export async function verifyMagicLink(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const token = String(b.token ?? "").trim();
  if (token.length < 16) return json({ error: "Invalid or expired link." }, 400);
  const t = now();
  const hash = await shaHex(token);
  const row = await env.DB.prepare("SELECT id, email, business_name, status FROM business_posters WHERE token_hash=? AND token_expires_at>?").bind(hash, t).first<{ id: number; email: string; business_name: string; status: string }>();
  if (!row) return json({ error: "This magic link has expired. Request a new one." }, 400);
  if (row.status === "blocked") return json({ error: "This account is blocked." }, 403);
  const session = randomToken();
  const sessionHash = await shaHex(session);
  await env.DB.prepare("UPDATE business_posters SET verified_at=COALESCE(verified_at,?), token_hash=NULL, token_expires_at=NULL, session_hash=?, session_expires_at=? WHERE id=?")
    .bind(t, sessionHash, t + 7 * DAY, row.id).run();
  return json({ ok: true, email: row.email, businessName: row.business_name, session });
}

/* ---------- Public: Submit structured business offer (always pending moderation) ---------- */
export async function submitBusinessPost(req: Request, env: Env): Promise<Response> {
  const t = now();
  const ip = await ipKey(req);
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);

  const turnstileOk = await verifyTurnstile(env, String(b.turnstileToken ?? ""), req.headers.get("cf-connecting-ip") ?? "");
  if (!turnstileOk) return json({ error: "Bot check failed. Please try again." }, 400);

  const businessName = String(b.businessName ?? "").trim();
  const email = String(b.email ?? "").trim().toLowerCase();
  const category = String(b.category ?? "").trim().toLowerCase();
  const familyTag = !!b.familyTag;
  const title = String(b.title ?? "").trim();
  const priceType = String(b.priceType ?? "").trim().toLowerCase();
  const pricePounds = Number(b.pricePounds ?? 0);
  const originalPricePounds = b.originalPricePounds !== undefined && b.originalPricePounds !== "" && b.originalPricePounds !== null ? Number(b.originalPricePounds) : null;
  const conditions = String(b.conditions ?? "").trim();
  const spendChecked = !!b.spendRequired;
  const startDate = String(b.startDate ?? "").trim();
  const endDate = String(b.endDate ?? "").trim();
  const isOnline = !!b.isOnline;
  const postcode = String(b.postcode ?? "").trim().toUpperCase();
  const rawUrl = String(b.url ?? "").trim();

  if (businessName.length < 2 || businessName.length > 80) return json({ error: "Business name must be 2–80 characters." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid business email." }, 400);
  if (!isCat6(category)) return json({ error: "Choose one of the 6 official categories." }, 400);
  if (title.length < 5 || title.length > 100) return json({ error: "Offer title must be 5–100 characters." }, 400);
  if (!["free", "fixed", "discount", "from"].includes(priceType)) return json({ error: "Choose a valid price type (free, fixed, discount, or from)." }, 400);
  if (!Number.isFinite(pricePounds) || pricePounds < 0 || pricePounds > 5000) return json({ error: "Enter a valid price." }, 400);
  if (priceType === "free" && pricePounds > 0) return json({ error: "Free offers must be £0." }, 400);
  if (priceType !== "free" && pricePounds <= 0) return json({ error: "Enter a price above £0, or choose Free." }, 400);
  if (priceType === "discount") {
    if (originalPricePounds === null || !Number.isFinite(originalPricePounds) || originalPricePounds <= pricePounds) {
      return json({ error: "Original price is required for discounts and must be higher than the offer price." }, 400);
    }
  }
  if (conditions.length < 10 || conditions.length > 200) return json({ error: "Conditions must be 10–200 characters." }, 400);

  const startAt = parseYmd(startDate, false);
  const endAt = parseYmd(endDate, true);
  if (!startAt || !endAt) return json({ error: "Start date and end date are required (YYYY-MM-DD)." }, 400);
  if (endAt <= startAt) return json({ error: "End date must be on or after the start date." }, 400);
  if (endAt <= t) return json({ error: "End date must be in the future." }, 400);
  if (endAt - startAt > MAX_DAYS * DAY + 86399) return json({ error: "Offers can run for at most 30 days." }, 400);

  const urlCheck = validateUrl(rawUrl);
  if (!urlCheck.ok) return json({ error: urlCheck.error }, 400);

  // Prohibited category & alcohol-headline eligibility gate
  const combined = `${title} ${conditions} ${businessName}`;
  for (const [re, msg] of BANNED_RULES) {
    if (re.test(combined)) return json({ error: msg }, 400);
  }
  if (ALCOHOL_HEADLINE_RE.test(title)) {
    return json({ error: "Alcohol cannot be the headline of an offer." }, 400);
  }

  // Blocklist check
  const blocked = await checkBlocklist(env, email, urlCheck.host, combined);
  if (blocked) return json({ error: blocked }, 403);

  // Rate limits (anti-spam: max 3 per 24h per IP or email)
  const ipCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM business_posts WHERE ip_hash=? AND created_at>?").bind(ip, t - DAY).first<{ n: number }>();
  if ((ipCount?.n ?? 0) >= 3) return json({ error: "Limit reached: max 3 business posts per 24 hours." }, 429);
  const emailCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM business_posts WHERE email=? AND created_at>?").bind(email, t - DAY).first<{ n: number }>();
  if ((emailCount?.n ?? 0) >= 3) return json({ error: "Limit reached: max 3 posts per email per 24 hours." }, 429);

  // Geocode postcode if local
  let lat = 0, lng = 0, pc = "-";
  if (!isOnline) {
    if (!postcode) return json({ error: "Enter a UK postcode, or mark this offer as Online." }, 400);
    try {
      const g = await geocode(env, postcode);
      lat = g.lat; lng = g.lng; pc = postcode;
    } catch { return json({ error: "UK postcode not found." }, 400); }
  }

  // Strict Free eligibility gate: £0 with NO spend condition; otherwise reclassify as deal
  const spendDetected = spendChecked || SPEND_COND_RE.test(`${title} ${conditions}`);
  const effectiveType = priceType === "free" && !spendDetected ? "free" : "deals";
  const pricePence = Math.round(pricePounds * 100);
  const origPence = originalPricePounds !== null ? Math.round(originalPricePounds * 100) : null;
  const valueLabel = formatPriceLabel(priceType, pricePence, origPence, spendDetected);

  // Risk flags & dedupe check (never overwrite curated/official feed)
  const flags: string[] = [];
  let riskScore = 0;
  if (priceType === "free" && spendDetected) { flags.push("reclassified_free_with_spend"); riskScore += 20; }
  const dupCurated = await env.DB.prepare(
    "SELECT id, source FROM items WHERE hidden=0 AND end_at>? AND lower(place_name)=lower(?) AND lower(title)=lower(?) LIMIT 1"
  ).bind(t, businessName, title).first<{ id: number; source: string }>();
  if (dupCurated) {
    if (dupCurated.source !== "business") {
      return json({ error: "This offer is already listed from an official or curated source." }, 409);
    }
    flags.push("possible_duplicate"); riskScore += 35;
  }

  // Upsert poster record (text-only, passwordless)
  await env.DB.prepare(
    `INSERT INTO business_posters (email, business_name, created_at, last_post_at) VALUES (?,?,?,?)
     ON CONFLICT(email) DO UPDATE SET business_name=excluded.business_name, last_post_at=excluded.last_post_at`
  ).bind(email, businessName, t, t).run();
  const poster = await env.DB.prepare("SELECT id, verified_at, status FROM business_posters WHERE email=?").bind(email).first<{ id: number; verified_at: number | null; status: string }>();
  if (poster?.status === "blocked") return json({ error: "This business account is blocked." }, 403);
  if (!poster?.verified_at) { flags.push("email_unverified"); riskScore += 15; }

  const res = await env.DB.prepare(
    `INSERT INTO business_posts (poster_id,email,business_name,category,family_tag,title,price_type,price_pence,original_price_pence,value_label,conditions,spend_required,effective_type,start_at,end_at,is_online,postcode,lat,lng,url,status,risk_score,risk_flags,ip_hash,created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?,?,?,?)`
  ).bind(
    poster?.id ?? null, email, businessName, category, familyTag ? 1 : 0, title,
    priceType, pricePence, origPence, valueLabel, conditions, spendDetected ? 1 : 0, effectiveType,
    startAt, endAt, isOnline ? 1 : 0, pc, lat, lng, urlCheck.url,
    riskScore, JSON.stringify(flags), ip, t
  ).run();

  return json({
    ok: true,
    id: res.meta.last_row_id,
    status: "pending",
    effectiveType,
    valueLabel,
    sla: "Reviewed by Aldian + Claude within 1 working day. No auto-publish.",
  }, 201);
}

/* ---------- Public: Report a live business post (3 distinct reports in 24h => auto-hide) ---------- */
export async function reportBusinessPost(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const itemId = Number(b.itemId ?? 0);
  const postId = Number(b.postId ?? 0);
  const deviceId = String(b.deviceId ?? "").trim().slice(0, 80);
  const reason = String(b.reason ?? "").trim().slice(0, 120);
  if ((!itemId && !postId) || deviceId.length < 4) return json({ error: "Invalid report." }, 400);

  const post = postId
    ? await env.DB.prepare("SELECT id, item_id FROM business_posts WHERE id=?").bind(postId).first<{ id: number; item_id: number | null }>()
    : await env.DB.prepare("SELECT id, item_id FROM business_posts WHERE item_id=?").bind(itemId).first<{ id: number; item_id: number | null }>();
  if (!post) return json({ ok: true, hidden: false }); // Not a business_post item

  const t = now();
  await env.DB.prepare("INSERT OR IGNORE INTO business_post_reports (post_id, device_id, reason, created_at) VALUES (?,?,?,?)")
    .bind(post.id, deviceId, reason, t).run();
  const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM business_post_reports WHERE post_id=? AND created_at>?")
    .bind(post.id, t - DAY).first<{ n: number }>();
  const hidden = (c?.n ?? 0) >= 3;
  if (hidden) {
    await env.DB.prepare("UPDATE business_posts SET status='hidden' WHERE id=?").bind(post.id).run();
    if (post.item_id) await env.DB.prepare("UPDATE items SET hidden=1 WHERE id=? AND source='business'").bind(post.item_id).run();
  }
  return json({ ok: true, reports24h: c?.n ?? 0, hidden });
}

/* ---------- Admin: Moderation queue ---------- */
export async function listModerationQueue(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const status = url.searchParams.get("status") ?? "pending";
  const allowed = ["pending", "approved", "rejected", "hidden", "expired", "all"];
  const st = allowed.includes(status) ? status : "pending";
  const sql = st === "all"
    ? "SELECT * FROM business_posts ORDER BY created_at DESC LIMIT 100"
    : "SELECT * FROM business_posts WHERE status=? ORDER BY created_at ASC LIMIT 100";
  const rows = st === "all"
    ? (await env.DB.prepare(sql).all()).results
    : (await env.DB.prepare(sql).bind(st).all()).results;
  const counts = (await env.DB.prepare("SELECT status, COUNT(*) AS n FROM business_posts GROUP BY status").all<{ status: string; n: number }>()).results;
  const blocklist = (await env.DB.prepare("SELECT id, kind, value, reason, created_at FROM business_blocklist ORDER BY created_at DESC LIMIT 50").all()).results;
  return json({ posts: rows, counts: Object.fromEntries(counts.map(x => [x.status, x.n])), rejectReasons: REJECT_REASONS, blocklist });
}

export async function reviewBusinessPost(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  const id = Number(b.id ?? 0);
  const action = String(b.action ?? "");
  const rejectReason = String(b.rejectReason ?? "");
  const humanVerified = !!b.humanVerified;
  const reviewer = String(b.reviewer ?? "Aldian").slice(0, 40);
  if (!id || !["approve", "reject", "hide"].includes(action)) return json({ error: "Invalid review action." }, 400);

  const post = await env.DB.prepare("SELECT * FROM business_posts WHERE id=?").bind(id).first<Record<string, any>>();
  if (!post) return json({ error: "Post not found." }, 404);
  const t = now();

  if (action === "reject") {
    if (!REJECT_CODES.has(rejectReason)) return json({ error: "Choose a valid rejection reason." }, 400);
    await env.DB.prepare("UPDATE business_posts SET status='rejected', reject_reason=?, reviewed_by=?, reviewed_at=? WHERE id=?")
      .bind(rejectReason, reviewer, t, id).run();
    if (post.item_id) await env.DB.prepare("UPDATE items SET hidden=1 WHERE id=? AND source='business'").bind(post.item_id).run();
    return json({ ok: true, status: "rejected" });
  }

  if (action === "hide") {
    await env.DB.prepare("UPDATE business_posts SET status='hidden', reviewed_by=?, reviewed_at=? WHERE id=?").bind(reviewer, t, id).run();
    if (post.item_id) await env.DB.prepare("UPDATE items SET hidden=1 WHERE id=? AND source='business'").bind(post.item_id).run();
    return json({ ok: true, status: "hidden" });
  }

  // Approve: never overwrite curated/official feed rows; insert a fresh `source='business'` row into `items`.
  const dupOfficial = await env.DB.prepare(
    "SELECT id FROM items WHERE hidden=0 AND end_at>? AND source!='business' AND lower(place_name)=lower(?) AND lower(title)=lower(?) LIMIT 1"
  ).bind(t, post.business_name, post.title).first<{ id: number }>();
  if (dupOfficial) return json({ error: "Cannot approve: duplicates an existing curated or official offer." }, 409);

  const savingPence = post.original_price_pence && post.original_price_pence > post.price_pence ? post.original_price_pence - post.price_pence : 0;
  // Checked date is only set to `now` if a human explicitly verified; otherwise `checked_at` = 0 (card displays Posted date + Ends date only).
  const checkedAt = humanVerified ? t : 0;
  let itemId: number = post.item_id;
  if (itemId) {
    await env.DB.prepare(
      "UPDATE items SET type=?, category=?, title=?, place_name=?, postcode=?, lat=?, lng=?, start_at=?, end_at=?, official_end_at=?, value_label=?, saving_pence=?, source_url=?, website=?, checked_at=?, hidden=0, online=? WHERE id=? AND source='business'"
    ).bind(
      post.effective_type, post.category, post.title, post.business_name, post.postcode, post.lat, post.lng,
      post.start_at, post.end_at, post.end_at, post.value_label, savingPence, post.url, post.url,
      checkedAt, post.is_online ? 1 : 0, itemId
    ).run();
  } else {
    const ins = await env.DB.prepare(
      `INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,official_end_at,recheck_at,value_label,saving_pence,source,source_url,website,checked_at,sponsored,hidden,created_at,online)
       VALUES (?,?,?,?,?,?,?,?,?,?,NULL,?,?,'business',?,?,?,0,0,?,?)`
    ).bind(
      post.effective_type, post.category, post.title, post.business_name, post.postcode, post.lat, post.lng,
      post.start_at, post.end_at, post.end_at, post.value_label, savingPence, post.url, post.url,
      checkedAt, post.created_at, post.is_online ? 1 : 0
    ).run();
    itemId = Number(ins.meta.last_row_id);
  }
  // Fetch business website og:image once at approval time (never scraping website body text; fallback to text-only card).
  const coverImageUrl = post.cover_image_url || (post.url ? await fetchOgImage(String(post.url)) : null);
  await env.DB.prepare("UPDATE business_posts SET status='approved', reject_reason=NULL, human_verified_at=?, reviewed_by=?, reviewed_at=?, item_id=?, cover_image_url=? WHERE id=?")
    .bind(humanVerified ? t : null, reviewer, t, itemId, coverImageUrl, id).run();
  return json({ ok: true, status: "approved", itemId, coverImageUrl });
}

export async function manageBlocklist(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return json({ error: "Invalid JSON." }, 400);
  if (b.deleteId) {
    await env.DB.prepare("DELETE FROM business_blocklist WHERE id=?").bind(Number(b.deleteId)).run();
    return json({ ok: true });
  }
  const kind = String(b.kind ?? "");
  const value = String(b.value ?? "").trim().toLowerCase();
  const reason = String(b.reason ?? "").trim().slice(0, 120);
  if (!["email", "domain", "keyword"].includes(kind) || value.length < 2) return json({ error: "Invalid blocklist entry." }, 400);
  await env.DB.prepare("INSERT OR REPLACE INTO business_blocklist (kind, value, reason, created_at) VALUES (?,?,?,?)")
    .bind(kind, value, reason, now()).run();
  return json({ ok: true });
}

/* ---------- Cron: auto-expire business posts after end_at (max 30 days) ---------- */
export async function expireBusinessPosts(env: Env): Promise<void> {
  const t = now();
  await env.DB.prepare("UPDATE business_posts SET status='expired' WHERE status='approved' AND end_at<=?").bind(t).run();
  await env.DB.prepare("UPDATE items SET hidden=1 WHERE source='business' AND end_at<=? AND hidden=0").bind(t).run();
}
