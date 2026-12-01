import type { Env } from "./index";

// Accounts: Google sign-in (ID token checked here), HttpOnly session cookie, synced Saved, worked/didn't-work votes, points.
// Nothing here needs a Google client secret. Only the public Client ID (env GOOGLE_CLIENT_ID) switches the feature on.

export class Safe extends Error { status: number; constructor(msg: string, status = 400) { super(msg); this.status = status; } }

export const AUTH_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, google_sub TEXT NOT NULL UNIQUE, email TEXT NOT NULL, name TEXT NOT NULL, picture TEXT, role TEXT NOT NULL DEFAULT 'user', points INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions (expires_at)`,
  `CREATE TABLE IF NOT EXISTS votes (user_id INTEGER NOT NULL, item_id INTEGER NOT NULL, result TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user_id, item_id))`,
  `CREATE INDEX IF NOT EXISTS idx_votes_item ON votes (item_id)`,
  `CREATE TABLE IF NOT EXISTS saved (user_id INTEGER NOT NULL, item_id INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user_id, item_id))`,
  `CREATE TABLE IF NOT EXISTS rate_limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)`,
];
export const AUTH_MIGRATIONS = ["ALTER TABLE submissions ADD COLUMN user_id INTEGER"];

const COOKIE = "__Host-r4l_s";
const SESSION_DAYS = 30;
const MAX_SAVED = 500;
const now = () => Math.floor(Date.now() / 1000);
const out = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

// ---------- helpers ----------
export async function sha256Hex(text: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
export function timingSafeEqual(a: string, b: string) {
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b);
  let d = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) d |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return d === 0;
}
const b64uBytes = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/"), bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};
const b64uJson = (s: string) => JSON.parse(new TextDecoder().decode(b64uBytes(s)));

export async function readJson<T = Record<string, any>>(req: Request, max = 20000): Promise<T> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > max) throw new Safe("Request too large", 413);
  const text = await req.text();
  if (text.length > max) throw new Safe("Request too large", 413);
  try { const v = JSON.parse(text); if (v && typeof v === "object") return v as T; } catch { /* fall through */ }
  throw new Safe("Bad request", 400);
}

// Returns true when the caller has used up its allowance for this window.
export async function limited(env: Env, key: string, max: number, windowSec: number) {
  const t = now();
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (k,n,reset_at) VALUES (?,1,?)
     ON CONFLICT(k) DO UPDATE SET n = CASE WHEN reset_at<=? THEN 1 ELSE n+1 END, reset_at = CASE WHEN reset_at<=? THEN ? ELSE reset_at END
     RETURNING n`
  ).bind(key, t + windowSec, t, t, t + windowSec).first<{ n: number }>();
  return (row?.n ?? 1) > max;
}
export async function ipKey(req: Request) { return (await sha256Hex(`${req.headers.get("cf-connecting-ip") ?? "?"}|r4l`)).slice(0, 24); }

export async function cleanup(env: Env) {
  const t = now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at<?").bind(t),
    env.DB.prepare("DELETE FROM rate_limits WHERE reset_at<?").bind(t),
  ]);
}

// Cross-site request protection: browsers always send Origin on POST. Admin calls carry a Bearer token instead.
export function sameOrigin(req: Request, url: URL) {
  const o = req.headers.get("origin");
  if (o) return o === url.origin;
  return !!req.headers.get("authorization");
}

// ---------- Google ID token ----------
type Jwk = JsonWebKey & { kid?: string };
let jwksCache: { at: number; ttl: number; keys: Jwk[] } | null = null;
export type JwksFetcher = () => Promise<{ keys: Jwk[]; ttl: number }>;
const fetchGoogleJwks: JwksFetcher = async () => {
  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!r.ok) throw new Safe("Sign-in is unavailable right now", 503);
  const m = /max-age=(\d+)/.exec(r.headers.get("cache-control") ?? "");
  return { keys: ((await r.json()) as { keys: Jwk[] }).keys, ttl: m ? Number(m[1]) : 3600 };
};

export type GoogleProfile = { sub: string; email: string; name: string; picture: string | null };
export async function verifyGoogleIdToken(token: string, clientId: string, at = now(), getJwks: JwksFetcher = fetchGoogleJwks): Promise<GoogleProfile> {
  const bad = () => new Safe("Sign-in failed. Please try again.", 401);
  const parts = token.split(".");
  if (parts.length !== 3 || token.length > 4000) throw bad();
  let header: any, payload: any;
  try { header = b64uJson(parts[0]); payload = b64uJson(parts[1]); } catch { throw bad(); }
  if (header.alg !== "RS256" || !header.kid) throw bad();
  if (!jwksCache || at - jwksCache.at > jwksCache.ttl || !jwksCache.keys.some(k => k.kid === header.kid)) {
    const j = await getJwks(); jwksCache = { at, ttl: Math.min(Math.max(j.ttl, 60), 86400), keys: j.keys };
  }
  const jwk = jwksCache.keys.find(k => k.kid === header.kid);
  if (!jwk) throw bad();
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64uBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw bad();
  if (payload.aud !== clientId) throw bad();
  if (payload.iss !== "accounts.google.com" && payload.iss !== "https://accounts.google.com") throw bad();
  if (typeof payload.exp !== "number" || payload.exp <= at) throw bad();
  if (typeof payload.iat === "number" && payload.iat > at + 300) throw bad();
  if (!payload.sub || typeof payload.sub !== "string" || payload.email_verified !== true || typeof payload.email !== "string") throw bad();
  const name = String(payload.name || payload.email.split("@")[0]).slice(0, 80);
  const pic = typeof payload.picture === "string" && /^https:\/\/[^\s]{5,300}$/.test(payload.picture) ? payload.picture : null;
  return { sub: payload.sub, email: payload.email.slice(0, 200), name, picture: pic };
}
export const resetJwksCache = () => { jwksCache = null; };

// ---------- sessions ----------
const cookieValue = (req: Request) => /(?:^|;\s*)__Host-r4l_s=([A-Za-z0-9_-]{20,80})/.exec(req.headers.get("cookie") ?? "")?.[1];
export type User = { id: number; name: string; email: string; picture: string | null; points: number; role: string; createdAt: number };

export async function currentUser(req: Request, env: Env): Promise<User | null> {
  const tok = cookieValue(req);
  if (!tok) return null;
  const r = await env.DB.prepare(
    `SELECT u.id,u.name,u.email,u.picture,u.points,u.role,u.created_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`
  ).bind(await sha256Hex(tok), now()).first<any>();
  return r ? { id: r.id, name: r.name, email: r.email, picture: r.picture, points: r.points, role: r.role, createdAt: r.created_at } : null;
}
async function startSession(env: Env, userId: number) {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const tok = btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const t = now();
  await env.DB.prepare("INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)").bind(await sha256Hex(tok), userId, t, t + SESSION_DAYS * 86400).run();
  return `${COOKIE}=${tok}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
const clearCookie = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

// ---------- points and trust ----------
export const LEVELS: [number, string][] = [[200, "Radar Pro"], [50, "Ranger"], [10, "Scout"], [0, "Newcomer"]];
export const levelFor = (points: number) => LEVELS.find(([min]) => points >= min)![1];
export async function addPoints(env: Env, userId: number, n: number) {
  await env.DB.prepare("UPDATE users SET points=points+? WHERE id=?").bind(n, userId).run();
}
// Three approved submissions earns auto-publish; the first ones always pass through the moderation queue.
export async function isTrusted(env: Env, userId: number) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM submissions WHERE user_id=? AND status='approved'").bind(userId).first<{ n: number }>();
  return (r?.n ?? 0) >= 3;
}

const intList = (v: unknown, max = 200) => (Array.isArray(v) ? v : []).slice(0, max).map(Number).filter(n => Number.isInteger(n) && n > 0 && n < 2 ** 31);

// ---------- routes ----------
export async function handleAuth(req: Request, env: Env, url: URL): Promise<Response | null> {
  const p = url.pathname;
  const enabled = !!env.GOOGLE_CLIENT_ID;
  if (p === "/api/auth/config" && req.method === "GET") return out({ enabled, clientId: enabled ? env.GOOGLE_CLIENT_ID : null });

  if (p === "/api/auth/google" && req.method === "POST") {
    if (!enabled) throw new Safe("Sign-in is not switched on yet", 503);
    if (await limited(env, `login:${await ipKey(req)}`, 20, 900)) throw new Safe("Too many attempts. Try again in a few minutes.", 429);
    const b = await readJson<{ credential?: string }>(req);
    const g = await verifyGoogleIdToken(String(b.credential ?? ""), env.GOOGLE_CLIENT_ID!);
    const t = now();
    const u = await env.DB.prepare(
      `INSERT INTO users (google_sub,email,name,picture,created_at,last_seen) VALUES (?,?,?,?,?,?)
       ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email, name=excluded.name, picture=excluded.picture, last_seen=excluded.last_seen
       RETURNING id`
    ).bind(g.sub, g.email, g.name, g.picture, t, t).first<{ id: number }>();
    const cookie = await startSession(env, u!.id);
    const user = (await currentUserById(env, u!.id))!;
    return out({ ok: true, user: publicUser(user) }, 200, { "set-cookie": cookie });
  }

  if (!p.startsWith("/api/me") && p !== "/api/auth/logout" && p !== "/api/vote") return null;

  const user = await currentUser(req, env);
  if (p === "/api/auth/logout" && req.method === "POST") {
    const tok = cookieValue(req);
    if (tok) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256Hex(tok)).run();
    return out({ ok: true }, 200, { "set-cookie": clearCookie });
  }
  if (p === "/api/me" && req.method === "GET") {
    if (!user) return out({ user: null });
    const votes = (await env.DB.prepare("SELECT item_id,result FROM votes WHERE user_id=? ORDER BY created_at DESC LIMIT 500").bind(user.id).all<any>()).results;
    const trusted = await isTrusted(env, user.id);
    return out({ user: publicUser(user), trusted, votes: Object.fromEntries(votes.map(v => [v.item_id, v.result])) });
  }
  if (!user) return out({ error: "Please sign in first" }, 401);

  if (p === "/api/me/saved" && req.method === "GET") {
    const rows = (await env.DB.prepare("SELECT item_id FROM saved WHERE user_id=? ORDER BY created_at DESC LIMIT ?").bind(user.id, MAX_SAVED).all<any>()).results;
    return out({ ids: rows.map(r => r.item_id) });
  }
  if (p === "/api/me/saved" && req.method === "POST") {
    if (await limited(env, `saved:${user.id}`, 120, 3600)) throw new Safe("Slow down a little", 429);
    const b = await readJson(req);
    const add = intList(b.add), remove = intList(b.remove);
    const t = now();
    const have = await env.DB.prepare("SELECT COUNT(*) AS n FROM saved WHERE user_id=?").bind(user.id).first<{ n: number }>();
    const room = Math.max(0, MAX_SAVED - (have?.n ?? 0));
    const stmts = [
      ...remove.map(id => env.DB.prepare("DELETE FROM saved WHERE user_id=? AND item_id=?").bind(user.id, id)),
      ...add.slice(0, room + remove.length).map(id => env.DB.prepare("INSERT OR IGNORE INTO saved (user_id,item_id,created_at) VALUES (?,?,?)").bind(user.id, id, t)),
    ];
    if (stmts.length) await env.DB.batch(stmts);
    const rows = (await env.DB.prepare("SELECT item_id FROM saved WHERE user_id=? ORDER BY created_at DESC LIMIT ?").bind(user.id, MAX_SAVED).all<any>()).results;
    return out({ ids: rows.map(r => r.item_id) });
  }
  if (p === "/api/vote" && req.method === "POST") {
    if (await limited(env, `vote:${user.id}`, 60, 3600)) throw new Safe("Slow down a little", 429);
    const b = await readJson<{ itemId?: number; result?: string }>(req);
    const itemId = Number(b.itemId);
    if (!Number.isInteger(itemId) || itemId < 1 || (b.result !== "works" && b.result !== "failed")) throw new Safe("Bad request");
    const item = await env.DB.prepare("SELECT id FROM items WHERE id=?").bind(itemId).first();
    if (!item) throw new Safe("Offer not found", 404);
    const t = now();
    const prev = await env.DB.prepare("SELECT result FROM votes WHERE user_id=? AND item_id=?").bind(user.id, itemId).first<{ result: string }>();
    await env.DB.prepare(
      "INSERT INTO votes (user_id,item_id,result,created_at) VALUES (?,?,?,?) ON CONFLICT(user_id,item_id) DO UPDATE SET result=excluded.result, created_at=excluded.created_at"
    ).bind(user.id, itemId, b.result, t).run();
    // A "didn't work" vote counts as a report, so three of them hide the offer automatically. Changing your mind removes it.
    const dev = `u:${user.id}`;
    if (b.result === "failed") await env.DB.prepare("INSERT OR IGNORE INTO reports (item_id,device_id,created_at) VALUES (?,?,?)").bind(itemId, dev, t).run();
    else await env.DB.prepare("DELETE FROM reports WHERE item_id=? AND device_id=?").bind(itemId, dev).run();
    // One point for a first vote on an offer, up to 20 points a day.
    if (!prev && !(await limited(env, `vp:${user.id}:${Math.floor(t / 86400)}`, 20, 86400))) await addPoints(env, user.id, 1);
    const c = await env.DB.prepare(
      "SELECT SUM(result='works') AS worked, SUM(result='failed') AS failed FROM votes WHERE item_id=?"
    ).bind(itemId).first<{ worked: number; failed: number }>();
    return out({ ok: true, worked: c?.worked ?? 0, failed: c?.failed ?? 0 });
  }
  if (p === "/api/me/delete" && req.method === "POST") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM reports WHERE device_id=?").bind(`u:${user.id}`),
      env.DB.prepare("DELETE FROM votes WHERE user_id=?").bind(user.id),
      env.DB.prepare("DELETE FROM saved WHERE user_id=?").bind(user.id),
      env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(user.id),
      env.DB.prepare("UPDATE submissions SET user_id=NULL, contact=NULL WHERE user_id=?").bind(user.id),
      env.DB.prepare("DELETE FROM users WHERE id=?").bind(user.id),
    ]);
    return out({ ok: true }, 200, { "set-cookie": clearCookie });
  }
  return null;
}

async function currentUserById(env: Env, id: number): Promise<User | null> {
  const r = await env.DB.prepare("SELECT id,name,email,picture,points,role,created_at FROM users WHERE id=?").bind(id).first<any>();
  return r ? { id: r.id, name: r.name, email: r.email, picture: r.picture, points: r.points, role: r.role, createdAt: r.created_at } : null;
}
const publicUser = (u: User) => ({ name: u.name, email: u.email, picture: u.picture, points: u.points, level: levelFor(u.points), since: u.createdAt });
