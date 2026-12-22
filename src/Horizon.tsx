import type { ReactNode } from "react";
import type { Vibe } from "./season";

// A drawn horizon that changes with the time of year and the big days: our own shapes, a few flat tones, nothing busy.
// The radar stands over it like the sun or the moon. Colours come from `.hz.v-*` in easy.css, so light and dark each have their own.
const pine = (x: number, y: number, s: number, o: { back?: boolean; lit?: boolean; snow?: boolean } = {}) => (
  <g key={`p${x}`} transform={`translate(${x} ${y}) scale(${s})`}>
    <path className={o.back ? "pb" : "pf"} d="M0-78 17-48H9L24-24H14L31 0H-31L-14-24H-24L-9-48H-17Z" />
    {o.snow && <path className="sn" d="M0-78 8-64 3-60-2-65-7-62-8-64ZM9-48 17-34 9-37 2-33-6-37-17-34-9-48ZM14-24 24-10 13-13 3-8-7-13-24-10-14-24Z" />}
    {o.lit && [[0, -80, 3.6], [-6, -52, 2.2], [7, -43, 2.2], [-11, -27, 2.4], [3, -22, 2.2], [14, -13, 2.4], [-17, -7, 2.4], [-3, -5, 2.2]].map(([a, b, r], k) => <circle key={k} className={k % 3 === 1 ? "l2" : "l1"} cx={a} cy={b} r={r} />)}
  </g>
);
const tree = (x: number, y: number, s: number, c: string) => (
  <g key={`t${x}`} transform={`translate(${x} ${y}) scale(${s})`}><path className="tr" d="M-3 0-2-30H2L3 0Z" /><g className={c}><circle cx="0" cy="-50" r="21" /><circle cx="-15" cy="-39" r="14" /><circle cx="15" cy="-38" r="15" /></g></g>
);
const heart = (x: number, y: number, s: number, c: string) => (
  <g key={`h${x}`} transform={`translate(${x} ${y}) scale(${s})`}><path className="tr" d="M-2.5 0-1.5-28H1.5L2.5 0Z" /><path className={c} d="M0-24C-14-34-28-44-28-59-28-70-20-77-12-77-6-77-2-74 0-69 2-74 6-77 12-77 20-77 28-70 28-59 28-44 14-34 0-24Z" /></g>
);
const house = (x: number, y: number, s: number, snow: boolean) => (
  <g key={`c${x}`} transform={`translate(${x} ${y}) scale(${s})`}><path className="hs" d="M-26 0V-24H26V0Z" /><path className="hs" d="M12-34V-50H19V-34Z" /><path className={snow ? "sn" : "rf"} d="M-32-23 0-48 32-23Z" /><path className="wn" d="M-17-17H-8V-7H-17ZM8-17H17V-7H8Z" /><path className="dr" d="M-4-15H4V0H-4Z" /></g>
);
const burst = (x: number, y: number, r: number, c: string, k: number) => (
  <g key={`f${x}`} className={"fw " + c} style={{ animationDelay: `${k * 1.3}s` }}>{Array.from({ length: 14 }, (_, n) => { const a = (n / 14) * Math.PI * 2, u = n % 2 ? 0.72 : 1; return <path key={n} d={`M${(x + Math.cos(a) * r * 0.34).toFixed(1)} ${(y + Math.sin(a) * r * 0.34).toFixed(1)}L${(x + Math.cos(a) * r * u).toFixed(1)} ${(y + Math.sin(a) * r * u).toFixed(1)}`} />; })}</g>
);
const pumpkin = (x: number, y: number, s: number) => (
  <g key={`u${x}`} transform={`translate(${x} ${y}) scale(${s})`}><path className="tr" d="M-2-22Q-2-29 4-30L5-27Q2-26 2-21Z" /><ellipse className="a1" cx="0" cy="-11" rx="18" ry="12" /><ellipse className="a2" cx="0" cy="-11" rx="8" ry="12" /></g>
);
const bat = (x: number, y: number, s: number) => <path key={`b${x}`} className="bt" transform={`translate(${x} ${y}) scale(${s})`} d="M0 3C-3-2-7-3-9 0-14-6-22-6-28-2-22-1-21 4-20 7-15 3-11 4-9 8-6 5-3 6 0 10 3 6 6 5 9 8 11 4 15 3 20 7 21 4 22-1 28-2 22-6 14-6 9 0 7-3 3-2 0 3Z" />;
const egg = (x: number, y: number, c: string) => <g key={`e${x}`}><path className={c} d={`M${x} ${y - 24}C${x + 9} ${y - 24} ${x + 12} ${y - 11} ${x + 12} ${y - 8}A12 10 0 0 1 ${x - 12} ${y - 8}C${x - 12} ${y - 11} ${x - 9} ${y - 24} ${x} ${y - 24}Z`} /><path className="eb" d={`M${x - 11} ${y - 11}Q${x - 5} ${y - 15} ${x} ${y - 11}T${x + 11} ${y - 11}`} /></g>;
const daffodil = (x: number, y: number) => <g key={`d${x}`}><path className="st" d={`M${x} ${y}V${y - 22}`} /><circle className="a1" cx={x} cy={y - 25} r="6" /><circle className="a2" cx={x} cy={y - 25} r="2.6" /></g>;
const birds = <path className="bd" d="M560 62q8-8 14 0 6-8 14 0M602 44q6-6 11 0 5-6 11 0M905 70q8-8 14 0 6-8 14 0" />;

const scene = (v: Vibe): { back?: ReactNode; mid?: ReactNode; front?: ReactNode } => {
  const cold = { back: [455, 505, 700, 935, 985, 180, 235, 1190, 1250].map((x, k) => pine(x, 176 + (k % 3) * 7, 0.42 + (k % 3) * 0.06, { back: true })) };
  const woods = (a: string, b: string, c: string) => ({ back: [470, 520, 925, 970, 210, 260, 1200, 1262].map((x, k) => tree(x, 182 + (k % 3) * 6, 0.5, "bk")), front: [[88, 1.25, a], [150, 0.9, b], [322, 1.1, c], [448, 1.12, a], [506, 0.8, b], [918, 0.86, c], [978, 1.2, a], [1110, 1, b], [1326, 1.3, c], [1388, 0.9, a]].map(([x, s, k]) => tree(x as number, 248, s as number, k as string)) });
  switch (v) {
    case "christmas": return { ...cold, mid: [house(560, 222, 0.8, true), house(884, 226, 0.86, true), house(1128, 222, 0.9, true)], front: [pine(96, 262, 1.25, { snow: true }), pine(158, 266, 0.9, { lit: true }), pine(330, 258, 1.05, { snow: true }), pine(462, 262, 1.3, { snow: true }), pine(518, 268, 0.95, { lit: true }), pine(930, 268, 0.95, { lit: true }), pine(986, 262, 1.25, { snow: true }), pine(1230, 262, 1.1, { snow: true }), pine(1342, 262, 1.35, { lit: true }), pine(1400, 266, 0.9, { snow: true })] };
    case "newyear": return { ...cold, mid: [house(560, 222, 0.8, true), house(884, 226, 0.86, true), house(1128, 222, 0.9, true)], front: [burst(470, 86, 44, "l1", 0), burst(975, 74, 50, "l2", 1), burst(120, 90, 46, "l2", 2), burst(1330, 82, 48, "l1", 1.5), burst(330, 60, 30, "l1", 0.7), burst(1140, 104, 28, "l2", 2.4)] };
    case "winter": return { ...cold, mid: [house(1128, 222, 0.9, true)], front: [96, 330, 462, 520, 928, 982, 1230, 1342].map((x, k) => pine(x, 263, [1.25, 1.05, 1.25, 0.85, 0.85, 1.2, 1.1, 1.35][k], { snow: true })) };
    case "valentine": return { ...cold, mid: [house(884, 226, 0.86, true)], front: [[96, 1.2, "a1"], [330, 0.95, "a2"], [456, 1.15, "a1"], [516, 0.8, "a2"], [924, 0.85, "a2"], [980, 1.15, "a1"], [1230, 1, "a1"], [1342, 1.25, "a2"]].map(([x, s, c]) => heart(x as number, 256, s as number, c as string)) };
    case "spring": return { ...woods("a1", "a2", "a1"), mid: [birds, house(1128, 222, 0.85, false)] };
    case "easter": { const w = woods("a3", "a3", "a3"); return { back: w.back, mid: [birds, house(1128, 222, 0.85, false)], front: [w.front.filter((_, k) => [0, 3, 6, 8].includes(k)), [498, 512, 528, 916, 932, 946, 180, 196, 1210, 1228].map((x, k) => daffodil(x, 266 - (k % 3) * 4)), egg(556, 270, "e1"), egg(584, 274, "e2"), egg(890, 272, "e3"), egg(250, 270, "e2"), egg(1280, 270, "e1")] }; }
    case "summer": return { ...woods("a3", "a3", "a2"), mid: [<circle key="sun" className="sun" cx="1010" cy="70" r="30" />, <circle key="sun2" className="sun" cx="470" cy="66" r="24" />, birds] };
    case "autumn": return { ...woods("a1", "a2", "a3"), mid: [birds, house(1128, 222, 0.85, false)] };
    case "halloween": return { ...woods("a3", "a3", "a3"), mid: [house(884, 226, 0.9, false), bat(480, 70, 1), bat(540, 40, 0.7), bat(960, 62, 1.1), bat(250, 80, 0.9), bat(1230, 60, 0.9)], front: [woods("a3", "a3", "a3").front.filter((_, k) => k % 2 === 0), pumpkin(500, 270, 1.1), pumpkin(536, 274, 0.8), pumpkin(930, 272, 1), pumpkin(210, 270, 1), pumpkin(1250, 270, 1.1)] };
    case "bonfire": return { ...woods("a1", "a2", "a3"), mid: [house(884, 226, 0.86, false), house(1128, 222, 0.85, false)], front: [woods("a3", "a3", "a3").front.filter((_, k) => k % 3 === 0), burst(480, 80, 42, "l1", 0), burst(970, 74, 48, "l2", 1), burst(150, 84, 44, "l2", 2), burst(1320, 80, 46, "l1", 1.5)] };
  }
};

export function Horizon({ vibe, foot = false, fall = null }: { vibe: Vibe; foot?: boolean; fall?: "rain" | "snow" | null }) {
  const s = scene(vibe);
  return (
    <div className={`hz v-${vibe}${foot ? " hzFoot" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice">
        <path className="h1" d="M0 190C120 150 250 150 380 176S640 200 760 168 1010 140 1150 166 1360 190 1440 164V300H0Z" />{s.back}
        <path className="h2" d="M0 226C150 196 300 206 450 220S720 232 860 218 1180 196 1290 212 1400 224 1440 216V300H0Z" />{s.mid}
        <path className="h3" d="M0 256C180 236 340 246 520 260S860 264 1010 252 1290 246 1440 258V300H0Z" />{s.front}
      </svg>
      {fall && <i className={"rxFall " + fall} />}
    </div>
  );
}
