import { useCallback, useEffect, useRef, useState } from "react";
import { fetchItems, navigate, type Item, type useLocation } from "./lib";

type Geo = ReturnType<typeof useLocation>;
type Blip = { it: Item; ang: number; r: number; caught: boolean; pts: number; gold?: boolean; perfect?: boolean };
type Save = { points: number; best: number; rounds: number; caught: number; streak: number; lastDay: string; shields: number; lvl: number; stars: Record<string, number>; daily?: { day: string; score: number; dots: string } };

const KEY = "r4l_game";
const ROUND = 45;          // seconds
// Level difficulty: the beam gets faster, dots stay lit for less time, boards get bigger.
const lvlCfg = (n: number) => {
  const boss = n % 5 === 0, t = Math.min(n - 1, 40);
  const dots = Math.min(8 + Math.floor(t / 3), 14);
  const rev = Math.max(2, 3.4 - t * 0.04 - (boss ? 0.3 : 0)), lit = Math.max(0.32, 0.5 - t * 0.005 - (boss ? 0.04 : 0));
  const need = Math.max(3, Math.ceil(dots * Math.min(0.9, 0.45 + t * 0.012)));
  return { boss, dots, rev, lit, need };
};
const RANKS = [{ at: 0, name: "Scout" }, { at: 100, name: "Spotter" }, { at: 300, name: "Tracker" }, { at: 700, name: "Ranger" }, { at: 1500, name: "Radar Ace" }, { at: 3000, name: "Radar Legend" }];
const EMPTY: Save = { points: 0, best: 0, rounds: 0, caught: 0, streak: 0, lastDay: "", shields: 0, lvl: 1, stars: {} };
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const yesterday = () => new Date(Date.now() - 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const load = (): Save => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return EMPTY; } };
const store = (s: Save) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
const rankOf = (p: number) => [...RANKS].reverse().find(r => p >= r.at) ?? RANKS[0];
const nextRank = (p: number) => RANKS.find(r => r.at > p) ?? null;

const hav = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 3958.8, t = Math.PI / 180, dLa = (b.lat - a.lat) * t, dLo = (b.lng - a.lng) * t;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
// Compass bearing turned into a canvas angle: north is up, east is right.
const bearing = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const t = Math.PI / 180, dLo = (b.lng - a.lng) * t;
  const y = Math.sin(dLo) * Math.cos(b.lat * t);
  const x = Math.cos(a.lat * t) * Math.sin(b.lat * t) - Math.sin(a.lat * t) * Math.cos(b.lat * t) * Math.cos(dLo);
  return Math.atan2(y, x) - Math.PI / 2;
};
const base = (i: Item) => (i.source === "osm" ? 8 : i.type === "free" ? 10 : 6);
const colour = (i: Item, gold?: boolean) => gold ? "#C6A15B" : (i.type === "free" ? "#19d38e" : i.type === "clearance" ? "#ff5a3c" : "#ffb020");
const norm = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

const seedOf = (str: string) => { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return h >>> 0; };
const rng = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = <T,>(a: T[], r: () => number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function pick(items: Item[], loc: { lat: number; lng: number }, seed?: string, count = 12): Blip[] {
  const seen = new Set<string>();
  const ok = items.filter(i => !i.online && Number.isFinite(i.lat) && Number.isFinite(i.lng) && i.lat !== 0 && (i.source === "osm" || i.endAt * 1000 > Date.now())).filter(i => {
    const k = i.placeName + "|" + i.title; if (seen.has(k)) return false; seen.add(k); return true;
  });
  const withD = ok.map(i => ({ i, d: hav(loc, i) })).sort((a, b) => a.d - b.d || (a.i.id < b.i.id ? -1 : 1)).slice(0, 40);
  // a mix: keep the closest ones but shuffle so each round differs
  const r = seed ? rng(seedOf(seed)) : Math.random, shuffled = shuffle(withD, r).slice(0, count), goldK = Math.floor(r() * shuffled.length);
  const dmax = Math.max(0.5, ...shuffled.map(x => x.d));
  return shuffled.map(({ i, d }, k) => {
    const soon = i.source !== "osm" && i.endAt * 1000 - Date.now() < 86400000;
    return { it: i, ang: bearing(loc, i), r: Math.sqrt(d / dmax) * 0.88 + 0.06, caught: false, pts: k === goldK ? 50 : base(i) + (soon ? 5 : 0), gold: k === goldK };
  });
}

export function GamePage({ geo }: { geo: Geo }) {
  const { loc } = geo;
  const [save, setSave] = useState<Save>(load);
  const [phase, setPhase] = useState<"ready" | "map" | "count" | "play" | "done">("ready");
  const [level, setLevel] = useState(() => load().lvl);
  const [res, setRes] = useState<{ passed: boolean; stars: number; need: number; boss: boolean; goldOk: boolean; newStars: boolean } | null>(null);
  const [cd, setCd] = useState(3);
  const [shown, setShown] = useState(0);
  const [shake, setShake] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [left, setLeft] = useState(ROUND);
  const [caught, setCaught] = useState<Blip[]>([]);
  const [bonus, setBonus] = useState(0);
  const [bestCombo, setBestCombo] = useState(1);
  const [mode, setMode] = useState<"level" | "daily" | "practice">("level");
  const [dots, setDots] = useState("");
  const [perfects, setPerfects] = useState(0);
  const [sound, setSound] = useState(false);
  const [shared, setShared] = useState("");
  const ac = useRef<AudioContext | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef({ blips: [] as Blip[], t0: 0, score: 0, combo: 1, best: 1, rev: 3.2, lit: 0.5, need: 3, boss: false, flash: [] as { x: number; y: number; t: number; txt: string; bad?: boolean; gold?: boolean }[], parts: [] as { x: number; y: number; vx: number; vy: number; t: number; col: string }[], rings: [] as { x: number; y: number; t: number; col: string }[], white: 0, perfects: 0, size: 320 });
  const raf = useRef(0);

  const start = useCallback(async (m: "level" | "daily" | "practice" = "level", lv?: number) => {
    setBusy(true); setErr("");
    try {
      let items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "12" });
      const L = lv ?? level, cfg = lvlCfg(L), seed = m === "daily" ? `${today()}|${loc.label}` : m === "level" ? `L${L}|${loc.label}` : undefined, cnt = m === "level" ? cfg.dots : 12; let blips = pick(items, loc, seed, cnt);
      if (blips.length < 5) { items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "40" }); blips = pick(items, loc, seed, cnt); }
      if (blips.length < 3) { setErr("Not enough offers near you for a round yet. Try another postcode on the home page."); setBusy(false); return; }
      g.current = { blips, rev: m === "level" ? cfg.rev : 3.2, lit: m === "level" ? cfg.lit : 0.5, need: m === "level" ? Math.min(cfg.need, blips.length) : 0, boss: m === "level" && cfg.boss, t0: performance.now(), score: 0, combo: 1, best: 1, flash: [], parts: [], rings: [], white: 0, perfects: 0, size: g.current.size }; setMode(m); setLevel(L); setRes(null); setShared("");
      setScore(0); setCombo(1); setLeft(ROUND); setCaught([]); setBestCombo(1); setBonus(0); setCd(3); setPhase("count");
    } catch { setErr("Could not load offers. Check your connection and try again."); }
    setBusy(false);
  }, [loc, level]);

  useEffect(() => {
    if (phase !== "count") return;
    const t = setTimeout(() => { if (cd > 1) setCd(cd - 1); else { g.current.t0 = performance.now(); setPhase("play"); } }, 800);
    return () => clearTimeout(t);
  }, [phase, cd]);
  useEffect(() => {
    if (phase !== "done") return;
    const t0 = performance.now(); let r = 0;
    const f = (n: number) => { const k = Math.min(1, (n - t0) / 900); setShown(Math.round(score * (1 - (1 - k) ** 3))); if (k < 1) r = requestAnimationFrame(f); };
    r = requestAnimationFrame(f); return () => cancelAnimationFrame(r);
  }, [phase, score]);

  const finish = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const s = load(), day = today();
    let b = 0;
    if (s.lastDay !== day) {
      const twoAgo = new Date(Date.now() - 2 * 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
      if (s.lastDay === yesterday()) s.streak += 1;
      else if (s.lastDay === twoAgo && s.shields > 0) { s.shields -= 1; s.streak += 1; } // Radar Shield covers one missed day
      else s.streak = 1;
      if (s.streak > 0 && s.streak % 7 === 0) s.shields = Math.min(2, s.shields + 1);
      b = 20 + Math.min(s.streak - 1, 6) * 5; s.lastDay = day;
    }
    const got = g.current.blips.filter(x => x.caught);
    const pat = g.current.blips.map(x => (x.caught ? (x.gold ? "★" : "●") : "○")).join(""); setDots(pat); setPerfects(g.current.perfects);
    if (mode === "daily" && s.daily?.day !== day) s.daily = { day, score: g.current.score, dots: pat };
    let rs: typeof res = null;
    if (mode === "level") {
      const G = g.current, n = got.length, goldOk = !G.boss || got.some(x => x.gold), passed = n >= G.need && goldOk;
      const stars = !passed ? 0 : n >= G.blips.length ? 3 : n >= G.need + Math.ceil((G.blips.length - G.need) / 2) ? 2 : 1;
      const prev = s.stars[level] ?? 0; if (stars > prev) s.stars = { ...s.stars, [level]: stars };
      if (passed && level >= s.lvl) s.lvl = level + 1;
      rs = { passed, stars, need: G.need, boss: G.boss, goldOk, newStars: stars > prev };
    }
    setRes(rs);
    s.points += g.current.score + b; s.best = Math.max(s.best, g.current.score); s.rounds += 1; s.caught += got.length;
    store(s); setSave(s); setBonus(b); setCaught(got); setScore(g.current.score + b); setBestCombo(g.current.best); setPhase("done");
  }, [mode, level]);

  // draw + time loop
  useEffect(() => {
    if (phase !== "play") return;
    const c = cv.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const fit = () => {
      const w = Math.min(c.parentElement?.clientWidth ?? 320, 460), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      c.style.width = c.style.height = w + "px"; c.width = c.height = Math.round(w * dpr); g.current.size = w; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit(); window.addEventListener("resize", fit);
    const frame = (now: number) => {
      const G = g.current, S = G.size, cx = S / 2, R = S / 2 - 6, el = (now - G.t0) / 1000;
      if (el >= ROUND) { finish(); return; }
      setLeft(Math.max(0, Math.ceil(ROUND - el)));
      const sw = norm((el / G.rev) * Math.PI * 2);
      ctx.clearRect(0, 0, S, S);
      const bg = ctx.createRadialGradient(cx, cx, 4, cx, cx, R); bg.addColorStop(0, "#0e2a3a"); bg.addColorStop(1, "#07141f");
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(25,211,142,.22)"; ctx.lineWidth = 1;
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(cx, cx, (R * k) / 3, 0, 7); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - R, cx); ctx.lineTo(cx + R, cx); ctx.moveTo(cx, cx - R); ctx.lineTo(cx, cx + R); ctx.stroke();
      // sweep wedge
      const wedge = ctx.createConicGradient(sw - 1.1, cx, cx); wedge.addColorStop(0, "rgba(25,211,142,0)"); wedge.addColorStop(0.17, "rgba(25,211,142,.38)"); wedge.addColorStop(0.1750, "rgba(25,211,142,0)");
      ctx.fillStyle = wedge; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(120,255,200,.95)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cx); ctx.lineTo(cx + Math.cos(sw) * R, cx + Math.sin(sw) * R); ctx.stroke();
      // you
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cx, 4, 0, 7); ctx.fill();
      for (const b of G.blips) {
        if (b.caught) continue;
        const a = norm(b.ang), since = norm(sw - a) / (Math.PI * 2), lit = since < G.lit;
        const x = cx + Math.cos(b.ang) * b.r * R, y = cx + Math.sin(b.ang) * b.r * R, col = colour(b.it, b.gold);
        if (lit) {
          const k = 1 - since / G.lit; ctx.globalAlpha = 0.25 + 0.75 * k; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x, y, 9 + 5 * k, 0, 7); ctx.fill(); ctx.globalAlpha = 0.18 * k; ctx.beginPath(); ctx.arc(x, y, 22 + 8 * k, 0, 7); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
        } else { ctx.globalAlpha = 0.35; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      }
      // shockwave rings and particles
      G.rings = G.rings.filter(r => now - r.t < 500);
      for (const r of G.rings) { const k = (now - r.t) / 500; ctx.globalAlpha = 0.8 * (1 - k); ctx.strokeStyle = r.col; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(r.x, r.y, 10 + 46 * k, 0, 7); ctx.stroke(); }
      G.parts = G.parts.filter(q => now - q.t < 700);
      for (const q of G.parts) { const k = (now - q.t) / 700; ctx.globalAlpha = 1 - k; ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x + q.vx * k * 46, q.y + q.vy * k * 46 + 10 * k * k, 3 * (1 - k) + 0.6, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (G.white > 0 && now - G.white < 180) { ctx.globalAlpha = 0.35 * (1 - (now - G.white) / 180); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      if (G.combo >= 5) { ctx.strokeStyle = "#C6A15B"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.stroke(); }
      G.flash = G.flash.filter(f => now - f.t < 800);
      ctx.font = "800 15px system-ui,sans-serif"; ctx.textAlign = "center";
      for (const f of G.flash) { const k = (now - f.t) / 800; ctx.globalAlpha = 1 - k; ctx.fillStyle = f.bad ? "#ff8a73" : f.gold ? "#e8c77d" : "#fff"; ctx.fillText(f.txt, f.x, f.y - 14 - 26 * k); }
      ctx.globalAlpha = 1;
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf.current); window.removeEventListener("resize", fit); };
  }, [phase, finish]);

  const beep = (f: number) => {
    if (!sound || !ac.current) return;
    try { const a = ac.current, o = a.createOscillator(), v = a.createGain(); o.frequency.value = f; o.type = "sine"; v.gain.setValueAtTime(0.08, a.currentTime); v.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.16); o.connect(v); v.connect(a.destination); o.start(); o.stop(a.currentTime + 0.18); } catch { /* no audio */ }
  };
  const toggleSound = () => { if (!sound && !ac.current) { try { ac.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); } catch { /* none */ } } setSound(v => !v); };
  const shareCard = async () => {
    const W = 1080, c = document.createElement("canvas"); c.width = W; c.height = 1350; const x = c.getContext("2d"); if (!x) return;
    x.fillStyle = "#F7F5EF"; x.fillRect(0, 0, W, 1350);
    x.fillStyle = "#12211B"; x.textAlign = "center";
    x.font = "600 44px Georgia,serif"; x.fillText("RADAR CATCH · DAILY SWEEP", W / 2, 150);
    x.font = "700 340px Georgia,serif"; x.fillText(String(score), W / 2, 560);
    x.fillStyle = "#0B7A55"; x.font = "600 64px Georgia,serif"; x.fillText(rank.name, W / 2, 680);
    x.fillStyle = "#12211B"; x.font = "500 54px system-ui,sans-serif"; x.fillText(`${caught.length}/${g.current.blips.length} caught · best combo x${bestCombo} · ${perfects} perfect`, W / 2, 790);
    x.font = "700 78px system-ui,sans-serif"; x.fillStyle = "#0B7A55";
    const d = Array.from(dots); const per = 12; for (let r = 0; r * per < d.length; r++) x.fillText(d.slice(r * per, r * per + per).join(" "), W / 2, 930 + r * 100);
    x.fillStyle = "#5E6E66"; x.font = "500 40px system-ui,sans-serif"; x.fillText("Points are just for fun. No prizes, no account.", W / 2, 1210);
    x.fillStyle = "#12211B"; x.font = "700 52px system-ui,sans-serif"; x.fillText("radar4life.com/game", W / 2, 1290);
    const blob: Blob | null = await new Promise(r => c.toBlob(r, "image/png"));
    const text = `Radar Catch ${today()}: ${score} points ${dots}\nradar4life.com/game`;
    try {
      const f = blob ? new File([blob], "radar-catch.png", { type: "image/png" }) : null;
      if (f && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text }); setShared("Shared"); return; }
      if (navigator.share) { await navigator.share({ text }); setShared("Shared"); return; }
      await navigator.clipboard.writeText(text); setShared("Result copied");
    } catch { /* cancelled */ }
  };

  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== "play") return;
    const G = g.current, S = G.size, cx = S / 2, R = S / 2 - 6, rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * S, py = ((e.clientY - rect.top) / rect.height) * S;
    const el = (performance.now() - G.t0) / 1000, sw = norm((el / G.rev) * Math.PI * 2);
    let hit: Blip | null = null, hd = 34, near = false;
    for (const b of G.blips) {
      if (b.caught) continue;
      const x = cx + Math.cos(b.ang) * b.r * R, y = cx + Math.sin(b.ang) * b.r * R, d = Math.hypot(px - x, py - y);
      if (d < hd) { hd = d; near = true; if (norm(sw - norm(b.ang)) / (Math.PI * 2) < G.lit) hit = b; }
    }
    if (hit) {
      const since = (norm(sw - norm(hit.ang)) / (Math.PI * 2)) * G.rev, perfect = since <= 0.09, good = since <= 0.26;
      hit.caught = true; const gain = (hit.pts + (perfect ? 5 : 0)) * G.combo; G.score += gain; G.combo = Math.min(G.combo + 1, 5); G.best = Math.max(G.best, G.combo);
      const hx = cx + Math.cos(hit.ang) * hit.r * R, hy = cx + Math.sin(hit.ang) * hit.r * R, now = performance.now(), col = colour(hit.it, hit.gold);
      G.flash.push({ x: hx, y: hy, t: now, txt: `${perfect ? "PERFECT " : hit.gold ? "GOLDEN " : ""}+${gain}`, gold: hit.gold });
      G.rings.push({ x: hx, y: hy, t: now, col: perfect ? "#fff" : col });
      for (let k = 0; k < (perfect || hit.gold ? 16 : good ? 12 : 10); k++) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 0.8; G.parts.push({ x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: now, col: k % 3 === 0 ? "#fff" : col }); }
      if (perfect) { G.white = now; G.perfects += 1; hit.perfect = true; setShake(k => k + 1); }
      beep(perfect || hit.gold ? 880 : 620);
      setScore(G.score); setCombo(G.combo); navigator.vibrate?.(18);
      if (G.blips.every(b => b.caught)) finish();
    } else if (near) {
      G.combo = Math.max(1, G.combo - 1); G.score = Math.max(0, G.score - 3); G.flash.push({ x: px, y: py, t: performance.now(), txt: "Too early", bad: true }); setCombo(G.combo); setScore(G.score); beep(180);
    }
  };

  const rank = rankOf(save.points), nxt = nextRank(save.points);
  const pct = nxt ? Math.round(((save.points - rank.at) / (nxt.at - rank.at)) * 100) : 100;
  const upTo = caught.reduce((s, b) => s + (b.it.savingPence > 0 ? b.it.savingPence : 0), 0);

  const stars = mode === "level" ? (res?.stars ?? 0) : caught.length >= g.current.blips.length * 0.75 ? 3 : caught.length >= g.current.blips.length * 0.45 ? 2 : caught.length > 0 ? 1 : 0;
  const near = mode === "level" && res && !res.passed ? (res.boss && !res.goldOk ? "You need the golden dot on boss levels." : `${res.need - caught.length} more offer${res.need - caught.length === 1 ? "" : "s"} and you pass.`) : mode === "level" && res && res.stars < 3 ? `${g.current.blips.length - caught.length} more for 3 stars.` : "";
  return (
    <div className={"game gmFull" + (phase === "play" ? " playing" : "")}>
      <div className="gmBg" aria-hidden="true"><i /><i /><i /></div>
      <button type="button" className="gmX" onClick={() => navigate("/")} aria-label="Close game">✕</button>

      {phase === "ready" && (
        <section className="gmTitle">
          <span className="gmGameTag">GAME</span>
          <h1 className="gmLogo"><span>RADAR</span><span>CATCH</span></h1>
          <p className="gmTag">Catch real offers near {loc.label}</p>
          <div className="gmStat"><div><b>{rank.name}</b><span>rank</span></div><div><b>{save.points}</b><span>points</span></div><div><b>{save.streak}</b><span>day streak</span></div></div>
          <div className="gmProg" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
          <span className="gmNext">{nxt ? `${nxt.at - save.points} points to ${nxt.name}` : "Top rank reached"}</span>
          <button type="button" className="gmPlayBtn" onClick={() => start("level", save.lvl)} disabled={busy}>{busy ? "LOADING…" : `PLAY LEVEL ${save.lvl}`}</button>
          <span className="gmDailyTag">{lvlCfg(save.lvl).boss ? "Boss level: catch the golden dot" : `Goal: catch ${lvlCfg(save.lvl).need} offers`}</span>
          <div className="gmBtns">
            <button type="button" className="gmGhost" onClick={() => setPhase("map")}>Level map</button>
            {save.daily?.day === today()
              ? <button type="button" className="gmGhost" onClick={() => start("practice")} disabled={busy}>Practice</button>
              : <button type="button" className="gmGhost gmDailyBtn" onClick={() => start("daily")} disabled={busy}>Daily sweep +bonus</button>}
          </div>
          {err && <p className="gmErr" role="alert">{err}</p>}
          <details className="gmHowTo"><summary>How to play</summary>
            <ol className="gmHow">
              <li>The beam sweeps round. Dots it just touched glow.</li>
              <li>Tap a glowing dot to catch it. Free 10, deals 6, ending today +5.</li>
              <li>Chain catches for up to x5. Tap right as the beam hits for PERFECT. The gold dot is worth 50. Too early costs 3 points and a combo step.</li>
            </ol>
          </details>
          <button type="button" className="gmSnd" onClick={toggleSound} aria-pressed={sound}>{sound ? "Sound on" : "Sound off"}</button>
          <p className="fine">Points are just for fun and have no cash value. They stay on this phone: no account, no tracking.</p>
        </section>
      )}

      {phase === "map" && (
        <section className="gmMap">
          <h2>Levels</h2>
          <p className="gmTag">{Object.values(save.stars).reduce((x, y) => x + y, 0)} stars collected</p>
          <div className="gmNodes">
            {Array.from({ length: Math.max(15, save.lvl + 5) }, (_, i) => i + 1).map(n => {
              const st = save.stars[n] ?? 0, open = n <= save.lvl, boss = n % 5 === 0;
              return (
                <button key={n} type="button" disabled={!open || busy} className={"gmNode" + (n === save.lvl ? " cur" : "") + (boss ? " boss" : "") + (open ? "" : " lock")} onClick={() => start("level", n)}>
                  <b>{open ? n : "·"}</b>
                  <span aria-label={`${st} stars`}>{[1, 2, 3].map(k => <i key={k} className={k <= st ? "on" : ""}>★</i>)}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="gmGhost" onClick={() => setPhase("ready")}>Back</button>
        </section>
      )}

      {phase === "count" && (
        <div className="gmCountWrap">
          {mode === "level" && <div className="gmGoal"><b>LEVEL {level}</b><span>{g.current.boss ? "BOSS · catch the golden dot" : `Catch ${g.current.need} of ${g.current.blips.length}`}</span></div>}
          <div className="gmCount" key={cd} aria-live="assertive">{cd}</div>
        </div>
      )}

      {phase === "play" && (
        <section className="gmPlay">
          <div className="gmTime" aria-hidden="true"><i style={{ width: (left / ROUND) * 100 + "%" }} className={left <= 10 ? "low" : ""} /></div>
          {mode === "level" && <div className="gmLvl">LEVEL {level} · catch {g.current.need}{g.current.boss ? " + golden dot" : ""}</div>}
          <div className="gmHud"><span className="gmSc" key={score}><small>SCORE</small><b>{score}</b></span><span className={"gmCombo c" + combo} key={"c" + combo}>COMBO x{combo}</span><span className="gmTm"><small>TIME</small><b>{left}</b></span></div>
          <div className="gmShake" key={shake}><canvas ref={cv} className="gmCv" onPointerDown={tap} role="img" aria-label="Radar. Tap glowing dots to catch offers." /></div>
          <div className="gmKey"><span><i style={{ background: "#19d38e" }} />Free</span><span><i style={{ background: "#ffb020" }} />Deal</span><span><i style={{ background: "#ff5a3c" }} />Clearance</span><span><i style={{ background: "#C6A15B" }} />Golden</span></div>
        </section>
      )}

      {phase === "done" && (
        <section className="gmResult">
          <span className="gmEyebrow">{mode === "level" ? (res?.passed ? `Level ${level} complete` : `Level ${level} · not yet`) : mode === "daily" ? "Daily sweep complete" : "Practice complete"}</span>
          <div className="gmStars" aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map(k => <i key={k} className={k <= stars ? "on" : ""} style={{ animationDelay: k * 0.25 + "s" }}>★</i>)}</div>
          <div className="gmBig"><b>{shown}</b><span>points{bonus ? ` · includes ${bonus} daily bonus` : ""}</span></div>
          {near && <p className="gmNear">{near}</p>}
          <p className="gmStats">{caught.length}/{g.current.blips.length} caught · Best combo x{bestCombo} · {perfects} Perfect</p>
          <p className="gmDots" aria-label="Your sweep">{dots}</p>
          <div className="gmBadge"><b>{rank.name}</b><div className="gmProg" aria-hidden="true"><i style={{ width: pct + "%" }} /></div><span>{nxt ? `${nxt.at - save.points} points to ${nxt.name}` : "Top rank reached"}</span></div>
          <p className="fine">{save.streak > 0 ? `${save.streak} day streak${save.shields ? ` · ${save.shields} Radar Shield${save.shields > 1 ? "s" : ""} ready` : ""}. ` : ""}{upTo > 0 ? `Your catches are worth up to £${(upTo / 100).toFixed(2)} in total.` : ""}</p>
          {mode === "level"
            ? <button type="button" className="gmPlayBtn" onClick={() => start("level", res?.passed ? level + 1 : level)} disabled={busy}>{busy ? "LOADING…" : res?.passed ? `NEXT: LEVEL ${level + 1}` : "TRY AGAIN"}</button>
            : <button type="button" className="gmPlayBtn" onClick={shareCard}>{shared || "SHARE RESULT"}</button>}
          <div className="gmBtns">{mode === "level" ? <button type="button" className="gmGhost" onClick={shareCard}>{shared || "Share"}</button> : <button type="button" className="gmGhost" onClick={() => start("practice")} disabled={busy}>Practice again</button>}<button type="button" className="gmGhost" onClick={() => setPhase("map")}>Level map</button></div>
          {caught.length > 0 && (
            <ul className="gmList">
              {caught.map(b => (
                <li key={b.it.id}>
                  <b>{b.it.title}</b>
                  <span>{b.it.placeName}{b.it.distanceMiles != null ? `, ${b.it.distanceMiles.toFixed(1)} mi` : ""}{b.it.valueLabel ? ` · ${b.it.valueLabel}` : ""}</span>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${b.it.lat},${b.it.lng}`} target="_blank" rel="noopener noreferrer">Directions ↗</a>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="gmGhost" onClick={() => navigate("/radar")}>See all offers</button>
          {err && <p className="gmErr" role="alert">{err}</p>}
          <p className="fine">Offers can change. Check the details with the place before you go. Points are just for fun. No prizes, no account.</p>
        </section>
      )}
    </div>
  );
}
