import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowBigDown, ArrowBigUp, BadgeCheck, Bookmark, ExternalLink, Flag, Globe, MapPin, MessageSquare, Navigation, PlusCircle, Radar as RadarIcon, SearchX, Share2, X } from "lucide-react";
import { CAT6_LIST, CAT6_MAP, isCat6 } from "./categories";
import { CAT_STYLE } from "./catStyle";
import { FeedRadar } from "./FeedRadar";
import { FeedSessions } from "./FeedSessions";
import { buildWeek, showStrip, type WeekSession } from "./sessionsWeek";
import { feedPrice } from "./feedPrice";
import { deadlineView } from "./feedDeadline";
import { FAR_MILES, farIndex } from "./feedFar";
import { planStream, visualFor, type VisualKind } from "./visuals";
import { deviceId, formatAgo, formatCheckedDate, formatLeft, formatPostedDate, formatUpdatedDate, isOfficialFeedSource, navigate, shareLink, useLocation, useNow, useSaved } from "./lib";

type FeedPost = {
  postKey: string;
  itemId: number | null;
  kind: "business" | "curated";
  source: string;
  sourceLabel: "Posted by the business" | "Checked by us" | "Official feed";
  author: string;
  title: string;
  summary: string;
  category: string;
  family: boolean;
  type: string;
  pureFree: boolean;
  valueLabel: string;
  conditions: string | null;
  startAt: number;
  endAt: number;
  officialEndAt: number | null;
  postedAt: number;
  checkedAt: number;
  humanVerified: boolean;
  online: boolean;
  postcode: string;
  lat: number;
  lng: number;
  distanceMiles: number | null;
  websiteUrl: string | null;
  coverImageUrl: string | null;
  imageDomain: string | null;
  sponsored: boolean;
  affiliate: boolean;
  up: number;
  down: number;
  mine: 0 | 1 | -1;
  commentsCount: number;
};

type FeedComment = {
  id: number;
  postKey: string;
  body: string;
  nick: string;
  createdAt: number;
};

const monogram = (s: string) => {
  const w = s.replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
  return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? "R").slice(0, 2)).toUpperCase();
};

// One stream, Reddit style: words on top, the photo only as an attachment under the text. Text-only posts are compact and long titles run
// smaller. Every photo has the same 16:9 frame (the frame is reserved before the picture loads), and every price is shown the same way
// (src/feedPrice.ts), so the list reads as one system. A few short text-only posts are set larger, picked from a fixed hash of the post key
// (so a post never changes when the list re-renders).
const hashKey = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

function FeedCard({ post, now, user, plan, saved, onSave, onVote }: {
  post: FeedPost;
  now: number;
  user: { lat: number; lng: number };
  plan: ReadonlyMap<string, VisualKind>;
  saved: boolean;
  onSave: () => void;
  onVote: (postKey: string, v: 1 | -1) => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const [shareMsg, setShareMsg] = useState("");
  const [cmtOpen, setCmtOpen] = useState(false);
  const [comments, setComments] = useState<FeedComment[] | null>(null);
  const [nick, setNick] = useState("");
  const [body, setBody] = useState("");
  const [cmtMsg, setCmtMsg] = useState("");
  const [cmtBusy, setCmtBusy] = useState(false);
  const [reportedIds, setReportedIds] = useState<number[]>([]);

  // Official og:image or verified photo only; no repeated stock category covers. Missing/failed image => clean text-only card.
  const coverUrl = post.coverImageUrl;

  const hasImg = !!coverUrl && !imgErr;
  const longTitle = post.title.length > 46;
  const leftSec = post.officialEndAt != null ? post.officialEndAt - now : null;
  // At most one extra visual per post. The countdown replaces the small "left" chip and the "Ends in" fact, so the same deadline is never shown twice.
  const visual = visualFor(post, now, { user, plan });
  // Now and then a short text-only post is set larger, so the Feed does not look like the same card repeated. Never when there is a photo or a visual.
  const bigText = !hasImg && !visual && !post.summary && post.title.length <= 40 && hashKey(post.postKey) % 5 === 0;
  // The deadline is shown once: in the countdown block, else in the header chip (under 48 h), else in the fact line (src/feedDeadline.ts).
  const deadline = deadlineView(leftSec, visual?.kind === "countdown", post.officialEndAt != null ? formatLeft(post.officialEndAt, now) : null);
  const urgent = deadline.chip != null;
  // One clock per kind of post, so the labels never disagree: a business post is dated by when it was posted;
  // anything we checked is dated by the day it was checked (a row created today for an offer checked on 6 Dec is not "new").
  const stampAt = post.kind === "business" ? post.postedAt : post.checkedAt;
  const isNew = post.kind === "business"
    ? now - post.postedAt < 24 * 3600
    : !isOfficialFeedSource(post.source) && post.checkedAt > 0 && now - post.checkedAt < 24 * 3600;

  const price = feedPrice(post);
  const catStyle = isCat6(post.category) ? CAT_STYLE[post.category] : null;
  const dateFact = post.kind === "business"
    ? [
        deadline.fact,
        formatPostedDate(post.postedAt),
        post.humanVerified && post.checkedAt > 0 ? formatCheckedDate(post.checkedAt) : null,
      ].filter(Boolean).join(" · ")
    : (deadline.fact ?? (visual || !isOfficialFeedSource(post.source) ? formatCheckedDate(post.checkedAt) : formatUpdatedDate(post.checkedAt)));

  const loadComments = async () => {
    try {
      const r = await fetch(`/api/feed/comments?postKey=${encodeURIComponent(post.postKey)}`);
      const d = (await r.json()) as { comments?: FeedComment[] };
      setComments(d.comments ?? []);
    } catch {
      setComments([]);
    }
  };

  const toggleComments = () => {
    const next = !cmtOpen;
    setCmtOpen(next);
    if (next && comments === null) void loadComments();
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (body.trim().length < 3) { setCmtMsg("Write at least 3 characters."); return; }
    setCmtBusy(true); setCmtMsg("");
    try {
      const r = await fetch("/api/feed/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ postKey: post.postKey, body: body.trim(), nick: nick.trim(), deviceId: deviceId() }),
      });
      const d = (await r.json()) as { ok?: boolean; error?: string; note?: string };
      if (!r.ok) { setCmtMsg(d.error || "Could not post comment."); }
      else { setBody(""); setCmtMsg(d.note || "Submitted for review (within 1 working day)."); }
    } catch {
      setCmtMsg("Network error. Please try again.");
    } finally {
      setCmtBusy(false);
    }
  };

  const reportComment = async (commentId: number) => {
    if (reportedIds.includes(commentId)) return;
    setReportedIds(prev => [...prev, commentId]);
    try {
      const r = await fetch("/api/feed/comment/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ commentId, deviceId: deviceId() }),
      });
      const d = (await r.json()) as { hidden?: boolean };
      if (d.hidden) setComments(prev => (prev ?? []).filter(c => c.id !== commentId));
    } catch { /* ignore */ }
  };

  const share = () => {
    const url = post.websiteUrl ?? `${window.location.origin}/feed`;
    const text = `${post.title} — ${post.author} (${post.valueLabel})`;
    void shareLink({ title: post.title, text, url }).then(res => {
      if (res === "cancelled") return;
      setShareMsg(res === "shared" ? "Shared!" : res === "copied" ? "Link copied" : "Copy failed");
      setTimeout(() => setShareMsg(""), 2500);
    });
  };

  const score = post.up - post.down;

  return (
    <article className={"fdCard" + (hasImg ? " withPhoto" : " textOnly") + (urgent ? " urgent" : "")} data-cat={post.category}>
      {/* Top source row: mini avatar, author, source badge, time, category */}
      <header className="fdMeta">
        <span className={"fdAvatar" + (post.kind === "business" ? " biz" : " cur")} aria-hidden="true">
          {monogram(post.author)}
        </span>
        <div className="fdMetaTxt">
          <div className="fdAuthorRow">
            <b>{post.author}</b>
            <span className={"fdSrc" + (post.kind === "business" ? " biz" : "")}>
              <BadgeCheck size={11} aria-hidden="true" /> {post.sourceLabel}
            </span>
            {post.sponsored && <span className="fdPaid">Paid</span>}
            {post.affiliate && <span className="fdAd">Ad</span>}
          </div>
          <div className="fdSubRow">
            <span>{formatAgo(stampAt, now)}</span>
            <span>·</span>
            {catStyle ? <span className="fdCat"><catStyle.Icon size={12} strokeWidth={2.4} aria-hidden="true" />{catStyle.label}</span> : <span className="fdCatTag">{post.category}</span>}
            {post.imageDomain && <><span>·</span><span className="fdDomain">{post.imageDomain}</span></>}
            {post.family && <span className="fdFamTag">Family</span>}
          </div>
        </div>
        {deadline.chip && <span className="fdUrgent"><i aria-hidden="true" />{deadline.chip}</span>}
        {!urgent && isNew && <span className="fdNew">New</span>}
      </header>

      <div className="fdBodyRow">
        <div className="fdBody">
          {/* Big bold title + 2-3 line summary (text ABOVE image) */}
          <h3 className={"fdTitle" + (longTitle ? " long" : bigText ? " big" : "")}>{post.title}</h3>
          {post.summary && <p className="fdSummary">{post.summary}</p>}

          {/* Fact row: mint price, ends/posted/checked, distance */}
          <div className="fdFacts">
            <span className={"fdPrice" + (price.free ? " free" : "")}>
              <b>{price.text}</b>{price.note && <i>{price.note}</i>}
            </span>
            <span className="fdFactItem">{dateFact}</span>
            {post.online
              ? <span className="fdFactItem"><Globe size={12} aria-hidden="true" /> Online UK</span>
              : post.distanceMiles != null
                ? <span className="fdFactItem"><MapPin size={12} aria-hidden="true" /> {post.distanceMiles.toFixed(1)} mi</span>
                : post.postcode && post.postcode !== "-" ? <span className="fdFactItem"><MapPin size={12} aria-hidden="true" /> {post.postcode}</span> : null}
          </div>
          {post.category === "money" && <span className="fdQualify">Check if you qualify</span>}
          {visual?.kind === "countdown" && (
            <div className={"fdCount" + (visual.countdown.soon ? " soon" : "")} role="group" aria-label={visual.countdown.label}>
              <div className="fdCountTop"><b>{visual.countdown.text}</b><span>left</span></div>
              <div className="fdCountBar" aria-hidden="true"><i style={{ width: `${Math.round(visual.countdown.frac * 100)}%` }} /></div>
              <div className="fdCountDate">{visual.countdown.dateText}</div>
            </div>
          )}
          {visual?.kind === "radar" && <FeedRadar radar={visual.radar} />}
        </div>

      </div>

      {/* Rounded og:image attachment BELOW the text, clean source domain only; no photo => no photo block */}
      {hasImg && (
        <figure className="fdMedia">
          <img src={coverUrl!} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setImgErr(true)} />
        </figure>
      )}

      {/* Bottom action bar */}
      <footer className="fdActions">
        <div className="fdVoteGroup" role="group" aria-label="Vote on post">
          <button type="button" className={"fdActBtn" + (post.mine === 1 ? " on" : "")} aria-pressed={post.mine === 1} aria-label="Upvote" onClick={() => onVote(post.postKey, 1)}>
            <ArrowBigUp size={18} aria-hidden="true" /><span>{score}</span>
          </button>
          <button type="button" className={"fdActBtn down" + (post.mine === -1 ? " on" : "")} aria-pressed={post.mine === -1} aria-label="Downvote" onClick={() => onVote(post.postKey, -1)}>
            <ArrowBigDown size={18} aria-hidden="true" />
          </button>
        </div>

        <button type="button" className={"fdActBtn" + (cmtOpen ? " on" : "")} aria-expanded={cmtOpen} onClick={toggleComments}>
          <MessageSquare size={15} aria-hidden="true" /><span>{post.commentsCount}</span>
        </button>

        <button type="button" className={"fdActBtn icon" + (shareMsg ? " wide" : "")} onClick={share} aria-label="Share post">
          <Share2 size={16} aria-hidden="true" />{shareMsg && <span>{shareMsg}</span>}
        </button>

        {post.itemId != null && (
          <button type="button" className={"fdActBtn icon" + (saved ? " on" : "")} aria-pressed={saved} onClick={onSave} aria-label={saved ? "Remove from saved" : "Save offer"}>
            <Bookmark size={16} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        )}

        <span className="fdActSpacer" aria-hidden="true" />

        {!post.online && Number.isFinite(post.lat) && Number.isFinite(post.lng) && (post.lat !== 0 || post.lng !== 0) && (
          <a className="fdActBtn icon link" href={`https://www.google.com/maps/dir/?api=1&destination=${post.lat},${post.lng}`} target="_blank" rel="noopener noreferrer" aria-label="Directions">
            <Navigation size={16} aria-hidden="true" />
          </a>
        )}

        {post.websiteUrl && (
          <a className="fdActBtn link visit" href={post.websiteUrl} target="_blank" rel={post.affiliate || post.sponsored ? "sponsored noopener noreferrer" : "noopener noreferrer nofollow"}>
            <ExternalLink size={14} aria-hidden="true" /><span>Visit</span>
          </a>
        )}
      </footer>

      {/* Moderated anonymous comments drawer */}
      {cmtOpen && (
        <section className="fdComments" aria-label="Comments">
          {comments === null && <p className="fdCmtNote">Loading comments…</p>}
          {comments !== null && comments.length === 0 && (
            <p className="fdCmtNote">No approved comments yet. Comments are anonymous and reviewed before appearing.</p>
          )}
          {comments && comments.length > 0 && (
            <ul className="fdCmtList">
              {comments.map(c => (
                <li key={c.id} className="fdCmtItem">
                  <div className="fdCmtHead">
                    <b>{c.nick || "Anonymous"}</b>
                    <span>{formatAgo(c.createdAt, now)}</span>
                    <button type="button" className="fdRepBtn" disabled={reportedIds.includes(c.id)} onClick={() => reportComment(c.id)}>
                      <Flag size={11} aria-hidden="true" /> {reportedIds.includes(c.id) ? "Reported" : "Report"}
                    </button>
                  </div>
                  <p>{c.body}</p>
                </li>
              ))}
            </ul>
          )}
          <form className="fdCmtForm" onSubmit={submitComment}>
            <input type="text" maxLength={24} placeholder="Nickname (optional)" value={nick} onChange={e => setNick(e.target.value)} aria-label="Optional nickname" />
            <div className="fdCmtRow">
              <input type="text" maxLength={400} placeholder="Add an anonymous comment (no links)…" value={body} onChange={e => setBody(e.target.value)} aria-label="Comment text" />
              <button type="submit" disabled={cmtBusy || body.trim().length < 3}>{cmtBusy ? "…" : "Post"}</button>
            </div>
            {cmtMsg && <small className="fdCmtNote" role="status">{cmtMsg}</small>}
          </form>
        </section>
      )}
    </article>
  );
}

type FeedResp = { posts?: FeedPost[]; totalFiltered?: number; hasMore?: boolean; counts?: { total: number; pureFree: number; byCat: Record<string, number> } };
// The first page of the Feed is kept for a minute and can be fetched the moment a finger touches the Feed tab,
// so the page opens already filled instead of showing an empty "Loading" screen over the old page.
const feedHold = new Map<string, { at: number; d: FeedResp }>();
const feedFlight = new Map<string, Promise<FeedResp>>();
const feedKey = (lat: number, lng: number, cat: string, free: boolean) => `${lat.toFixed(3)},${lng.toFixed(3)},${cat},${free ? 1 : 0}`;
const heldFeed = (lat: number, lng: number, cat: string, free: boolean) => { const h = feedHold.get(feedKey(lat, lng, cat, free)); return h && Date.now() - h.at < 60000 ? h.d : null; };
function loadFeed(lat: number, lng: number, cat: string, free: boolean, offset: number): Promise<FeedResp> {
  const k = feedKey(lat, lng, cat, free);
  if (offset === 0) { const f = feedFlight.get(k); if (f) return f; }
  const sp = new URLSearchParams();
  sp.set("lat", String(lat)); sp.set("lng", String(lng)); sp.set("d", deviceId()); sp.set("limit", "40");
  if (offset > 0) sp.set("offset", String(offset));
  if (cat !== "all") sp.set("cat", cat);
  if (free) sp.set("free", "1");
  const pr = fetch(`/api/feed?${sp.toString()}`)
    .then(r => { if (!r.ok) throw new Error("Could not load feed"); return r.json() as Promise<FeedResp>; })
    .then(d => { if (offset === 0) feedHold.set(k, { at: Date.now(), d }); return d; })
    .finally(() => { if (offset === 0) feedFlight.delete(k); });
  if (offset === 0) feedFlight.set(k, pr);
  return pr;
}
export function prefetchFeed(lat: number, lng: number) {
  if (heldFeed(lat, lng, "all", false)) return;
  loadFeed(lat, lng, "all", false, 0).catch(() => { /* the page loads it again when opened */ });
}

// Same wording from different venues ("Sale up to 50% off" at five shops) should not sit back to back: push a repeat down a few places, order otherwise unchanged.
function apartTitles(list: FeedPost[]): FeedPost[] {
  const out: FeedPost[] = [], held: FeedPost[] = [];
  const key = (p: FeedPost) => p.title.trim().toLowerCase();
  for (const p of list) {
    const last = out[out.length - 1];
    if (last && key(last) === key(p)) { held.push(p); continue; }
    out.push(p);
    const h = held.findIndex(x => key(x) !== key(p));
    if (h >= 0) out.push(...held.splice(h, 1));
  }
  return [...out, ...held];
}

export function FeedPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc } = geo;
  const now = useNow();
  const saved = useSaved();
  const [cat, setCat] = useState<string>("all");
  const [pureFree, setPureFree] = useState(false);
  const held0 = heldFeed(loc.lat, loc.lng, "all", false);
  const [posts, setPosts] = useState<FeedPost[] | null>(held0?.posts ?? null);
  const [counts, setCounts] = useState<{ total: number; pureFree: number; byCat: Record<string, number> } | null>(held0?.counts ?? null);
  const [totalFiltered, setTotalFiltered] = useState<number>(held0 ? (held0.totalFiltered ?? held0.posts?.length ?? 0) : 0);
  const [hasMore, setHasMore] = useState(!!held0?.hasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [err, setErr] = useState("");

  const applyFeed = useCallback((d: FeedResp, append: boolean) => {
    const next = d.posts ?? [];
    setPosts(prev => {
      if (!append || !prev) return next;
      const seen = new Set(prev.map(p => p.postKey));
      return [...prev, ...next.filter(p => !seen.has(p.postKey))];
    });
    if (d.counts) setCounts(d.counts);
    setTotalFiltered(d.totalFiltered ?? next.length);
    setHasMore(!!d.hasMore);
    setErr("");
  }, []);
  const fetchPage = useCallback((offset: number, append: boolean) => {
    if (append) setLoadingMore(true);
    loadFeed(loc.lat, loc.lng, cat, pureFree, offset)
      .then(d => applyFeed(d, append))
      .catch(e => setErr(e instanceof Error ? e.message : "Could not load feed"))
      .finally(() => { if (append) setLoadingMore(false); });
  }, [loc.lat, loc.lng, cat, pureFree, applyFeed]);

  // Open filled from the held first page when there is one, refresh quietly behind it; otherwise start empty.
  useEffect(() => {
    const h = heldFeed(loc.lat, loc.lng, cat, pureFree);
    if (h) applyFeed(h, false); else { setPosts(null); setHasMore(false); }
    fetchPage(0, false);
  }, [fetchPage]); // eslint-disable-line react-hooks/exhaustive-deps
  // Opening the Feed draws only the first posts in the tap's own frame; the rest follow a moment later. Drawing all 40 at once
  // kept the old page on screen for several frames on a phone.
  const [shownN, setShownN] = useState(6);
  useEffect(() => {
    if (!posts || shownN >= posts.length) return;
    const t = window.setTimeout(() => setShownN(n => n + 10), 60);
    return () => window.clearTimeout(t);
  }, [posts, shownN]);
  const loadMore = () => { if (!loadingMore && hasMore && posts) fetchPage(posts.length, true); };
  // Scrolling to the end loads the next page by itself, like a normal feed; the button below stays as a fallback.
  const endRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;
  const allDrawn = !!posts && shownN >= posts.length;
  const shown = useMemo(() => apartTitles(posts ?? []).slice(0, shownN), [posts, shownN]);
  const userPos = useMemo(() => ({ lat: loc.lat, lng: loc.lng }), [loc.lat, loc.lng]);
  // The weekly sessions strip has its own small request: the Feed list only holds offers that have already started.
  const [weekSessions, setWeekSessions] = useState<WeekSession[]>([]);
  useEffect(() => {
    const ac = new AbortController();
    setWeekSessions([]);
    fetch(`/api/feed/sessions?lat=${loc.lat.toFixed(3)}&lng=${loc.lng.toFixed(3)}`, { signal: ac.signal })
      .then(r => (r.ok ? r.json() : { sessions: [] }))
      .then((d: { sessions?: WeekSession[] }) => setWeekSessions(Array.isArray(d.sessions) ? d.sessions : []))
      .catch(() => { /* the strip is optional: stay quiet */ });
    return () => ac.abort();
  }, [loc.lat, loc.lng]);
  const stripOn = !pureFree && (cat === "all" || cat === "sessions") && showStrip(buildWeek(weekSessions, now));
  const total = posts?.length ?? 0;
  const plan = useMemo(() => planStream(shown, now, userPos, { strip: stripOn, total }), [shown, now, userPos, stripOn, total]);
  useEffect(() => {
    const el = endRef.current;
    if (!el || !allDrawn || !hasMore || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) loadMoreRef.current(); }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [allDrawn, hasMore, posts?.length]);

  const onVote = async (postKey: string, v: 1 | -1) => {
    setPosts(prev => (prev ?? []).map(p => {
      if (p.postKey !== postKey) return p;
      const nextMine = p.mine === v ? 0 : v;
      const up = p.up + (nextMine === 1 ? 1 : 0) - (p.mine === 1 ? 1 : 0);
      const down = p.down + (nextMine === -1 ? 1 : 0) - (p.mine === -1 ? 1 : 0);
      return { ...p, up, down, mine: nextMine as 0 | 1 | -1 };
    }));
    try {
      const r = await fetch("/api/feed/vote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ postKey, v, deviceId: deviceId() }),
      });
      const d = (await r.json()) as { ok?: boolean; up?: number; down?: number; mine?: 0 | 1 | -1 };
      if (d.ok) {
        setPosts(prev => (prev ?? []).map(p => p.postKey === postKey ? { ...p, up: d.up ?? p.up, down: d.down ?? p.down, mine: d.mine ?? p.mine } : p));
      }
    } catch { /* optimistic state stays */ }
  };

  // The filter chips stay under the header while scrolling. The header height depends on the phone (notch), so measure it.
  useEffect(() => {
    const set = () => {
      const b = document.querySelector<HTMLElement>(".brand");
      document.documentElement.style.setProperty("--fdStickTop", `${b ? Math.round(b.getBoundingClientRect().height) - 1 : 0}px`);
      // Same colour as the page behind it, light or dark, so cards never show through the chips.
      document.documentElement.style.setProperty("--fdStickBg", getComputedStyle(document.body).backgroundColor);
    };
    set();
    window.addEventListener("resize", set);
    const mo = new MutationObserver(set);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { window.removeEventListener("resize", set); mo.disconnect(); };
  }, []);

  const activeFilters = useMemo(() => (cat !== "all" ? 1 : 0) + (pureFree ? 1 : 0), [cat, pureFree]);
  const clearAll = () => { setCat("all"); setPureFree(false); };
  // Rail order: Money help comes first among the categories (it is UK-wide and easy to miss); the rest keep the site's order.
  const railCats = useMemo(() => {
    const list = CAT6_LIST.filter(c => !counts || (counts.byCat[c.id] ?? 0) > 0 || cat === c.id);
    return [...list.filter(c => c.id === "money"), ...list.filter(c => c.id !== "money")];
  }, [counts, cat]);
  const emptyLabel = cat !== "all" && isCat6(cat) ? CAT_STYLE[cat].label : pureFree ? "Pure free" : "this filter";
  const otherCats = useMemo(() => (counts ? CAT6_LIST.filter(c => c.id !== cat && (counts.byCat[c.id] ?? 0) > 0).sort((a, b) => (counts.byCat[b.id] ?? 0) - (counts.byCat[a.id] ?? 0)).slice(0, 3) : []), [counts, cat]);
  // "Further away": where the divider goes (src/feedFar.ts).
  const farAt = useMemo(() => farIndex(shown), [shown]);

  return (
    <div className="fdWrap">
      <header className="fdHero">
        <div className="fdHeroTxt">
          <h2>Feed<span className="fdDot">.</span></h2>
          <span className="fdEyebrow">{loc.label === "your location" ? "Near you" : loc.label} · nearest first</span>
        </div>
        <button type="button" className="fdPostBtn" onClick={() => navigate("/post")}>
          <PlusCircle size={15} aria-hidden="true" /> Post free
        </button>
      </header>

      <div className="seg rTypes fdFilters" role="group" aria-label="Filter feed">
          <button type="button" className={"pill fdAll" + (cat === "all" && !pureFree ? " on" : "")} aria-pressed={cat === "all" && !pureFree} onClick={clearAll}>
            All{counts ? <small>{counts.total}</small> : null}
          </button>
          <button type="button" className={"pill fdFreePill" + (pureFree ? " on" : "")} aria-pressed={pureFree} onClick={() => setPureFree(v => !v)}>
            Pure free{counts && counts.pureFree > 0 ? <small>{counts.pureFree}</small> : null}
          </button>
          <span className="fdRailSep" aria-hidden="true" />
          {railCats.map(c => (
            <button key={c.id} type="button" data-cat={c.id} className={"pill fdCatPill" + (cat === c.id ? " on" : "")} aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? "all" : c.id)}>
              {(() => { const I = CAT_STYLE[c.id].Icon; return <I size={14} strokeWidth={2.4} aria-hidden="true" />; })()}{CAT_STYLE[c.id].label}{counts?.byCat[c.id] ? <small>{counts.byCat[c.id]}</small> : null}
            </button>
          ))}
      </div>

      {activeFilters > 0 && (
        <div className="activeFilters" role="region" aria-label="Active feed filters">
          {pureFree && (
            <button type="button" className="afChip" onClick={() => setPureFree(false)} aria-label="Remove Pure free filter">
              <span>Pure free</span><X size={14} aria-hidden="true" />
            </button>
          )}
          {cat !== "all" && (
            <button type="button" className="afChip" onClick={() => setCat("all")} aria-label={`Remove ${isCat6(cat) ? CAT6_MAP[cat].label : cat} filter`}>
              <span>{isCat6(cat) ? CAT6_MAP[cat].label : cat}</span><X size={14} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="afClear" onClick={clearAll}>Clear all</button>
        </div>
      )}

      {err && <div className="err" role="alert">{err}</div>}
      {posts === null && !err && (
        <div className="fdSkel" role="status" aria-label="Loading live feed">
          {[0, 1, 2].map(i => <div key={i} className="fdSkelCard"><i /><i /><i /></div>)}
        </div>
      )}
      {posts !== null && posts.length === 0 && (
        <div className="fdEmpty" role="status">
          <span className="fdEmptyIcon" aria-hidden="true">{activeFilters > 0 ? <SearchX size={26} /> : <RadarIcon size={26} />}</span>
          <b>{activeFilters > 0 ? `Nothing in ${emptyLabel} near ${loc.label === "your location" ? "you" : loc.label} right now` : "Nothing live near you right now"}</b>
          <p>{activeFilters > 0 ? "Offers come and go every day. Widen the filter or look at what else is around." : "We check offers every 30 minutes. Try the Radar for places on the map, or post a free offer from your business."}</p>
          {activeFilters > 0 && otherCats.length > 0 && (
            <div className="fdEmptyTry" role="group" aria-label="Try another category">
              {otherCats.map(c => {
                const I = CAT_STYLE[c.id].Icon;
                return <button key={c.id} type="button" className="pill" data-cat={c.id} onClick={() => { setPureFree(false); setCat(c.id); }}><I size={14} strokeWidth={2.4} aria-hidden="true" />{CAT_STYLE[c.id].label}<small>{counts?.byCat[c.id]}</small></button>;
              })}
            </div>
          )}
          <div className="fdEmptyActs">
            {activeFilters > 0 ? <button type="button" className="save" onClick={clearAll}>Show everything{counts ? ` (${counts.total})` : ""}</button> : <button type="button" className="save" onClick={() => navigate("/radar")}>Open the Radar</button>}
            <button type="button" className="pill" onClick={() => navigate("/post")}>Post a business offer</button>
          </div>
        </div>
      )}

      <div className="fdStream">
        {shown.map((p, i) => (
          <Fragment key={p.postKey}>
            {stripOn && plan.stripIndex === i && <FeedSessions sessions={weekSessions} now={now} />}
            {farAt === i && (
              <div className="fdFar" role="separator" aria-label={`Further away: more than ${FAR_MILES} miles from you`}>
                <span><b>Further away</b><small>More than {FAR_MILES} mi from you</small></span>
              </div>
            )}
            {(i === 5 || (i > 5 && (i - 5) % 14 === 0)) && (
              <aside className="fdPromo">
                <span><b>Run a local business?</b> Post your free offer here.</span>
                <button type="button" onClick={() => navigate("/post")}>Post free</button>
              </aside>
            )}
            <FeedCard
              post={p}
              now={now}
              user={userPos}
              plan={plan.visuals}
              saved={p.itemId != null && saved.ids.includes(p.itemId)}
              onSave={() => { if (p.itemId != null) saved.toggle(p.itemId); }}
              onVote={onVote}
            />
          </Fragment>
        ))}
      </div>
      {posts !== null && posts.length > 0 && (
        <div className="fdPager" ref={endRef}>
          <small className="fdPagerNote">Showing {posts.length} of {Math.max(posts.length, totalFiltered)} posts</small>
          <small className="fdPagerNote">The Feed lists offers we checked and posts from local businesses. The Radar and Map also show places from OpenStreetMap, so their totals are bigger.</small>
          {hasMore && (
            <button type="button" className="fdLoadMore" disabled={loadingMore} onClick={loadMore}>
              {loadingMore ? "Loading…" : `Load more (${Math.max(0, totalFiltered - posts.length)} remaining)`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
