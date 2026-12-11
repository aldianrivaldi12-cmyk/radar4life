import { useCallback, useEffect, useRef, useState } from "react";
import { fetchItems, navigate, type Item, type useLocation } from "./lib";

type Geo = ReturnType<typeof useLocation>;
type Blip = { it: Item; ang: number; r: number; caught: boolean; pts: number };
type Save = { points: number; best: number; rounds: number; caught: number; streak: number; lastDay: string };

const KEY = "r4l_game";
const ROUND = 45;          // seconds
const REV = 3.2;           // seconds for one sweep
const LIT = 0.5;           // share of a turn that a blip stays lit after the sweep passes
const RANKS = [{ at: 0, name: "Scout" }, { at: 150, name: "Tracker" }, { at: 500, name: "Ranger" }, { at: 1200, name: "Hunter" }, { at: 3000, name: "Radar Legend" }];
const EMPTY: Save = { points: 0, best: 0, rounds: 0, caught: 0, streak: 0, lastDay: "" };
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
const colour = (i: Item) => (i.type === "free" ? "#19d38e" : i.type === "clearance" ? "#ff5a3c" : "#ffb020");
const norm = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

function pick(items: Item[], loc: { lat: number; lng: number }): Blip[] {
  const seen = new Set<string>();
  const ok = items.filter(i => !i.online && Number.isFinite(i.lat) && Number.isFinite(i.lng) && i.lat !== 0 && (i.source === "osm" || i.endAt * 1000 > Date.now())).filter(i => {
    const k = i.placeName + "|" + i.title; if (seen.has(k)) return false; seen.add(k); return true;
  });
  const withD = ok.map(i => ({ i, d: hav(loc, i) })).sort((a, b) => a.d - b.d).slice(0, 40);
  // a mix: keep the closest ones but shuffle so each round differs
  const shuffled = withD.sort(() => Math.random() - 0.5).slice(0, 12);
  const dmax = Math.max(0.5, ...shuffled.map(x => x.d));
  return shuffled.map(({ i, d }) => {
    const soon = i.source !== "osm" && i.endAt * 1000 - Date.now() < 86400000;
    return { it: i, ang: bearing(loc, i), r: Math.sqrt(d / dmax) * 0.88 + 0.06, caught: false, pts: base(i) + (soon ? 5 : 0) };
  });
}

export function GamePage({ geo }: { geo: Geo }) {
  const { loc } = geo;
  const [save, setSave] = useState<Save>(load);
  const [phase, setPhase] = useState<"ready" | "play" | "done">("ready");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [left, setLeft] = useState(ROUND);
  const [caught, setCaught] = useState<Blip[]>([]);
  const [bonus, setBonus] = useState(0);
  const [bestCombo, setBestCombo] = useState(1);
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef({ blips: [] as Blip[], t0: 0, score: 0, combo: 1, best: 1, flash: [] as { x: number; y: number; t: number; txt: string; bad?: boolean }[], size: 320 });
  const raf = useRef(0);

  const start = useCallback(async () => {
    setBusy(true); setErr("");
    try {
      let items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "12" });
      let blips = pick(items, loc);
      if (blips.length < 5) { items = await fetchItems({ lat: String(loc.lat), lng: String(loc.lng), radius: "40" }); blips = pick(items, loc); }
      if (blips.length < 3) { setErr("Not enough offers near you for a round yet. Try another postcode on the home page."); setBusy(false); return; }
      g.current = { blips, t0: performance.now(), score: 0, combo: 1, best: 1, flash: [], size: g.current.size };
      setScore(0); setCombo(1); setLeft(ROUND); setCaught([]); setBestCombo(1); setBonus(0); setPhase("play");
    } catch { setErr("Could not load offers. Check your connection and try again."); }
    setBusy(false);
  }, [loc]);

  const finish = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const s = load(), day = today();
    let b = 0;
    if (s.lastDay !== day) { s.streak = s.lastDay === yesterday() ? s.streak + 1 : 1; b = 20 + Math.min(s.streak - 1, 6) * 5; s.lastDay = day; }
    const got = g.current.blips.filter(x => x.caught);
    s.points += g.current.score + b; s.best = Math.max(s.best, g.current.score); s.rounds += 1; s.caught += got.length;
    store(s); setSave(s); setBonus(b); setCaught(got); setScore(g.current.score + b); setBestCombo(g.current.best); setPhase("done");
  }, []);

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
      const sw = norm((el / REV) * Math.PI * 2);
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
        const a = norm(b.ang), since = norm(sw - a) / (Math.PI * 2), lit = since < LIT;
        const x = cx + Math.cos(b.ang) * b.r * R, y = cx + Math.sin(b.ang) * b.r * R, col = colour(b.it);
        if (lit) {
          const k = 1 - since / LIT; ctx.globalAlpha = 0.25 + 0.75 * k; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x, y, 9 + 5 * k, 0, 7); ctx.fill(); ctx.globalAlpha = 0.18 * k; ctx.beginPath(); ctx.arc(x, y, 22 + 8 * k, 0, 7); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
        } else { ctx.globalAlpha = 0.35; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      }
      G.flash = G.flash.filter(f => now - f.t < 800);
      ctx.font = "800 15px system-ui,sans-serif"; ctx.textAlign = "center";
      for (const f of G.flash) { const k = (now - f.t) / 800; ctx.globalAlpha = 1 - k; ctx.fillStyle = f.bad ? "#ff8a73" : "#fff"; ctx.fillText(f.txt, f.x, f.y - 14 - 26 * k); }
      ctx.globalAlpha = 1;
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf.current); window.removeEventListener("resize", fit); };
  }, [phase, finish]);

  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== "play") return;
    const G = g.current, S = G.size, cx = S / 2, R = S / 2 - 6, rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * S, py = ((e.clientY - rect.top) / rect.height) * S;
    const el = (performance.now() - G.t0) / 1000, sw = norm((el / REV) * Math.PI * 2);
    let hit: Blip | null = null, hd = 34, near = false;
    for (const b of G.blips) {
      if (b.caught) continue;
      const x = cx + Math.cos(b.ang) * b.r * R, y = cx + Math.sin(b.ang) * b.r * R, d = Math.hypot(px - x, py - y);
      if (d < hd) { hd = d; near = true; if (norm(sw - norm(b.ang)) / (Math.PI * 2) < LIT) hit = b; }
    }
    if (hit) {
      hit.caught = true; const gain = hit.pts * G.combo; G.score += gain; G.combo = Math.min(G.combo + 1, 5); G.best = Math.max(G.best, G.combo);
      G.flash.push({ x: cx + Math.cos(hit.ang) * hit.r * R, y: cx + Math.sin(hit.ang) * hit.r * R, t: performance.now(), txt: `+${gain}` });
      setScore(G.score); setCombo(G.combo); navigator.vibrate?.(18);
      if (G.blips.every(b => b.caught)) finish();
    } else if (near) {
      G.combo = 1; G.score = Math.max(0, G.score - 3); G.flash.push({ x: px, y: py, t: performance.now(), txt: "Too early", bad: true }); setCombo(1); setScore(G.score);
    }
  };

  const rank = rankOf(save.points), nxt = nextRank(save.points);
  const pct = nxt ? Math.round(((save.points - rank.at) / (nxt.at - rank.at)) * 100) : 100;
  const upTo = caught.reduce((s, b) => s + (b.it.savingPence > 0 ? b.it.savingPence : 0), 0);

  return (
    <div className="game">
      {phase !== "play" && <section className="rHero">
        <div className="hGridBg" aria-hidden="true" />
        <span className="rKick">Radar Catch</span>
        <h2>Catch real offers near you</h2>
        <p>Every dot is a real free or cheap thing around {loc.label}, placed in its true direction. Tap a dot while the green beam is lighting it. Catch it, keep it, go and get it.</p>
      </section>}

      {phase !== "play" && <div className="gmBar">
        <span className="gmRank"><b>{rank.name}</b> · {save.points} pts</span>
        <span className="gmStreak">{save.streak > 0 ? `${save.streak} day streak` : "Play today to start a streak"}</span>
        <div className="gmProg" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
        <span className="gmNext">{nxt ? `${nxt.at - save.points} to ${nxt.name}` : "Top rank reached"}</span>
      </div>}

      {phase === "ready" && (
        <section className="gmCard">
          <ol className="gmHow">
            <li>The beam sweeps round. Dots it has just touched glow.</li>
            <li>Tap a glowing dot to catch it. Free scores 10, deals 6, ending today +5.</li>
            <li>Catch several in a row for up to x5. Tapping too early costs 3 points and your combo.</li>
          </ol>
          <button type="button" className="gmGo" onClick={start} disabled={busy}>{busy ? "Loading offers…" : save.rounds ? "Play again" : "Start 45 second round"}</button>
          {err && <p className="gmErr" role="alert">{err}</p>}
          <p className="fine">Points are just for fun and have no cash value. They stay on this phone: no account, no tracking.</p>
        </section>
      )}

      {phase === "play" && (
        <section className="gmPlay">
          <div className="gmHud"><span>Score <b>{score}</b></span><span className={"gmCombo c" + combo}>x{combo}</span><span>Time <b>{left}</b></span></div>
          <canvas ref={cv} className="gmCv" onPointerDown={tap} role="img" aria-label="Radar. Tap glowing dots to catch offers." />
          <div className="gmKey"><span><i style={{ background: "#19d38e" }} />Free</span><span><i style={{ background: "#ffb020" }} />Deal</span><span><i style={{ background: "#ff5a3c" }} />Clearance</span></div>
        </section>
      )}

      {phase === "done" && (
        <section className="gmCard gmDone">
          <h3>{caught.length ? `You caught ${caught.length} offer${caught.length === 1 ? "" : "s"}` : "Nothing caught this time"}</h3>
          <div className="gmScore"><b>{score}</b><span>points{bonus ? ` (includes ${bonus} daily bonus)` : ""}</span></div>
          <p className="fine">Best combo x{bestCombo}{upTo > 0 ? ` · these offers are worth up to £${(upTo / 100).toFixed(2)} in total` : ""}</p>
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
          <div className="gmBtns"><button type="button" className="gmGo" onClick={start} disabled={busy}>Play again</button><button type="button" className="gmGhost" onClick={() => navigate("/radar")}>See all offers</button></div>
          {err && <p className="gmErr" role="alert">{err}</p>}
          <p className="fine">Offers can change. Check the details with the place before you go.</p>
        </section>
      )}
    </div>
  );
}
