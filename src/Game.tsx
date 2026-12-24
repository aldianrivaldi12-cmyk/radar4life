import { useCallback, useEffect, useRef, useState } from "react";
import { fetchItems, navigate, type Item, type useLocation } from "./lib";

type Geo = ReturnType<typeof useLocation>;
type Blip = { it: Item; ang: number; r: number; caught: boolean; pts: number; gold?: boolean; perfect?: boolean; kind?: "time" | "run"; drift?: number };
type Save = { points: number; best: number; rounds: number; caught: number; streak: number; lastDay: string; shields: number; lvl: number; stars: Record<string, number>; daily?: { day: string; score: number; dots: string }; album?: Record<string, number>; missions?: { day: string; p: Record<string, number>; paid: string[] } };

const KEY = "r4l_game";
// Sticker album: every offer you catch adds to its category. 1, 5 and 20 catches earn a star each.
const ALBUM: [string, string][] = [["food", "🍽️"], ["supermarket", "🛒"], ["shopping", "🛍️"], ["fashion", "👗"], ["beauty", "💄"], ["home", "🏠"], ["tech", "💻"], ["travel", "✈️"], ["entertainment", "🎭"], ["tickets", "🎟️"], ["family", "👨‍👩‍👧"], ["fuel", "⛽"], ["services", "🔧"], ["bills", "💡"], ["community", "🤝"], ["freebies", "🎁"]];
// Daily missions: three small goals a day, the same for everyone, picked from the date. Progress lives on the phone only.
const MISSIONS: { id: string; text: (n: number) => string; n: number[]; max?: boolean }[] = [
  { id: "catch", text: n => `Catch ${n} offers`, n: [15, 25, 40] },
  { id: "perfect", text: n => `Land ${n} Perfect catches`, n: [2, 4, 6] },
  { id: "combo", text: n => `Reach combo x${n}`, n: [3, 4, 5], max: true },
  { id: "gold", text: n => `Catch ${n} golden dot${n > 1 ? "s" : ""}`, n: [1, 2] },
  { id: "rounds", text: n => `Play ${n} rounds`, n: [2, 3, 4] },
];
const MISSION_PTS = 30, MISSION_ALL = 50;
function dayMissions(day: string) {
  const r = rng(seedOf(`${day}|missions`)), pool = [...MISSIONS], out: { id: string; text: string; n: number; max?: boolean }[] = [];
  while (out.length < 3 && pool.length) { const m = pool.splice(Math.floor(r() * pool.length), 1)[0]; const n = m.n[Math.floor(r() * m.n.length)]; out.push({ id: m.id, text: m.text(n), n, max: m.max }); }
  return out;
}
const tierOf = (n: number) => (n >= 20 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0);
const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const ROUND = 45;          // seconds
// Level difficulty: the beam gets faster, dots stay lit for less time, boards get bigger.
const lvlCfg = (n: number) => {
  const boss = n % 5 === 0, t = Math.min(n - 1, 40);
  const dots = Math.min(9 + Math.floor(t / 3), 14);
  const rev = Math.max(1.8, 3.0 - t * 0.04 - (boss ? 0.3 : 0)), lit = Math.max(0.3, 0.4 - t * 0.004 - (boss ? 0.04 : 0));
  const need = Math.max(3, Math.ceil(dots * Math.min(0.9, 0.55 + t * 0.012)));
  const K = ["reverse", "fog", "decoy", "twin"] as const;
  const kind = boss ? "twin" : n <= 2 ? "classic" : K[(n - 3) % 4];
  const dir = kind === "reverse" || (n >= 16 && n % 4 === 0 && !boss) ? -1 : 1;
  const fog = kind === "fog" || (n >= 16 && n % 2 === 0) || n === THRONE;
  const decoy = kind === "decoy" || n === THRONE || (boss && n >= 15);
  const twin = kind === "twin" || n === THRONE;
  const rules = [dir < 0 && "Reverse beam", fog && "Fog: dots only show when lit", decoy && "Grey × are spoiled: avoid them", twin && "Twin beams"].filter(Boolean).join(" · ") || "Classic sweep";
  return { boss, dots, rev, lit, need, dir, fog, decoy, twin, rules };
};
const EMPTY: Save = { points: 0, best: 0, rounds: 0, caught: 0, streak: 0, lastDay: "", shields: 0, lvl: 1, stars: {} };
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const yesterday = () => new Date(Date.now() - 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const load = (): Save => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return EMPTY; } };
const store = (s: Save) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
// The climb: every level is a step on the ladder to the throne, and every step is a title.
const TITLES = ["Peasant", "Hunter", "Squire", "Knight", "Champion", "Guard", "Captain", "Baron", "Viscount", "Earl", "Advisor", "Marquess", "Duke", "Chancellor", "Grand Duke", "Heir", "Prince", "Regent", "Crown Prince", "Archduke", "Lord Protector", "High King", "Emperor", "Sovereign", "The Throne"];
const THRONE = TITLES.length;
const titleOf = (n: number) => (n > THRONE ? "Eternal Ruler" : TITLES[Math.max(1, n) - 1]);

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
const colour = (i: Item, gold?: boolean, kind?: string) => kind === "time" ? "#4db8ff" : kind === "run" ? "#ff5ad1" : gold ? "#C6A15B" : (i.type === "free" ? "#19d38e" : i.type === "clearance" ? "#ff5a3c" : "#ffb020");
const WORLDS = [
  { name: "The Village", c: ["#5fd18a", "#2f8f5b", "#1a4d3a"] }, { name: "Castle Gate", c: ["#8fb0d9", "#4a6a9e", "#232f52"] }, { name: "The Court", c: ["#c58cff", "#7a3fb0", "#341a5c"] },
  { name: "The Palace", c: ["#ffd27a", "#d1862e", "#6e2f1c"] }, { name: "The Throne Room", c: ["#ffe38f", "#b8862a", "#2a1544"] },
];
const worldOf = (lv: number) => WORLDS[Math.min(WORLDS.length - 1, Math.floor((Math.max(1, lv) - 1) / 5))];
// How a beam sees a dot: the fraction of a turn since a beam passed it (the closest of two beams when twin).
const sinceFrac = (G: { sw: number; dir: number; twin: boolean }, a: number) => {
  const f = (b: number) => (G.dir === 1 ? norm(b - a) : norm(a - b)) / (Math.PI * 2);
  return G.twin ? Math.min(f(G.sw), f(G.sw + Math.PI)) : f(G.sw);
};
const POWERS = ["slow", "magnet", "bomb"] as const;
type Power = (typeof POWERS)[number];
const POWER_TXT: Record<Power, [string, string]> = { slow: ["Slow-mo", "Beam slows for 6 seconds"], magnet: ["Magnet", "Bigger tap area for 6 seconds"], bomb: ["Bomb", "Catches every lit dot now"] };

function Mascot({ mood = "idle", size = 80 }: { mood?: "idle" | "happy" | "oops" | "fire"; size?: number }) {
  const mouth = mood === "oops" ? "M38 66 Q50 58 62 66" : mood === "idle" ? "M40 62 Q50 68 60 62" : "M36 60 Q50 76 64 60";
  return (
    <svg className={"mascot m-" + mood} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Blip, the radar mascot">
      <defs><linearGradient id="mb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#bff5df" /></linearGradient></defs>
      <path className="mSweep" d="M50 50 L50 6 A44 44 0 0 1 88 28 Z" fill="rgba(25,211,142,.35)" />
      <circle cx="50" cy="52" r="40" fill="url(#mb)" stroke="#0a5f4f" strokeWidth="4" />
      <circle cx="50" cy="52" r="26" fill="none" stroke="rgba(10,95,79,.18)" strokeWidth="2" />
      <g className="mEyes"><circle cx="37" cy="46" r="7" fill="#0a2a33" /><circle cx="63" cy="46" r="7" fill="#0a2a33" /><circle cx="39" cy="44" r="2.4" fill="#fff" /><circle cx="65" cy="44" r="2.4" fill="#fff" /></g>
      <path d={mouth} fill={mood === "idle" || mood === "oops" ? "none" : "#0a2a33"} stroke="#0a2a33" strokeWidth="3.5" strokeLinecap="round" />
      {mood === "fire" && <path d="M50 4 q8 10 0 18 q-8 -8 0 -18z" fill="#ffb020" />}
      <circle cx="50" cy="92" r="4" fill="#0a5f4f" opacity=".5" />
    </svg>
  );
}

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

// A second game: swipe real offers right if they are free, left if they are not. Different from the radar, quick to learn.
function CardsMode({ loc, onExit }: { loc: { lat: number; lng: number }; onExit: () => void }) {
  const [deck, setDeck] = useState<Item[] | null>(null);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [right, setRight] = useState(0);
  const [left, setLeft] = useState(30);
  const [dx, setDx] = useState(0);
  const [fly, setFly] = useState(0);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState("");
  const x0 = useRef<number | null>(null);
  const saved = useRef(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "12" });
        if (items.length < 12) items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "40" });
        const ok = items.filter(x => !x.online && x.title && x.placeName), r = Math.random;
        const free = shuffle(ok.filter(x => x.type === "free"), r), paid = shuffle(ok.filter(x => x.type !== "free"), r), mix: Item[] = [];
        for (let k = 0; k < 40 && (free.length || paid.length); k++) { const f = free.shift(), p = paid.shift(); if (r() < 0.5) { if (f) mix.push(f); if (p) mix.push(p); } else { if (p) mix.push(p); if (f) mix.push(f); } }
        if (!live) return;
        if (mix.length < 6) setErr("Not enough offers near you yet. Try another postcode on the home page."); else setDeck(mix.slice(0, 40));
      } catch { if (live) setErr("Could not load offers. Check your connection and try again."); }
    })();
    return () => { live = false; };
  }, [loc.lat, loc.lng]);
  useEffect(() => {
    if (!deck || over) return;
    const t = window.setInterval(() => setLeft(v => { if (v <= 1) { window.clearInterval(t); setOver(true); return 0; } return v - 1; }), 1000);
    return () => window.clearInterval(t);
  }, [deck, over]);
  useEffect(() => {
    if (!over || saved.current) return; saved.current = true;
    const s = load(); s.points += score; store(s);
  }, [over, score]);
  const cur = deck ? deck[i % deck.length] : null;
  const answer = (sayFree: boolean) => {
    if (!cur || over) return;
    const isFree = cur.type === "free", ok = sayFree === isFree;
    setFly(sayFree ? 1 : -1); setDx(0);
    if (ok) { const k = Math.min(5, streak + 1); setScore(v => v + 10 * k); setStreak(k === 5 ? 5 : streak + 1); setBest(b => Math.max(b, streak + 1)); setRight(v => v + 1); setMsg({ t: `Yes! ${isFree ? "Free" : cur.valueLabel || "Not free"} · +${10 * k}`, ok: true }); navigator.vibrate?.(15); }
    else { setScore(v => Math.max(0, v - 5)); setStreak(0); setMsg({ t: `Nope: ${isFree ? "it is free" : cur.valueLabel || "it is not free"} · -5`, ok: false }); navigator.vibrate?.(40); }
    window.setTimeout(() => { setFly(0); setI(v => v + 1); }, 160);
  };
  const down = (e: React.PointerEvent) => { x0.current = e.clientX; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } };
  const move = (e: React.PointerEvent) => { if (x0.current != null) setDx(e.clientX - x0.current); };
  const up = () => { const d = dx; x0.current = null; if (d > 70) answer(true); else if (d < -70) answer(false); else setDx(0); };
  if (err) return <section className="gcWrap"><p className="gmErr" role="alert">{err}</p><button type="button" className="gmGhost" onClick={onExit}>Back</button></section>;
  if (!deck) return <section className="gcWrap"><p className="gmTag">Loading offers…</p></section>;
  if (over) return (
    <section className="gcWrap gmResult">
      <Mascot mood="happy" size={84} />
      <span className="gmEyebrow">Free or Not? complete</span>
      <div className="gmBig"><b>{score}</b><span>points</span></div>
      <p className="gmStats">{right} right · best streak {best}</p>
      <button type="button" className="gmPlayBtn" onClick={() => { saved.current = false; setI(0); setScore(0); setStreak(0); setBest(0); setRight(0); setLeft(30); setMsg(null); setOver(false); }}>PLAY AGAIN</button>
      <button type="button" className="gmGhost" onClick={onExit}>Back to Radar Catch</button>
      <p className="fine">Points are just for fun. No prizes, no account.</p>
    </section>
  );
  const rot = (fly ? fly * 22 : dx / 14), tx = fly ? fly * 420 : dx;
  return (
    <section className="gcWrap" aria-label="Free or Not? swipe game">
      <div className="gmTime" aria-hidden="true"><i style={{ width: (left / 30) * 100 + "%" }} className={left <= 8 ? "low" : ""} /></div>
      <div className="gmHud"><span className="gmSc"><small>SCORE</small><b>{score}</b></span><span className={"gmCombo c" + Math.min(5, streak || 1)}>STREAK x{Math.max(1, Math.min(5, streak + 1))}</span><span className="gmTm"><small>TIME</small><b>{left}</b></span></div>
      <p className="gcAsk">Swipe right if it is <b>FREE</b>, left if it costs money</p>
      <div className="gcStage">
        <span className="gcHintL" style={{ opacity: Math.min(1, Math.max(0, -dx / 90)) }}>NOT FREE</span>
        <span className="gcHintR" style={{ opacity: Math.min(1, Math.max(0, dx / 90)) }}>FREE</span>
        {cur && (
          <div key={i} className="gcCard" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ transform: `translateX(${tx}px) rotate(${rot}deg)`, transition: x0.current == null ? "transform .16s ease-out" : "none", opacity: fly ? 0.2 : 1 }}>
            <small>{cur.category || "Offer"}</small>
            <b>{cur.title}</b>
            <span>{cur.placeName}{cur.distanceMiles != null ? ` · ${cur.distanceMiles.toFixed(1)} mi` : ""}</span>
          </div>
        )}
      </div>
      <p className={"gcMsg " + (msg ? (msg.ok ? "ok" : "bad") : "")} aria-live="polite">{msg?.t ?? " "}</p>
      <div className="gmBtns"><button type="button" className="gmGhost" onClick={() => answer(false)}>← Not free</button><button type="button" className="gmGhost gcYes" onClick={() => answer(true)}>Free →</button></div>
      <button type="button" className="gmGhost" onClick={onExit}>Quit</button>
    </section>
  );
}

export function GamePage({ geo }: { geo: Geo }) {
  const { loc } = geo;
  const [save, setSave] = useState<Save>(load);
  const [phase, setPhase] = useState<"ready" | "map" | "count" | "play" | "done" | "cards">("ready");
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
  const [newStk, setNewStk] = useState<string[]>([]);
  const [mDone, setMDone] = useState<string[]>([]);
  const todayMis = dayMissions(today()), misP = save.missions?.day === today() ? save.missions : { day: "", p: {} as Record<string, number>, paid: [] as string[] };
  const beat = (() => { try { return Math.max(0, Math.min(1e6, Math.floor(Number(new URLSearchParams(window.location.search).get("beat"))) || 0)); } catch { return 0; } })();
  const ac = useRef<AudioContext | null>(null);
  const [power, setPower] = useState<Power | null>(null);
  const [mood, setMood] = useState<"idle" | "happy" | "oops" | "fire">("idle");
  const [fx, setFx] = useState("");
  const [frenzy, setFrenzy] = useState(false);
  const moodT = useRef(0);
  const shk = useRef<HTMLDivElement>(null);
  // Restart the shake animation without remounting the canvas (a remount blanks the radar).
  useEffect(() => { const e = shk.current; if (!e || !shake) return; e.classList.remove("shk"); void e.offsetWidth; e.classList.add("shk"); }, [shake]);
  const musicT = useRef(0);
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef({ blips: [] as Blip[], t0: 0, score: 0, combo: 1, best: 1, rev: 3.2, lit: 0.5, need: 3, boss: false, sw: 0, last: 0, slowUntil: 0, magUntil: 0, catches: 0, base: 0, wave: 1, dir: 1, twin: false, fog: false, decoys: [] as { ang: number; r: number; hit: boolean }[], flash: [] as { x: number; y: number; t: number; txt: string; bad?: boolean; gold?: boolean }[], parts: [] as { x: number; y: number; vx: number; vy: number; t: number; col: string }[], rings: [] as { x: number; y: number; t: number; col: string }[], white: 0, perfects: 0, size: 320, extra: 0, extras: [] as Blip[], frenzyUntil: 0, frenzyReady: 0, litBase: 0.5, spawned: 0, trail: [] as { x: number; y: number; t: number }[], slashN: 0, down: false });
  const raf = useRef(0);

  const start = useCallback(async (m: "level" | "daily" | "practice" = "level", lv?: number) => {
    setBusy(true); setErr("");
    try {
      let items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "12" });
      const L = lv ?? level, cfg = lvlCfg(L), seed = m === "daily" ? `${today()}|${loc.label}` : m === "level" ? `L${L}|${loc.label}` : undefined, cnt = m === "level" ? cfg.dots : 12; let blips = pick(items, loc, seed, cnt);
      if (blips.length < 5) { items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "40" }); blips = pick(items, loc, seed, cnt); }
      if (blips.length < 3) { setErr("Not enough offers near you for a round yet. Try another postcode on the home page."); setBusy(false); return; }
      g.current = { blips, rev: m === "level" ? cfg.rev : 3.2, lit: m === "level" ? cfg.lit : 0.5, need: m === "level" ? Math.min(cfg.need, blips.length) : 0, boss: m === "level" && cfg.boss, sw: 0, last: 0, slowUntil: 0, magUntil: 0, catches: 0, base: blips.length, wave: 1, dir: m === "level" ? cfg.dir : 1, twin: m === "level" && cfg.twin, fog: m === "level" && cfg.fog, decoys: m === "level" && cfg.decoy ? Array.from({ length: Math.max(2, Math.round(cfg.dots * 0.3)) }, (_, k) => { const rr = rng(seedOf(`${seed}|d${k}`)); return { ang: rr() * Math.PI * 2, r: 0.3 + rr() * 0.58, hit: false }; }) : [], t0: performance.now(), score: 0, combo: 1, best: 1, flash: [], parts: [], rings: [], white: 0, perfects: 0, size: g.current.size, extra: 0, extras: [], frenzyUntil: 0, frenzyReady: 0, litBase: m === "level" ? cfg.lit : 0.5, spawned: 0, trail: [], slashN: 0, down: false };
      if ((m === "level" && L >= 4) || m === "daily") { const rr = rng(seedOf(`${seed}|run`)); g.current.extras = [0, 1].map(k => ({ it: blips[k % blips.length].it, ang: rr() * Math.PI * 2, r: 0.3 + rr() * 0.55, caught: false, pts: 15, kind: "run" as const, drift: (k ? -1 : 1) * (0.3 + rr() * 0.2) })); }
      setFrenzy(false); setMode(m); setLevel(L); setRes(null); setShared(""); setPower(null); setMood("idle");
      setScore(0); setCombo(1); setLeft(ROUND); setCaught([]); setBestCombo(1); setBonus(0); setCd(3); setPhase("count");
    } catch { setErr("Could not load offers. Check your connection and try again."); }
    setBusy(false);
  }, [loc, level]);

  useEffect(() => {
    if (phase !== "count") return;
    tone(cd > 1 ? 440 : 660, 0.15);
    const t = setTimeout(() => { if (cd > 1) setCd(cd - 1); else { g.current.t0 = performance.now(); g.current.last = 0; setPhase("play"); } }, 800);
    return () => clearTimeout(t);
  }, [phase, cd]);
  useEffect(() => {
    if (phase !== "done") return;
    const t0 = performance.now(); let r = 0;
    const f = (n: number) => { const k = Math.min(1, (n - t0) / 900); setShown(Math.round(score * (1 - (1 - k) ** 3))); if (k < 1) r = requestAnimationFrame(f); };
    r = requestAnimationFrame(f); return () => cancelAnimationFrame(r);
  }, [phase, score]);

  useEffect(() => { if (phase === "map") window.setTimeout(() => document.querySelector(".gmNode2.cur")?.scrollIntoView({ block: "center" }), 60); }, [phase]);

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
      const stars = !passed ? 0 : n >= G.base + Math.ceil(G.base / 2) ? 3 : n >= G.base ? 2 : 1;
      const prev = s.stars[level] ?? 0; if (stars > prev) s.stars = { ...s.stars, [level]: stars };
      if (passed && level >= s.lvl) s.lvl = level + 1;
      rs = { passed, stars, need: G.need, boss: G.boss, goldOk, newStars: stars > prev };
    }
    const alb = { ...(s.album ?? {}) }, fresh: string[] = [];
    for (const x of got) { const c = x.it.category; if (!c) continue; const before = tierOf(alb[c] ?? 0); alb[c] = (alb[c] ?? 0) + 1; if (tierOf(alb[c]) > before) { const e = ALBUM.find(a => a[0] === c), lab = `${e ? e[1] : "⭐"} ${cap1(c)} ${"★".repeat(tierOf(alb[c]))}`, k = fresh.findIndex(f => f.includes(` ${cap1(c)} `)); if (k >= 0) fresh[k] = lab; else fresh.push(lab); } }
    s.album = alb; setNewStk(fresh);
    const G2 = g.current, ms = dayMissions(day), mp = s.missions?.day === day ? { day, p: { ...s.missions.p }, paid: [...s.missions.paid] } : { day, p: {} as Record<string, number>, paid: [] as string[] };
    const gain: Record<string, number> = { catch: got.length, perfect: G2.perfects, combo: G2.best, gold: got.filter(x => x.gold).length, rounds: 1 };
    let mpts = 0; const mnow: string[] = [];
    for (const m of ms) {
      mp.p[m.id] = m.max ? Math.max(mp.p[m.id] ?? 0, gain[m.id] ?? 0) : (mp.p[m.id] ?? 0) + (gain[m.id] ?? 0);
      if (mp.p[m.id] >= m.n && !mp.paid.includes(m.id)) { mp.paid.push(m.id); mpts += MISSION_PTS; mnow.push(`${m.text} +${MISSION_PTS}`); }
    }
    if (ms.every(m => mp.paid.includes(m.id)) && !mp.paid.includes("all")) { mp.paid.push("all"); mpts += MISSION_ALL; mnow.push(`All 3 missions +${MISSION_ALL}`); }
    s.missions = mp; setMDone(mnow);
    setRes(rs);
    s.points += g.current.score + b + mpts; s.best = Math.max(s.best, g.current.score); s.rounds += 1; s.caught += got.length;
    store(s); setSave(s); setBonus(b); setCaught(got); setScore(g.current.score + b); setBestCombo(g.current.best); setPhase("done");
  }, [mode, level]);

  // draw + time loop
  useEffect(() => {
    if (phase !== "play") return;
    const c = cv.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const fit = () => {
      const w = Math.max(220, Math.min(c.parentElement?.clientWidth ?? 320, 460, window.innerHeight - 330)), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      c.style.width = c.style.height = w + "px"; c.width = c.height = Math.round(w * dpr); g.current.size = w; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit(); window.addEventListener("resize", fit);
    const frame = (now: number) => {
      const G = g.current, S = G.size, cx = S / 2, R = S / 2 - 6, el = (now - G.t0) / 1000;
      const total = ROUND + G.extra;
      if (el >= total) { finish(); return; }
      setLeft(Math.max(0, Math.ceil(total - el)));
      G.lit = G.litBase * (now < G.frenzyUntil ? 1.8 : 1);
      for (const [k, at] of [12, 28].entries()) if (G.spawned <= k && el > at) { G.spawned = k + 1; const r2 = Math.random; G.extras.push({ it: G.blips[0].it, ang: r2() * Math.PI * 2, r: 0.25 + r2() * 0.6, caught: false, pts: 0, kind: "time" }); G.flash.push({ x: S / 2, y: S / 2, t: now, txt: "BONUS TIME ⏱", gold: true }); }
      const dt = G.last ? Math.min(0.1, (now - G.last) / 1000) : 0; G.last = now;
      G.sw = norm(G.sw + (G.dir * dt * Math.PI * 2) / (G.rev * (now < G.slowUntil ? 1.7 : 1))); const sw = G.sw;
      ctx.clearRect(0, 0, S, S);
      const bg = ctx.createRadialGradient(cx, cx, 4, cx, cx, R); bg.addColorStop(0, "#10343f"); bg.addColorStop(0.6, "#08202b"); bg.addColorStop(1, "#040d15");
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.clip();
      ctx.strokeStyle = "rgba(25,211,142,.2)"; ctx.lineWidth = 1;
      for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(cx, cx, (R * k) / 4, 0, 7); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - R, cx); ctx.lineTo(cx + R, cx); ctx.moveTo(cx, cx - R); ctx.lineTo(cx, cx + R); ctx.stroke();
      ctx.strokeStyle = "rgba(25,211,142,.07)"; for (let k = 1; k < 4; k++) { const d = (R * k) / 4; ctx.beginPath(); ctx.moveTo(cx - R, cx - d); ctx.lineTo(cx + R, cx - d); ctx.moveTo(cx - R, cx + d); ctx.lineTo(cx + R, cx + d); ctx.moveTo(cx - d, cx - R); ctx.lineTo(cx - d, cx + R); ctx.moveTo(cx + d, cx - R); ctx.lineTo(cx + d, cx + R); ctx.stroke(); }
      const pulse = ((now / 2600) % 1); ctx.strokeStyle = `rgba(120,255,200,${0.16 * (1 - pulse)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cx, R * pulse, 0, 7); ctx.stroke();
      ctx.restore();
      ctx.globalCompositeOperation = "lighter";
      // sweep wedge
      for (const ba of G.twin ? [sw, sw + Math.PI] : [sw]) {
        const wedge = ctx.createConicGradient(G.dir === 1 ? ba - 1.1 : ba, cx, cx);
        if (G.dir === 1) { wedge.addColorStop(0, "rgba(25,211,142,0)"); wedge.addColorStop(0.17, "rgba(25,211,142,.5)"); wedge.addColorStop(0.175, "rgba(25,211,142,0)"); }
        else { wedge.addColorStop(0, "rgba(25,211,142,.38)"); wedge.addColorStop(0.17, "rgba(25,211,142,0)"); }
        ctx.fillStyle = wedge; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.fill();
        const ex = cx + Math.cos(ba) * R, ey = cx + Math.sin(ba) * R, lg = ctx.createLinearGradient(cx, cx, ex, ey); lg.addColorStop(0, "rgba(120,255,200,.2)"); lg.addColorStop(1, "rgba(190,255,230,1)");
        ctx.strokeStyle = "rgba(90,255,190,.25)"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx, cx); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = lg; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(cx, cx); ctx.lineTo(ex, ey); ctx.stroke();
      }
      // you
      { const yg = ctx.createRadialGradient(cx, cx, 0, cx, cx, 16); yg.addColorStop(0, "rgba(255,255,255,.9)"); yg.addColorStop(1, "rgba(25,211,142,0)"); ctx.fillStyle = yg; ctx.beginPath(); ctx.arc(cx, cx, 16, 0, 7); ctx.fill(); }
      for (const b of G.blips) {
        if (b.caught) continue;
        const a = norm(b.ang), since = sinceFrac(G, a), lit = since < G.lit;
        const x = cx + Math.cos(b.ang) * b.r * R, y = cx + Math.sin(b.ang) * b.r * R, col = colour(b.it, b.gold);
        if (lit) {
          const k = 1 - since / G.lit, rr = 30 + 10 * k, gl = ctx.createRadialGradient(x, y, 0, x, y, rr);
          gl.addColorStop(0, col); gl.addColorStop(0.28, col); gl.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 0.3 + 0.7 * k; ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
          ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 * k; ctx.beginPath(); ctx.arc(x, y, 14 + 10 * (1 - k), 0, 7); ctx.stroke();
          ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
        } else if (!G.fog) { ctx.globalAlpha = 0.28 + 0.12 * Math.sin(now / 400 + b.ang * 5); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      }
      for (const e of G.extras) {
        if (e.caught) continue;
        e.ang = norm(e.ang + (e.drift ?? 0) * dt);
        const since = sinceFrac(G, e.ang), lit = since < G.lit, x = cx + Math.cos(e.ang) * e.r * R, y = cx + Math.sin(e.ang) * e.r * R, col = colour(e.it, false, e.kind);
        if (lit) {
          const k = 1 - since / G.lit; ctx.globalAlpha = 0.3 + 0.7 * k; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 13 + 4 * k, 0, 7); ctx.fill();
          ctx.globalAlpha = 0.2 * k; ctx.beginPath(); ctx.arc(x, y, 28 + 8 * k, 0, 7); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = "#04261a"; ctx.font = "900 11px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.fillText(e.kind === "time" ? "+3s" : "+15", x, y + 4);
        } else if (!G.fog) { ctx.globalAlpha = 0.45; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      }
      G.trail = G.trail.filter(q => now - q.t < 260);
      if (G.trail.length > 1) { for (let i = 1; i < G.trail.length; i++) { const a = G.trail[i - 1], b = G.trail[i], k = 1 - (now - b.t) / 260; ctx.globalAlpha = Math.max(0, k); ctx.strokeStyle = "#eafff6"; ctx.lineWidth = 2 + 6 * k; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } ctx.globalAlpha = 1; }
      if (now < G.frenzyUntil) { ctx.strokeStyle = "#ffd467"; ctx.lineWidth = 5; ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now / 90); ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      for (const d of G.decoys) {
        if (d.hit) continue;
        const since = sinceFrac(G, norm(d.ang)); if (since >= G.lit) { if (!G.fog) { ctx.globalAlpha = 0.3; ctx.fillStyle = "#9aa7ad"; ctx.beginPath(); ctx.arc(cx + Math.cos(d.ang) * d.r * R, cx + Math.sin(d.ang) * d.r * R, 4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } continue; }
        const x = cx + Math.cos(d.ang) * d.r * R, y = cx + Math.sin(d.ang) * d.r * R, k = 1 - since / G.lit;
        ctx.globalAlpha = 0.35 + 0.65 * k; ctx.fillStyle = "#6c7a80"; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill();
        ctx.strokeStyle = "#ff8a73"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke(); ctx.globalAlpha = 1;
      }
      // shockwave rings and particles
      G.rings = G.rings.filter(r => now - r.t < 500);
      for (const r of G.rings) { const k = (now - r.t) / 500; ctx.globalAlpha = 0.8 * (1 - k); ctx.strokeStyle = r.col; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(r.x, r.y, 10 + 46 * k, 0, 7); ctx.stroke(); }
      G.parts = G.parts.filter(q => now - q.t < 700);
      for (const q of G.parts) { const k = (now - q.t) / 700; ctx.globalAlpha = 1 - k; ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x + q.vx * k * 46, q.y + q.vy * k * 46 + 10 * k * k, 3 * (1 - k) + 0.6, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (G.white > 0 && now - G.white < 180) { ctx.globalAlpha = 0.35 * (1 - (now - G.white) / 180); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      if (G.combo >= 5) { ctx.strokeStyle = "#C6A15B"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cx, R, 0, 7); ctx.stroke(); }
      G.flash = G.flash.filter(f => now - f.t < 800);
      ctx.font = "900 17px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(2,12,18,.85)";
      for (const f of G.flash) { const k = (now - f.t) / 800, sc = 1 + 0.25 * Math.max(0, 1 - k * 5); ctx.globalAlpha = 1 - k * k; ctx.fillStyle = f.bad ? "#ff8a73" : f.gold ? "#ffd467" : "#fff"; ctx.font = `900 ${Math.round(17 * sc)}px system-ui,sans-serif`; ctx.strokeText(f.txt, f.x, f.y - 14 - 30 * k); ctx.fillText(f.txt, f.x, f.y - 14 - 30 * k); }
      ctx.globalAlpha = 1;
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf.current); window.removeEventListener("resize", fit); };
  }, [phase, finish]);

  const tone = (f: number, d = 0.16, type: OscillatorType = "sine", vol = 0.08, when = 0) => {
    if (!sound || !ac.current) return;
    try { const a = ac.current, o = a.createOscillator(), v = a.createGain(), t = a.currentTime + when; o.frequency.value = f; o.type = type; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v); v.connect(a.destination); o.start(t); o.stop(t + d + 0.02); } catch { /* no audio */ }
  };
  const toggleSound = () => { if (!sound && !ac.current) { try { ac.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); } catch { /* none */ } } setSound(v => !v); };
  const moodFor = (m: "happy" | "oops" | "fire", ms = 700) => { setMood(m); window.clearTimeout(moodT.current); moodT.current = window.setTimeout(() => setMood("idle"), ms); };
  // Short looping tune while playing, only if the player turned sound on. It speeds up a little with the level.
  useEffect(() => {
    if (phase !== "play" || !sound) return;
    const notes = [0, 3, 5, 7, 10, 7, 5, 3], root = 261.6 * (1 + (Math.floor((level - 1) / 5) % 5) * 0.12); let i = 0;
    musicT.current = window.setInterval(() => { tone(root * 2 ** (notes[i % 8] / 12), 0.2, "triangle", 0.035); if (i % 8 === 0) tone(root / 2, 0.4, "sine", 0.05); i++; }, Math.max(150, 230 - level * 3));
    return () => window.clearInterval(musicT.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sound, level]);
  useEffect(() => { if (phase === "done" && res?.passed) { [523, 659, 784, 1046].forEach((f, k) => tone(f, 0.25, "triangle", 0.07, k * 0.12)); } else if (phase === "done") tone(220, 0.4, "sine", 0.06); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  const challenge = async () => {
    const url = `https://radar4life.com/game?beat=${score}`, text = `I scored ${score} on Radar Catch. Can you beat it? Free, no account.`;
    try {
      if (navigator.share) { await navigator.share({ text, url }); setShared("Shared"); return; }
      await navigator.clipboard.writeText(`${text} ${url}`); setShared("Link copied");
    } catch { /* cancelled */ }
  };
  const shareCard = async () => {
    const W = 1080, c = document.createElement("canvas"); c.width = W; c.height = 1350; const x = c.getContext("2d"); if (!x) return;
    x.fillStyle = "#F7F5EF"; x.fillRect(0, 0, W, 1350);
    x.fillStyle = "#12211B"; x.textAlign = "center";
    x.font = "600 44px Georgia,serif"; x.fillText("RADAR CATCH · DAILY SWEEP", W / 2, 150);
    x.font = "700 340px Georgia,serif"; x.fillText(String(score), W / 2, 560);
    x.fillStyle = "#0B7A55"; x.font = "600 64px Georgia,serif"; x.fillText(titleOf(save.lvl), W / 2, 680);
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

  const catchBlip = (hit: Blip, perfect: boolean, good: boolean) => {
    const G = g.current, S = G.size, cx = S / 2, R = S / 2 - 6;
    hit.caught = true; const fz = performance.now() < G.frenzyUntil ? 2 : 1, gain = (hit.pts + (perfect ? 5 : 0)) * G.combo * fz; G.score += gain;
    if (hit.kind === "time") { G.extra += 3; G.flash.push({ x: cx, y: cx - 30, t: performance.now(), txt: "+3 SECONDS", gold: true }); tone(988, 0.2, "triangle", 0.08); } const before = G.combo; G.combo = Math.min(G.combo + 1, 5); G.best = Math.max(G.best, G.combo);
    const hx = cx + Math.cos(hit.ang) * hit.r * R, hy = cx + Math.sin(hit.ang) * hit.r * R, now = performance.now(), col = colour(hit.it, hit.gold, hit.kind);
    G.flash.push({ x: hx, y: hy, t: now, txt: `${perfect ? "PERFECT " : hit.gold ? "GOLDEN " : ""}+${gain}`, gold: hit.gold });
    G.rings.push({ x: hx, y: hy, t: now, col: perfect ? "#fff" : col });
    for (let k = 0; k < (perfect || hit.gold ? 22 : good ? 16 : 12); k++) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 0.9; G.parts.push({ x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: now, col: k % 3 === 0 ? "#fff" : col }); }
    if (perfect) { G.white = now; G.perfects += 1; hit.perfect = true; setShake(k => k + 1); }
    tone(520 * 2 ** (before / 12 * 2), 0.14, "triangle", 0.09); if (perfect || hit.gold) tone(1040, 0.2, "sine", 0.06, 0.06);
    if (G.combo === 5 && before < 5) { G.flash.push({ x: cx, y: cx, t: now, txt: "ON FIRE!", gold: true }); G.white = now; setFx("fire"); window.setTimeout(() => setFx(""), 900); moodFor("fire", 1400); [784, 988, 1175].forEach((f, k) => tone(f, 0.2, "triangle", 0.07, k * 0.07)); } else moodFor("happy", 600);
    G.catches += 1;
    if (G.combo === 5 && now > G.frenzyReady) { G.frenzyUntil = now + 6000; G.frenzyReady = now + 16000; G.flash.push({ x: cx, y: cx + 70, t: now, txt: "FRENZY: DOUBLE POINTS", gold: true }); setFrenzy(true); window.setTimeout(() => setFrenzy(false), 6000); [523, 784, 1046, 1568].forEach((f, k) => tone(f, 0.18, "square", 0.05, k * 0.06)); }
    if (G.catches % 4 === 0) { const pw = POWERS[(G.catches / 4 - 1) % 3]; setPower(p => p ?? pw); G.flash.push({ x: cx, y: cx + 40, t: now, txt: "POWER-UP!", gold: true }); tone(880, 0.25, "square", 0.05); }
    setScore(G.score); setCombo(G.combo); navigator.vibrate?.(18);
    if (G.blips.every(b => b.caught)) {
      // Cleared the board early: a faster wave keeps the round going until the clock runs out.
      G.wave += 1; G.rev = Math.max(1.5, G.rev * 0.88); G.flash.push({ x: cx, y: cx, t: now, txt: `WAVE ${G.wave}!`, gold: true }); tone(660, 0.3, "square", 0.05);
      G.blips.push(...G.blips.filter(b => !b.gold).slice(0, G.base).map(b => ({ ...b, ang: Math.random() * Math.PI * 2, r: 0.18 + Math.random() * 0.74, caught: false, perfect: false })));
    }
  };
  const usePower = () => {
    if (!power || phase !== "play") return;
    const G = g.current, now = performance.now();
    if (power === "slow") { G.slowUntil = now + 6000; setFx("slow"); window.setTimeout(() => setFx(""), 6000); tone(330, 0.4, "sawtooth", 0.04); }
    else if (power === "magnet") { G.magUntil = now + 6000; setFx("magnet"); window.setTimeout(() => setFx(""), 6000); tone(660, 0.3, "square", 0.04); }
    else {
      const lit = G.blips.filter(b => !b.caught && sinceFrac(G, norm(b.ang)) < G.lit);
      if (!lit.length) { G.flash.push({ x: G.size / 2, y: G.size / 2, t: now, txt: "No lit dots", bad: true }); return; }
      lit.forEach(b => { if (!b.caught) catchBlip(b, false, true); }); G.white = now; setShake(k => k + 1); tone(110, 0.4, "sawtooth", 0.08);
    }
    setPower(null);
  };
  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== "play") return;
    const G = g.current, S = G.size, cx = S / 2, R = S / 2 - 6, rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * S, py = ((e.clientY - rect.top) / rect.height) * S;
    G.down = true; G.slashN = 0; G.trail = [{ x: px, y: py, t: performance.now() }];
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const sp = performance.now() < G.slowUntil ? 1.7 : 1;
    let hit: Blip | null = null, hd = performance.now() < G.magUntil ? 80 : 34, near = false;
    for (const b of [...G.blips, ...G.extras]) {
      if (b.caught) continue;
      const x = cx + Math.cos(b.ang) * b.r * R, y = cx + Math.sin(b.ang) * b.r * R, d = Math.hypot(px - x, py - y);
      if (d < hd) { hd = d; near = true; if (sinceFrac(G, norm(b.ang)) < G.lit) hit = b; }
    }
    if (hit) {
      const since = sinceFrac(G, norm(hit.ang)) * G.rev * sp;
      catchBlip(hit, since <= 0.09, since <= 0.26); G.slashN = 1;
    } else if (G.decoys.some(d => !d.hit && Math.hypot(px - (cx + Math.cos(d.ang) * d.r * R), py - (cx + Math.sin(d.ang) * d.r * R)) < 34 && sinceFrac(G, norm(d.ang)) < G.lit)) {
      const d = G.decoys.find(q => !q.hit && Math.hypot(px - (cx + Math.cos(q.ang) * q.r * R), py - (cx + Math.sin(q.ang) * q.r * R)) < 34 && sinceFrac(G, norm(q.ang)) < G.lit)!;
      d.hit = true; G.combo = 1; G.score = Math.max(0, G.score - 10); G.flash.push({ x: px, y: py, t: performance.now(), txt: "SPOILED -10", bad: true }); setCombo(1); setScore(G.score); tone(120, 0.3, "sawtooth", 0.07); moodFor("oops", 800); setShake(k => k + 1);
    } else if (near) {
      G.combo = Math.max(1, G.combo - 1); G.score = Math.max(0, G.score - 3); G.flash.push({ x: px, y: py, t: performance.now(), txt: "Too early", bad: true }); setCombo(G.combo); setScore(G.score); tone(160, 0.2, "sawtooth", 0.05); moodFor("oops", 700);
    }
  };

  // Swipe through glowing dots to slash several in one stroke.
  const slash = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const G = g.current; if (phase !== "play" || !G.down) return;
    const S = G.size, cx = S / 2, R = S / 2 - 6, rect = e.currentTarget.getBoundingClientRect(), now = performance.now();
    const px = ((e.clientX - rect.left) / rect.width) * S, py = ((e.clientY - rect.top) / rect.height) * S;
    G.trail.push({ x: px, y: py, t: now });
    for (const b of [...G.blips, ...G.extras]) {
      if (b.caught || sinceFrac(G, norm(b.ang)) >= G.lit) continue;
      if (Math.hypot(px - (cx + Math.cos(b.ang) * b.r * R), py - (cx + Math.sin(b.ang) * b.r * R)) < (now < G.magUntil ? 52 : 30)) {
        const since = sinceFrac(G, norm(b.ang)) * G.rev * (now < G.slowUntil ? 1.7 : 1);
        catchBlip(b, since <= 0.09, since <= 0.26); G.slashN += 1;
        if (G.slashN >= 2) { const bonus = Math.min(G.slashN, 6) * 3 * G.combo; G.score += bonus; setScore(G.score); G.flash.push({ x: px, y: py + 24, t: now, txt: `SLASH x${G.slashN} +${bonus}`, gold: true }); tone(600 + G.slashN * 90, 0.12, "triangle", 0.07); }
      }
    }
  };
  const lift = () => { g.current.down = false; };

  const pct = save.lvl > THRONE ? 100 : ((save.lvl - 1) % 5) * 20;
  const upTo = caught.reduce((s, b) => s + (b.it.savingPence > 0 ? b.it.savingPence : 0), 0);

  const stars = mode === "level" ? (res?.stars ?? 0) : caught.length >= g.current.blips.length * 0.75 ? 3 : caught.length >= g.current.blips.length * 0.45 ? 2 : caught.length > 0 ? 1 : 0;
  const near = mode === "level" && res && !res.passed ? (res.boss && !res.goldOk ? "You need the golden dot on boss levels." : `${res.need - caught.length} more offer${res.need - caught.length === 1 ? "" : "s"} and you pass.`) : mode === "level" && res && res.stars < 3 ? `${g.current.blips.length - caught.length} more for 3 stars.` : "";
  return (
    <div className={"game gmFull" + (phase === "play" || phase === "cards" ? " playing" : "") + (fx ? " fx-" + fx : "") + (frenzy ? " frenzy" : "")} style={{ ["--w1" as string]: worldOf(phase === "ready" ? save.lvl : level).c[0], ["--w2" as string]: worldOf(phase === "ready" ? save.lvl : level).c[1], ["--w3" as string]: worldOf(phase === "ready" ? save.lvl : level).c[2] }}>
      <div className="gmBg" aria-hidden="true"><i /><i /><i /></div>
      <button type="button" className="gmX" onClick={() => navigate("/")} aria-label="Close game, back to Home"><b aria-hidden="true">✕</b>Home</button>

      {phase === "ready" && (
        <section className="gmTitle">
          <span className="gmGameTag">GAME</span>
          <Mascot mood="idle" size={92} />
          <h1 className="gmLogo"><span>RADAR</span><span>CATCH</span></h1>
          <p className="gmTag">{worldOf(save.lvl).name} · {lvlCfg(save.lvl).rules}</p>
          {beat > 0 && <p className="gmBeat">A friend scored <b>{beat}</b> on Radar Catch. Can you beat it?</p>}
          <div className="gmStat"><div><b>{titleOf(save.lvl)}</b><span>title</span></div><div><b>{save.points}</b><span>points</span></div><div><b>{save.streak}</b><span>day streak</span></div></div>
          <div className="gmProg" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
          <span className="gmNext">{save.lvl > THRONE ? "You rule the throne" : `Win level ${save.lvl} to become ${titleOf(save.lvl + 1)}`}</span>
          <button type="button" className="gmPlayBtn" onClick={() => start("level", save.lvl)} disabled={busy}>{busy ? "LOADING…" : `PLAY LEVEL ${save.lvl}`}</button>
          <div className="gmStrip" aria-label="Next levels">
            {[0, 1, 2, 3, 4].map(k => { const n = save.lvl + k, boss = n % 5 === 0; return <i key={n} className={(k === 0 ? "cur " : "") + (boss ? "boss" : "")}>{boss ? "👑" : n}</i>; })}
          </div>
          <span className="gmDailyTag">{5 - (save.lvl % 5 || 5) > 0 ? `Boss in ${5 - (save.lvl % 5)} level${5 - (save.lvl % 5) === 1 ? "" : "s"} · ` : "Boss level now · "}{worldOf(save.lvl).name}</span>
          <span className="gmDailyTag">{lvlCfg(save.lvl).boss ? "Boss level: catch the golden dot" : `Goal: catch ${lvlCfg(save.lvl).need} offers`}</span>
          <div className="gmBtns">
            <button type="button" className="gmGhost" onClick={() => setPhase("map")}>Level map</button>
            <button type="button" className="gmGhost gmCardsBtn" onClick={() => setPhase("cards")}>Swipe game: Free or Not?</button>
            {save.daily?.day === today()
              ? <button type="button" className="gmGhost" onClick={() => start("practice")} disabled={busy}>Practice</button>
              : <button type="button" className="gmGhost gmDailyBtn" onClick={() => start("daily")} disabled={busy}>Daily sweep +bonus</button>}
          </div>
          {err && <p className="gmErr" role="alert">{err}</p>}
          <div className="gmMis"><b>Daily missions · {todayMis.filter(m => (misP.p[m.id] ?? 0) >= m.n).length}/3</b>
            {todayMis.map(m => { const v = Math.min(misP.p[m.id] ?? 0, m.n), ok = v >= m.n; return <div key={m.id} className={ok ? "ok" : ""}><span>{ok ? "✓ " : ""}{m.text}</span><small>{v}/{m.n}</small><i style={{ width: `${(v / m.n) * 100}%` }} /></div>; })}
            <small className="gmMisNote">+{MISSION_PTS} points each, +{MISSION_ALL} for all three. Resets every day.</small></div>
          <details className="gmHowTo gmAlbum"><summary>Sticker album · {ALBUM.filter(a => tierOf(save.album?.[a[0]] ?? 0) > 0).length}/{ALBUM.length}</summary>
            <p className="gmAlbumTxt">Every offer you catch adds to its sticker. 1, 5 and 20 catches earn a star each.</p>
            <div className="gmStk">{ALBUM.map(([k, e]) => { const n = save.album?.[k] ?? 0, t = tierOf(n); return <span key={k} className={"t" + t} title={`${cap1(k)}: ${n} caught`}><i>{e}</i><small>{cap1(k)}</small><em>{t ? "★".repeat(t) : "–"}</em></span>; })}</div>
          </details>
          <details className="gmHowTo"><summary>How to play</summary>
            <ol className="gmHow">
              <li>The beam sweeps round. Dots it just touched glow.</li>
              <li>Tap a glowing dot to catch it. Free 10, deals 6, ending today +5.</li>
              <li>Levels change the rules: reverse beam, fog, spoiled grey dots, twin beams. Read the rule before you start.</li>
              <li>Swipe your finger through several glowing dots to SLASH them in one stroke for bonus points.</li>
              <li>Pink dots run around: catch them for +15. Blue clock dots give +3 seconds. Hit x5 for FRENZY: six seconds of double points and longer glow.</li>
              <li>Chain catches for up to x5. Tap right as the beam hits for PERFECT. The gold dot is worth 50. Too early costs 3 points and a combo step.</li>
            </ol>
          </details>
          <button type="button" className="gmSnd" onClick={toggleSound} aria-pressed={sound}>{sound ? "Sound on" : "Sound off"}</button>
          <p className="fine">Points are just for fun and have no cash value. They stay on this device: no account, no tracking.</p>
        </section>
      )}

      {phase === "cards" && <CardsMode loc={loc} onExit={() => { setSave(load()); setPhase("ready"); }} />}

      {phase === "map" && (
        <section className="gmMap">
          <h2>The climb to the throne</h2>
          <p className="gmTag">You are {titleOf(save.lvl)} · {Object.values(save.stars).reduce((x, y) => x + y, 0)} stars</p>
          <div className="gmPath">
            {Array.from({ length: THRONE }, (_, i) => i + 1).reverse().map(n => {
              const st = save.stars[n] ?? 0, open = n <= save.lvl, boss = n % 5 === 0, w = worldOf(n), first = boss;
              return (
                <div key={n} className="gmStep">
                  {first && <div className="gmWorld" style={{ background: `linear-gradient(90deg,${w.c[0]},${w.c[2]})` }}><b>{w.name}</b><span>{n > save.lvl ? "Locked" : "Levels " + (n - 4) + " to " + n}</span></div>}
                  <button type="button" disabled={!open || busy} onClick={() => start("level", n)} className={"gmNode2 " + (["l", "m", "r", "m"][(n - 1) % 4]) + (n === save.lvl ? " cur" : "") + (boss ? " boss" : "") + (n === THRONE ? " throne" : "") + (open ? "" : " lock")} style={{ ["--wc" as string]: w.c[1] }}>
                    {n === save.lvl && <em className="gmHere"><Mascot mood="happy" size={46} /></em>}
                    <b>{n === THRONE ? "🏆" : boss ? "👑" : open ? n : "🔒"}</b>
                    <small>{titleOf(n)}</small>
                    <span aria-label={`${st} stars`}>{[1, 2, 3].map(k => <i key={k} className={k <= st ? "on" : ""}>★</i>)}</span>
                  </button>
                </div>
              );
            })}
          </div>
          <button type="button" className="gmGhost" onClick={() => setPhase("ready")}>Back</button>
        </section>
      )}

      {phase === "count" && (
        <div className="gmCountWrap">
          <div className="gmPlayBar"><button type="button" className="gmExitBtn" onClick={() => setPhase("ready")}>Close</button></div>
          {mode === "level" && <div className="gmGoal"><b>LEVEL {level}</b><em>{titleOf(level)}</em><span>{g.current.boss ? "BOSS · catch the golden dot" : `Catch ${g.current.need} of ${g.current.blips.length}`}</span><small>{lvlCfg(level).rules}</small></div>}
          <div className="gmCount" key={cd} aria-live="assertive">{cd}</div>
        </div>
      )}

      {phase === "play" && (
        <section className="gmPlay">
          <div className="gmPlayBar">
            <button type="button" className="gmExitBtn" onClick={() => setPhase("ready")}>Exit game</button>
          </div>
          <div className="gmTime" aria-hidden="true"><i style={{ width: Math.min(100, (left / ROUND) * 100) + "%" }} className={left <= 10 ? "low" : ""} /></div>
          {mode === "level" && <div className="gmLvl">LEVEL {level} · {titleOf(level)} · catch {g.current.need}{g.current.boss ? " + golden dot" : ""}</div>}
          <div className="gmHud"><span className="gmSc" key={score}><small>SCORE</small><b>{score}</b></span><span className={"gmCombo c" + combo} key={"c" + combo}>COMBO x{combo}</span><span className="gmTm"><small>TIME</small><b>{left}</b></span></div>
          {frenzy && <div className="gmFrenzy" aria-live="polite">FRENZY · DOUBLE POINTS</div>}
          <div className="gmShake" ref={shk}><canvas ref={cv} className="gmCv" onPointerDown={tap} onPointerMove={slash} onPointerUp={lift} onPointerCancel={lift} role="img" aria-label="Radar. Tap glowing dots to catch offers." /></div>
          <div className="gmDock">
            <Mascot mood={mood} size={58} />
            {power ? <button type="button" className="gmPower" onClick={usePower}><b>{POWER_TXT[power][0]}</b><span>{POWER_TXT[power][1]}</span></button> : <span className="gmPowerHint">Catch 4 offers to earn a power-up</span>}
          </div>
          <div className="gmKey"><span><i style={{ background: "#19d38e" }} />Free</span><span><i style={{ background: "#ffb020" }} />Deal</span><span><i style={{ background: "#ff5a3c" }} />Clearance</span><span><i style={{ background: "#C6A15B" }} />Golden</span><span><i style={{ background: "#ff5ad1" }} />Runner +15</span><span><i style={{ background: "#4db8ff" }} />Clock +3s</span></div>
        </section>
      )}

      {phase === "done" && (
        <section className="gmResult">
          {mode === "level" && res?.passed && <div className="gmConf" aria-hidden="true">{Array.from({ length: 36 }, (_, k) => <i key={k} style={{ left: (k * 29) % 100 + "%", animationDelay: (k % 9) * 0.12 + "s", background: ["#19d38e", "#ffd467", "#ff5ad1", "#4db8ff", "#fff"][k % 5], ["--dx" as string]: ((k % 7) - 3) * 18 + "px" }} />)}</div>}
          <Mascot mood={mode === "level" && res && !res.passed ? "oops" : "happy"} size={84} />
          <span className="gmEyebrow">{mode === "level" ? (res?.passed ? `Level ${level} complete` : `Level ${level} · not yet`) : mode === "daily" ? "Daily sweep complete" : "Practice complete"}</span>
          <div className="gmStars" aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map(k => <i key={k} className={k <= stars ? "on" : ""} style={{ animationDelay: k * 0.25 + "s" }}>★</i>)}</div>
          <div className="gmBig"><b>{shown}</b><span>points{bonus ? ` · includes ${bonus} daily bonus` : ""}</span></div>
          {near && <p className="gmNear">{near}</p>}
          {mode === "level" && res?.passed && res.newStars && <p className="gmNear gmUnlock">New title: {titleOf(level + 1)}!{level + 1 > THRONE ? "" : (level + 1) % 5 === 0 ? " Boss level next." : level % 5 === 0 ? ` Welcome to ${worldOf(level + 1).name}.` : ""}</p>}
          {mDone.map(t => <p key={t} className="gmNear gmUnlock">Mission done: {t}</p>)}
          {newStk.length > 0 && <p className="gmNear gmUnlock">New sticker{newStk.length > 1 ? "s" : ""}: {newStk.join(" · ")}</p>}
          {beat > 0 && <p className="gmNear">{score > beat ? `You beat your friend by ${score - beat}!` : `${beat - score} short of your friend's ${beat}.`}</p>}
          <p className="gmStats">{caught.length}/{g.current.blips.length} caught · Best combo x{bestCombo} · {perfects} Perfect</p>
          <p className="gmDots" aria-label="Your sweep">{dots}</p>
          <div className="gmBadge"><b>{titleOf(save.lvl)}</b><div className="gmProg" aria-hidden="true"><i style={{ width: pct + "%" }} /></div><span>{save.lvl > THRONE ? "You rule the throne" : `Next title: ${titleOf(save.lvl + 1)}`}</span></div>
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
          <button type="button" className="gmGhost gmChal" onClick={challenge}>{shared === "Link copied" ? "Link copied" : "Challenge a friend"}</button>
          <button type="button" className="gmGhost" onClick={() => navigate("/radar")}>See all offers</button>
          <button type="button" className="gmGhost gmHelp" onClick={() => navigate("/savings")}>Could you be owed official help? Check in 1 minute</button>
          {err && <p className="gmErr" role="alert">{err}</p>}
          <p className="fine">Offers can change. Check the details with the place before you go. Points are just for fun. No prizes, no account.</p>
        </section>
      )}
    </div>
  );
}
