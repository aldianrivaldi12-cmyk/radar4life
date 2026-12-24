import type { CSSProperties, ReactNode } from "react";
import type { Light, Vibe } from "./season";

// The building, drawn by us in one projection: x runs down to the right, y down to the left, z goes up. Everything that moves or lights up comes from live numbers.
export type State = "working" | "idle" | "late" | "waiting" | "paused";
export type Worker = { id: string; name: string; state: State };
export type FloorId = "4" | "3" | "2" | "1" | "G";
const U = 26, OX = 226, OY = 92;
const X = (x: number, y: number) => OX + (x - y) * U, Y = (x: number, y: number, z = 0) => OY + ((x + y) * U) / 2 - z * U;
const pt = (x: number, y: number, z = 0) => `${X(x, y).toFixed(1)},${Y(x, y, z).toFixed(1)}`;
const poly = (c: string, ...p: [number, number, number?][]) => <polygon className={c} points={p.map(q => pt(q[0], q[1], q[2] ?? 0)).join(" ")} />;
/** A block with a lit top, a mid left side and a dark right side. `c` names its colour set. */
const Box = ({ x, y, z = 0, w, d, h, c }: { x: number; y: number; z?: number; w: number; d: number; h: number; c: string }) => (
  <g className={"b " + c}>{poly("l", [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h])}{poly("r", [x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h])}{poly("t", [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h])}</g>
);
// Things that hang on a wall are drawn flat and leaned into it.
const OnRight = ({ x, z, children }: { x: number; z: number; children: ReactNode }) => <g transform={`matrix(1 .5 0 1 ${X(x, 0)} ${Y(x, 0, z)})`}>{children}</g>;
const OnLeft = ({ y, z, children }: { y: number; z: number; children: ReactNode }) => <g transform={`matrix(1 -.5 0 1 ${X(0, y)} ${Y(0, y, z)})`}>{children}</g>;
const W = 9.4, D = 8.4, H = 3.1;

const Window = ({ side, at, w = 1.9, sky }: { side: "l" | "r"; at: number; w?: number; sky: Sky }) => {
  const a = at, b = at + w, z0 = 1, z1 = 2.55, q = (t: number, z: number): [number, number, number] => (side === "r" ? [t, 0, z] : [0, t, z]), mid = (a + b) / 2;
  return <g className="win">{poly("sky", q(a, z0), q(b, z0), q(b, z1), q(a, z1))}{sky.fall && Array.from({ length: 5 }, (_, k) => { const t = a + 0.25 + (k * (w - 0.5)) / 4; return <path key={k} className={"drop " + sky.fall} style={{ animationDelay: `${(k * 0.37) % 1.1}s` }} d={`M${pt(...q(t, 2.35))}L${pt(...q(t, 2.05))}`} />; })}<path className="bar" d={`M${pt(...q(mid, z0))}L${pt(...q(mid, z1))}`} /></g>;
};
export type Sky = { light: Light; fall: "rain" | "snow" | null };

const Desk = ({ x, y, on, two }: { x: number; y: number; on: boolean; two?: boolean }) => <g><Box x={x} y={y} w={two ? 2.7 : 2} d={1.05} h={0.78} c="wood" />{(two ? [0.25, 1.4] : [0.5]).map(k => <g key={k}><Box x={x + k} y={y + 0.18} z={0.78} w={1.05} d={0.1} h={0.72} c="mon" /><g className={"scr" + (on ? " on" : "")}>{poly("s", [x + k + 0.07, y + 0.29, 0.86], [x + k + 0.98, y + 0.29, 0.86], [x + k + 0.98, y + 0.29, 1.43], [x + k + 0.07, y + 0.29, 1.43])}<path className="ln" d={`M${pt(x + k + 0.18, y + 0.3, 1.27)}L${pt(x + k + 0.7, y + 0.3, 1.27)}M${pt(x + k + 0.18, y + 0.3, 1.1)}L${pt(x + k + 0.86, y + 0.3, 1.1)}`} /></g></g>)}</g>;
const Plant = ({ x, y }: { x: number; y: number }) => <g><Box x={x} y={y} w={0.5} d={0.5} h={0.5} c="pot" /><g transform={`translate(${X(x + 0.25, y + 0.25)} ${Y(x + 0.25, y + 0.25, 0.5)})`}><path className="leaf" d="M0 0C-16-10-18-26-10-34-6-24-2-14 0 0ZM0 0C16-10 18-26 10-34 6-24 2-14 0 0ZM0 0C-7-16-6-32 0-42 6-32 7-16 0 0Z" /></g></g>;
/** The season stands in the corner of the news floor. */
const Decor = ({ vibe, x, y }: { vibe: Vibe; x: number; y: number }) => {
  const at = `translate(${X(x, y)} ${Y(x, y)})`;
  if (vibe === "christmas" || vibe === "newyear") return <g transform={at}><path className="tree" d="M0-86 17-54H9L25-29H14L31 0H-31L-14-29H-25L-9-54H-17Z" /><path className="star" d="M0-98 3-90 11-90 5-85 7-77 0-82-7-77-5-85-11-90-3-90Z" />{[[-5, -58], [8, -47], [-12, -32], [5, -26], [16, -12], [-19, -8], [-2, -6]].map(([a, b], k) => <circle key={k} className={"bulb k" + (k % 3)} cx={a} cy={b} r="3" />)}</g>;
  if (vibe === "valentine") return <g transform={at}>{[[-13, -44, 1], [11, -58, 0.8]].map(([a, b, s], k) => <g key={k}><path className="string" d={`M${a} ${b}L0 0`} /><path className="heart" transform={`translate(${a} ${b}) scale(${s})`} d="M0 12C-14 2-16-8-9-12-4-14 0-10 0-7 0-10 4-14 9-12 16-8 14 2 0 12Z" /></g>)}</g>;
  if (vibe === "halloween") return <g transform={at}><ellipse className="pump" cx="0" cy="-13" rx="21" ry="15" /><path className="pumpF" d="M-10-17-5-22-3-15ZM10-17 5-22 3-15ZM-11-9Q0 1 11-9 0-5-11-9Z" /></g>;
  return <Plant x={x - 0.25} y={y - 0.25} />;
};

const Hat = ({ cx, cy, id, xmas }: { cx: number; cy: number; id: string; xmas: boolean }) => {
  const t = cy - 58;
  if (xmas) return <g className="hat"><path className="santa" d={`M${cx - 15} ${t + 3}C${cx - 11} ${t - 14} ${cx + 3} ${t - 20} ${cx + 17} ${t - 9}C${cx + 11} ${t - 9} ${cx + 12} ${t - 4} ${cx + 15} ${t + 3}Z`} /><rect className="fur" x={cx - 18} y={t - 1} width="36" height="7" rx="3.5" /></g>;
  if (id === "collector" || id === "pump" || id === "analyst" || id === "engineer") return <g className={"hat cap " + id}><path d={`M${cx - 16} ${t + 5}a16 14 0 0 1 32 0z`} /><rect x={cx - 21} y={t + 3} width="42" height="4.500" rx="2.200" /></g>;
  if (id === "mapper") return <g className="hat trek"><path d={`M${cx - 11} ${t + 3}v-6q0-6 11-6t11 6v6z`} /><ellipse cx={cx} cy={t + 4} rx="24" ry="5" /></g>;
  if (id === "watch") return <g className="hat guard"><path d={`M${cx - 18} ${t - 5}q18-9 36 0l-4 9h-28z`} /><circle cx={cx} cy={t - 1} r="3" /></g>;
  if (id === "checker" || id === "guide" || id === "explorer" || id === "editor") return <g className="hat lens"><circle cx={cx + 5} cy={cy - 47} r="8.500" /><path d={`M${cx + 11} ${cy - 41}l8 8`} /></g>;
  if (id === "sniffer") return <g className="hat ears"><path d={`M${cx - 15} ${t + 4}q-11 2-8 19 8 1 11-13z`} /><path d={`M${cx + 15} ${t + 4}q11 2 8 19-8 1-11-13z`} /></g>;
  if (id === "speaker") return <path className="hat horn" d={`M${cx + 14} ${cy - 40}l14-8v18l-14-7z`} />;
  if (id === "alerts" || id === "host") return <g className="hat phones"><path d={`M${cx - 17} ${t + 13}a17 17 0 0 1 34 0`} /><rect x={cx - 21} y={t + 8} width="7" height="12" rx="3.500" /><rect x={cx + 14} y={t + 8} width="7" height="12" rx="3.500" /></g>;
  if (id === "planner" || id === "designer") return <g className="hat pencil"><path d={`M${cx + 9} ${t + 7}l15-9`} /><path className="tip" d={`M${cx + 9} ${t + 7}l3.500-2.100`} /></g>;
  if (id === "claude" || id === "partner") return <path className={"hat bow " + id} d={`M${cx} ${cy - 30}l-9-5v10zM${cx} ${cy - 30}l9-5v10z`} />;
  return null;
};
/** One of our programs, at its post. Its face tells how it is doing; the name says it in words too. Waiting for its turn, it strolls around. */
function Bot({ x, y, w, onOpen, trim, xmas, hop }: { x: number; y: number; w: Worker; onOpen: (id: string) => void; trim: string; xmas: boolean; hop?: boolean }) {
  const cx = X(x, y), cy = Y(x, y), t = cy - 58, pom = xmas ? [cx + 18, t - 8] : [cx, cy - 72];
  return (
    <g className={`bot s-${w.state} ${trim}${hop ? " hop" : ""}`} role="button" tabIndex={0} aria-label={`${w.name}: ${STATE_WORD[w.state]}`} onClick={() => onOpen(w.id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(w.id); } }}>
      <ellipse className="shade" cx={cx} cy={cy} rx="17" ry="7" />
      <g className="bob"><path className="leg g1" d={`M${cx - 6} ${cy - 11}V${cy - 1}`} /><path className="leg g2" d={`M${cx + 6} ${cy - 11}V${cy - 1}`} /><rect className="body" x={cx - 13} y={cy - 33} width="26" height="24" rx="8" /><rect className="trim" x={cx - 13} y={cy - 19} width="26" height="5" />
        {w.id === "janitor" && <g className="broom"><path d={`M${cx + 20} ${cy - 44}L${cx + 24} ${cy - 8}`} /><path className="hair2" d={`M${cx + 17} ${cy - 9}h14l3 10h-19z`} /></g>}
        <path className="arm a1" d={`M${cx - 12} ${cy - 27}q-8 5-5 13`} /><path className="arm a2" d={`M${cx + 12} ${cy - 27}q8 5 5 13`} />
        <rect className="head" x={cx - 16} y={t} width="32" height="24" rx="10" /><rect className="face" x={cx - 12} y={t + 4} width="24" height="16" rx="7" />
        {w.state === "paused" ? <path className="eye line" d={`M${cx - 8} ${cy - 46}h5M${cx + 3} ${cy - 46}h5`} /> : <g className="eye"><circle cx={cx - 5} cy={cy - 47} r="2.6" /><circle cx={cx + 5} cy={cy - 47} r="2.6" /></g>}
        {w.state !== "paused" && <path className="smile" d={w.state === "late" ? `M${cx - 3} ${cy - 40}q3-3 6 0` : `M${cx - 3} ${cy - 42}q3 3 6 0`} />}
        {(w.id === "brain" || w.id === "clerk") && <path className="specs" d={`M${cx - 10} ${cy - 47}a5 5 0 1 0 10 0a5 5 0 1 0-10 0M${cx} ${cy - 47}a5 5 0 1 0 10 0a5 5 0 1 0-10 0`} />}
        {!xmas && <path className="ant" d={`M${cx} ${t}v-10`} />}<Hat cx={cx} cy={cy} id={w.id} xmas={xmas} /><circle className="lamp" cx={pom[0]} cy={pom[1]} r="4.6" /></g>
      {w.state === "paused" && <g className="zzz"><text x={cx + 18} y={cy - 60}>z</text><text x={cx + 26} y={cy - 72}>z</text></g>}
      {w.state === "late" && <g className="call"><circle cx={cx - 25} cy={cy - 66} r="12" /><path d={`M${cx - 25} ${cy - 72}v7M${cx - 25} ${cy - 61}v.6`} /></g>}
      <rect className="hit" x={cx - 34} y={cy - 82} width="68" height="118" />
    </g>
  );
}
/** The same little robot, close up, for its own card. */
export const Portrait = ({ w, trim, xmas }: { w: Worker; trim: string; xmas: boolean }) => <svg className="ofFace" viewBox="188 8 80 92" aria-hidden="true"><Bot x={0} y={0} w={w} onOpen={() => {}} trim={trim} xmas={xmas} /></svg>;
// eslint-disable-next-line
export const TRIM: Record<string, string> = { brain: "gold", alerts: "violet", checker: "violet", sniffer: "mint", speaker: "gold", collector: "mint", mapper: "sky", pump: "gold", watch: "sky", claude: "mint", janitor: "violet", guide: "mint", analyst: "sky", planner: "gold", partner: "violet", clerk: "sky", host: "mint", engineer: "gold", designer: "violet", explorer: "gold", editor: "violet" };
/** Where a robot strolls while it waits, in floor squares. Chosen so nobody walks through a table. */
const STROLL: Record<string, [number, number]> = { brain: [2.4, 0], alerts: [2.1, 0], collector: [0.5, 0], mapper: [-1.7, 0], pump: [-0.9, 0], checker: [-1.3, 0], sniffer: [0, 0.5], speaker: [1.5, 0], watch: [0, 1.4], claude: [0, 1.5], janitor: [-2.7, 0], guide: [-1, 0], analyst: [1.3, 0], planner: [0.8, 0], partner: [1, 0], clerk: [1, 0], host: [-1.2, 0], engineer: [0, -0.9], designer: [-1.5, 0], explorer: [-0.1, 0], editor: [0, -0.4] };
const stroll = (w: Worker, k: number) => { const [a, b] = STROLL[w.id] ?? [0, 0]; return w.state === "idle" ? { className: "stroll", style: { "--sx": `${(a - b) * U}px`, "--sy": `${((a + b) * U) / 2}px`, animationDelay: `${-k * 4.3}s` } as CSSProperties } : {}; };

/** Oyen, the office cat. He is only decoration, sleeps when it is dark, and sits on another floor every hour. */
function Cat({ x, y, awake, love, onTap }: { x: number; y: number; awake: boolean; love: number; onTap: () => void }) {
  const cx = X(x, y), cy = Y(x, y);
  return (
    <g className={"cat" + (awake ? " up" : "")} role="button" tabIndex={0} aria-label="Oyen, kucing kantor" onClick={onTap} onKeyDown={e => { if (e.key === "Enter") onTap(); }}>
      <ellipse className="shade" cx={cx} cy={cy} rx="19" ry="6.500" />
      {awake ? <g><path className="tail" d={`M${cx + 11} ${cy - 5}q15-2 11-19`} /><path className="fur1" d={`M${cx - 12} ${cy}q-3-24 12-25t12 25z`} /><path className="bib" d={`M${cx - 5} ${cy}q-2-15 5-16t5 16z`} /><path className="fur1" d={`M${cx - 12} ${cy - 30}l-1-13 8 5h10l8-5-1 13a12 10 0 0 1-24 0z`} /><path className="stripe" d={`M${cx - 3} ${cy - 38}v4M${cx + 1} ${cy - 38}v5M${cx + 5} ${cy - 38}v4`} /><circle className="ceye" cx={cx - 5} cy={cy - 30} r="1.900" /><circle className="ceye" cx={cx + 5} cy={cy - 30} r="1.900" /><path className="cmouth" d={`M${cx - 3} ${cy - 25}q1.500 2 3 0 1.500 2 3 0`} /></g>
        : <g className="breath"><ellipse className="fur1" cx={cx} cy={cy - 8} rx="19" ry="11" /><path className="tail" d={`M${cx + 16} ${cy - 5}q-6 9-22 5`} /><path className="fur1" d={`M${cx - 20} ${cy - 10}l-1-11 7 4h6l6-4-1 11a9 8 0 0 1-17 0z`} /><path className="stripe" d={`M${cx + 1} ${cy - 18}v5M${cx + 6} ${cy - 17}v5M${cx + 11} ${cy - 15}v4`} /><path className="cmouth" d={`M${cx - 16} ${cy - 9}q1.500 1.500 3 0M${cx - 10} ${cy - 9}q1.500 1.500 3 0`} /></g>}
      {!awake && <g className="zzz"><text x={cx + 8} y={cy - 24}>z</text><text x={cx + 16} y={cy - 35}>z</text></g>}
      {love > 0 && <g key={love} className="hearts">{[-12, 2, 15].map((d, k) => <path key={k} className="heart" style={{ animationDelay: `${k * 0.14}s` }} transform={`translate(${cx + d} ${cy - 46 - (k % 2) * 9}) scale(.55)`} d="M0 12C-14 2-16-8-9-12-4-14 0-10 0-7 0-10 4-14 9-12 16-8 14 2 0 12Z" />)}</g>}
      <rect className="hit" x={cx - 28} y={cy - 48} width="56" height="56" />
    </g>
  );
}
const CAT_AT: Record<FloorId, [number, number]> = { "4": [8.9, 2.2], "3": [8.8, 1.6], "2": [8.4, 2], "1": [0.95, 8], G: [8.9, 1.2] };
/** One line said out loud, above the one who says it. */
const Bubble = ({ x, y, text }: { x: number; y: number; text: string }) => { const cx = X(x, y), top = Y(x, y) - 112, half = text.length * 4.35 + 14, at = Math.min(478 - half, Math.max(4 + half, cx)); return <g className="bubble" aria-hidden="true"><path d={`M${cx - 7} ${top + 26}l7 10 7-10z`} /><rect x={at - half} y={top} width={half * 2} height="28" rx="12" /><text x={at} y={top + 19.500} textAnchor="middle">{text}</text></g>; };

/** The names lie above everything, so no table can hide one. */
function Tag({ x, y, w, k }: { x: number; y: number; w: Worker; k: number }) {
  const cx = X(x, y), cy = Y(x, y), half = w.name.length * 5.2 + 20;
  return <g {...stroll(w, k)}><g className={`tag s-${w.state}`} aria-hidden="true"><rect x={cx - half} y={cy + 6} width={half * 2} height="25" rx="12.5" /><circle cx={cx - half + 13} cy={cy + 18.5} r="4" /><text x={cx + 7} y={cy + 24.3} textAnchor="middle">{w.name}</text></g></g>;
}
/** A standing lamp. After sunset it really lights the floor. */
const Lamp = ({ x, y, onTap }: { x: number; y: number; onTap: () => void }) => { const cx = X(x, y), cy = Y(x, y); return <g className="lampS" role="button" tabIndex={0} aria-label="Lampu" onClick={onTap} onKeyDown={e => { if (e.key === "Enter") onTap(); }}><rect className="hit" x={cx - 18} y={cy - 84} width="36" height="90" /><path className="pole" d={`M${cx} ${cy}V${cy - 62}`} /><ellipse className="foot" cx={cx} cy={cy} rx="9" ry="4.5" /><path className="shadeL" d={`M${cx - 9} ${cy - 80}h18l7 20h-32z`} /></g>; };
export const STATE_WORD: Record<State, string> = { working: "Baru saja jalan", idle: "Menunggu giliran", late: "Terlambat", waiting: "Belum pernah jalan", paused: "Dijeda" };

const Person = ({ x, y, xmas }: { x: number; y: number; xmas: boolean }) => { const cx = X(x, y), cy = Y(x, y); return <g className="you"><ellipse className="shade" cx={cx} cy={cy} rx="16" ry="7" /><path className="coat" d={`M${cx - 15} ${cy - 2}v-19c0-11 7-17 15-17s15 6 15 17v19z`} /><path className="shirt" d={`M${cx - 5} ${cy - 37}h10l-5 13z`} /><circle className="skin" cx={cx} cy={cy - 47} r="10.5" /><path className="cmouth" d={`M${cx - 3} ${cy - 42}q3 3 6 0M${cx - 4} ${cy - 47}v.6M${cx + 4} ${cy - 47}v.6`} /><path className="hair" d={`M${cx - 11.5} ${cy - 47}c-1-10 5-15 11.5-15s12.500 5 11.500 15c-3-5-7-7-11.500-7s-8.500 2-11.500 7z`} />{xmas && <Hat cx={cx} cy={cy - 5} id="you" xmas />}{xmas && <circle className="fur" cx={cx + 18} cy={cy - 71} r="4.6" />}</g>; };

export type FloorData = { workers: Worker[]; papers: number; visits: { day: string; n: number }[]; live: number | null; comments: number; logged: boolean; cups: number; people?: number; dates?: number };
export type Fun = { talk: { id: string; text: string } | null; hop: string | null; lampOff: boolean; party: boolean; catOn: FloorId; catAwake: boolean; love: number; onLamp: () => void; onCat: () => void };

export function OfficeFloor({ id, data, sky, vibe, fun, onOpen }: { id: FloorId; data: FloorData; sky: Sky; vibe: Vibe; fun: Fun; onOpen: (id: string) => void }) {
  const w = (k: string) => data.workers.find(b => b.id === k), busy = (k: string) => w(k)?.state === "working", top = Math.max(1, ...data.visits.map(v => v.n));
  const things: [number, ReactNode][] = [], tags: ReactNode[] = [];
  const put = (d: number, n: ReactNode) => { things.push([d, <g key={things.length}>{n}</g>]); };
  const xmas = vibe === "christmas";
  const bot = (d: number, k: string, x: number, y: number, trim: string, me = w(k)) => {
    if (!me) return;
    const n = tags.length, go = stroll(me, n);
    put(d, <g {...go}><Bot x={x} y={y} w={me} onOpen={onOpen} trim={trim} xmas={xmas} hop={fun.hop === k} /></g>); tags.push(<Tag key={k} x={x} y={y} w={me} k={n} />);
    if (fun.talk?.id === k) says = <g key={fun.talk.text} {...go}><Bubble x={x} y={y} text={fun.talk.text} /></g>;
  };
  const lamp = { "4": [0.6, 6.9], "3": [0.6, 6.2], "2": [0.6, 7.8], "1": [0.5, 6.3], G: [0.5, 2.9] }[id], clip = `fl-${id}`;
  let says: ReactNode = null;
  let wall: ReactNode = null, rug: ReactNode = null;
  if (id === "4") {
    // The business floor: the calendar holds one card for every big day ahead, the board shows the real visits.
    wall = <><Window side="l" at={1} sky={sky} /><Window side="l" at={3.9} sky={sky} />
      <OnRight x={0.8} z={2.75}><rect className="cal" width="66" height="56" rx="3" /><rect className="calT" width="66" height="13" rx="3" />{Array.from({ length: 8 }, (_, k) => <rect key={k} className={"calD" + (k < (data.dates ?? 0) ? " on" : "")} x={7 + (k % 4) * 14} y={20 + Math.floor(k / 4) * 17} width="10" height="11" rx="2" />)}</OnRight>
      <OnRight x={4.2} z={2.8}><rect className="tv" width="124" height="58" rx="4" />{data.visits.length > 1 ? <path className="trend" d={data.visits.map((v, k) => `${k ? "L" : "M"}${9 + (k * 106) / (data.visits.length - 1)} ${50 - (v.n / top) * 40}`).join("")} /> : <text className="tvT" x="62" y="34" textAnchor="middle">Ruang bisnis</text>}</OnRight></>;
    rug = poly("rug", [2.6, 2.9], [7.2, 2.9], [7.2, 6.3], [2.6, 6.3]);
    put(1.1, <Plant x={0.35} y={0.35} />); put(3.4, <Box x={2.7} y={0.35} w={1.05} d={0.7} h={1.5} c="rack" />);
    put(6.6, <Desk x={6.3} y={0.8} on={busy("analyst") || data.logged} two />);
    for (const a of [3.3, 5]) put(a + 2.6, <Box x={a} y={2.75} w={0.7} d={0.6} h={0.5} c="seat" />);
    put(8.9, <><Box x={3} y={3.6} w={3.4} d={1.7} h={0.74} c="oak" />{[[3.35, 3.9], [4.5, 4.3], [5.5, 3.85]].map(([a, b], k) => <Box key={k} x={a} y={b} z={0.74} w={0.55} d={0.4} h={0.05} c={k === 1 ? "mon" : "paper"} />)}</>);
    for (const a of [3.3, 5]) put(a + 6.4, <Box x={a} y={5.65} w={0.7} d={0.6} h={0.5} c="seat" />);
    bot(5, "guide", 2.5, 2.7, "mint"); bot(8.3, "analyst", 7.1, 2.8, "sky"); bot(9.4, "planner", 1.9, 7.5, "gold"); bot(13.9, "partner", 8, 6.2, "violet"); bot(12.5, "clerk", 4.6, 7.9, "sky");
    put(7.6, <Lamp onTap={fun.onLamp} x={0.6} y={6.9} />);
  }
  if (id === "3") {
    wall = <><Window side="l" at={1.2} sky={sky} /><Window side="l" at={4.7} sky={sky} />
      <OnRight x={5.1} z={2.75}><rect className="tv" width="102" height="56" rx="4" /><text className="tvN" x="51" y="31" textAnchor="middle">{data.logged && data.visits.length ? data.visits[data.visits.length - 1].n : "R4L"}</text><text className="tvT" x="51" y="47" textAnchor="middle">{data.logged ? "dilihat hari ini" : "kantor pusat"}</text></OnRight>
      <OnRight x={1.2} z={2.6}><rect className="frame" width="42" height="42" rx="3" /><circle className="ring" cx="21" cy="21" r="13" /><circle className="ring" cx="21" cy="21" r="7" /><path className="beam" d="M21 21 31 10" /></OnRight>
      {data.logged && <g className="hot" role="button" tabIndex={0} aria-label={`Rak piala: ${data.cups} piala`} onClick={() => onOpen("cups")} onKeyDown={e => { if (e.key === "Enter") onOpen("cups"); }}><OnRight x={3.15} z={2.55}><rect className="hit" x="-4" y="-6" width="52" height="62" />{Array.from({ length: Math.min(6, data.cups) }, (_, k) => <path key={k} className="cup" transform={`translate(${3 + (k % 3) * 15} ${Math.floor(k / 3) * 27})`} d="M0 2H11V7Q11 12 7 13V16H9V18H2V16H4V13Q0 12 0 7Z" />)}<path className="shelf" d="M-1 20H46M-1 47H46" /></OnRight></g>}</>;
    rug = <>{poly("rug", [0.9, 2.2], [4.7, 2.2], [4.7, 6.6], [0.9, 6.6])}<ellipse className="rug" cx={X(7, 4.4)} cy={Y(7, 4.4)} rx="78" ry="39" /></>;
    put(1.2, <Plant x={0.35} y={0.35} />); put(7.6, <Plant x={0.4} y={7.4} />);
    put(4.6, <Box x={1.5} y={2.5} w={0.9} d={0.9} h={0.55} c="seat" />);
    if (data.logged) put(5.3, <Person x={2.2} y={3.1} xmas={xmas} />);
    put(7.3, <g className="hot" role="button" tabIndex={0} aria-label={`Mejamu: ${data.papers} menunggu`} onClick={() => onOpen("desk")} onKeyDown={e => { if (e.key === "Enter") onOpen("desk"); }}><Box x={1.2} y={4.1} w={3} d={1.3} h={0.8} c="oak" /><Box x={1.5} y={4.4} z={0.8} w={0.8} d={0.7} h={0.06} c="tray" />{Array.from({ length: Math.min(8, data.papers) }, (_, k) => <Box key={k} x={1.56} y={4.46} z={0.86 + k * 0.09} w={0.68} d={0.58} h={0.07} c="paper" />)}<Box x={3} y={4.35} z={0.8} w={0.75} d={0.5} h={0.05} c="mon" />{data.papers > 0 && <g className="count"><circle cx={X(1.9, 4.7)} cy={Y(1.9, 4.7, 1.6 + Math.min(8, data.papers) * 0.09)} r="13" /><text x={X(1.9, 4.7)} y={Y(1.9, 4.7, 1.6 + Math.min(8, data.papers) * 0.09) + 6} textAnchor="middle">{data.papers}</text></g>}</g>);
    for (const [a, b] of [[5.9, 2.7], [7.6, 2.7]]) put(a + b, <Box x={a} y={b} w={0.7} d={0.6} h={0.5} c="seat" />);
    put(11.3, <Box x={5.6} y={3.6} w={2.9} d={1.5} h={0.72} c="wood" />);
    for (const [a, b] of [[5.9, 5.5], [7.6, 5.5]]) put(a + b + 0.8, <Box x={a} y={b} w={0.7} d={0.6} h={0.5} c="seat" />);
    bot(9.6, "sniffer", 2.4, 7.3, "mint"); bot(10.4, "editor", 8.4, 2.4, "violet");
    bot(13.4, "brain", 4.9, 7.3, "gold"); bot(15.1, "designer", 8.9, 6, "violet");
    put(6.9, <Lamp onTap={fun.onLamp} x={0.6} y={6.2} />);
  }
  if (id === "2") {
    wall = <><Window side="l" at={5.4} sky={sky} />
      <OnRight x={3.1} z={2.8}><rect className="tv" width="156" height="60" rx="4" />{data.visits.map((v, k) => <rect key={v.day} className={"vb" + (k === data.visits.length - 1 ? " now" : "")} x={9 + k * 10} y={52 - (v.n / top) * 42} width="7" height={Math.max(1.5, (v.n / top) * 42)} rx="1.5" />)}</OnRight>
      <OnLeft y={4.7} z={2.75}><rect className="cork" width="104" height="54" rx="3" />{Array.from({ length: Math.min(6, data.comments + 1) }, (_, k) => <rect key={k} className={"note n" + (k % 3)} x={9 + (k % 3) * 31} y={7 + Math.floor(k / 3) * 23} width="25" height="18" />)}</OnLeft></>;
    rug = poly("rug", [4.6, 4.2], [8.9, 4.2], [8.9, 7.9], [4.6, 7.9]);
    put(1.6, <Decor vibe={vibe} x={1.1} y={1.1} />);
    put(4.7, <Desk x={3.9} y={1.3} on={data.logged} two />); 
    put(7, <Desk x={1.3} y={4.4} on />); bot(8.4, "alerts", 1.9, 6.5, "violet"); bot(8.2, "speaker", 5.2, 3.3, "gold");
    put(8.45, <Lamp onTap={fun.onLamp} x={0.6} y={7.8} />);
    // Reception: one letter in the tray for everybody who is waiting for an answer.
    put(12.6, <><Box x={3.5} y={7.3} w={1.9} d={0.75} h={0.72} c="wood" />{Array.from({ length: Math.min(6, data.people ?? 0) }, (_, k) => <Box key={k} x={3.75} y={7.45} z={0.72 + k * 0.07} w={0.6} d={0.42} h={0.05} c="paper" />)}</>); bot(15.3, "host", 7.4, 7.9, "mint");
    put(11, <><Box x={7.6} y={4.3} w={0.9} d={2.9} h={0.45} c="sofa" /><Box x={8.35} y={4.3} z={0.45} w={0.2} d={2.9} h={0.5} c="sofa" /></>);
    put(12, <g className="hot" role="button" tabIndex={0} aria-label="Meja Feed" onClick={() => onOpen("feed")} onKeyDown={e => { if (e.key === "Enter") onOpen("feed"); }}><Box x={5.2} y={5} w={1.6} d={1.6} h={0.5} c="oak" /><Box x={5.6} y={5.4} z={0.5} w={0.75} d={0.5} h={0.05} c="mon" /></g>);
  }
  if (id === "1") {
    const cx = X(4.8, 4), cy = Y(4.8, 4, 0.75);
    wall = <><OnRight x={5.6} z={2.8}><rect className="map" width="84" height="58" rx="3" /><path className="mapL" d="M8 41 24 30 38 36 55 17 76 24M12 14 30 20 49 47 72 43" /><circle className="pin" cx="38" cy="36" r="4" /><circle className="pin" cx="55" cy="17" r="4" /></OnRight><Window side="r" at={0.9} sky={sky} /><Window side="l" at={3.2} sky={sky} /></>;
    put(3.6, <><Box x={0.5} y={1.5} w={2.7} d={0.95} h={0.62} c="belt" />{[0, 1, 2].map(k => <g key={k} className={"parcel" + (busy("collector") ? " go" : "")} style={{ animationDelay: `${k * 1.1}s` }}><Box x={0.6 + (busy("collector") ? 0 : k * 0.9)} y={1.68} z={0.62} w={0.55} d={0.55} h={0.45} c="box" /></g>)}</>);
    bot(5.6, "collector", 1, 4.7, "mint");
    bot(8.8, "mapper", 7.6, 1.5, "sky");
    put(9.6, <g className="hot" role="button" tabIndex={0} aria-label="Meja radar" onClick={() => onOpen("live")} onKeyDown={e => { if (e.key === "Enter") onOpen("live"); }}><path className="tubL" d={`M${cx - 74} ${cy}v18a74 37 0 0 0 148 0v-18z`} /><ellipse className="tub" cx={cx} cy={cy} rx="74" ry="37" /><ellipse className="dish" cx={cx} cy={cy} rx="66" ry="33" />{[44, 22].map(r => <ellipse key={r} className="dr" cx={cx} cy={cy} rx={r} ry={r / 2} />)}<g style={{ transform: `translate(${cx}px,${cy}px) scaleY(.5)` }}><path className="sweep" d="M0 0 0-66A66 66 0 0 1 40-52Z" /></g>{[[-30, -8], [22, 6], [-6, 17], [36, -10], [-44, 7]].map(([a, b], k) => <circle key={k} className="blip" style={{ animationDelay: `${k * 0.7}s` }} cx={cx + a} cy={cy + b} r="3" />)}{data.live !== null && <text className="dishN" x={cx} y={cy + 8} textAnchor="middle">{data.live.toLocaleString("id-ID")}</text>}</g>);
    put(11.9, <><Box x={8.1} y={5.2} w={0.95} d={0.75} h={1.75} c="pumpB" /><g className="scr on">{poly("s", [8.2, 5.96, 1.1], [8.95, 5.96, 1.1], [8.95, 5.96, 1.55], [8.2, 5.96, 1.55])}</g><path className="hose" d={`M${pt(9.05, 5.5, 1.3)}q18 8 8 30`} /></>);
    bot(15, "pump", 8.3, 7.6, "gold");
    bot(13, "checker", 5.3, 7.9, "violet"); bot(11.1, "explorer", 2.2, 8.1, "gold");
    put(7, <Lamp onTap={fun.onLamp} x={0.5} y={6.3} />);
  }
  if (id === "G") {
    wall = <><OnRight x={5.4} z={2.85}>{[0, 1, 2].map(k => <g key={k}><rect className="tv" x={k * 33} width="30" height="26" rx="2" /><rect className="tv" x={k * 33} y="29" width="30" height="26" rx="2" /><path className={"wave" + (busy("watch") ? " go" : "")} d={`M${k * 33 + 4} 14l5-5 5 9 5-7 6 3`} /><circle className="ok" cx={k * 33 + 15} cy="42" r="4" /></g>)}</OnRight><Window side="l" at={5.6} w={1.7} sky={sky} /></>;
    [0, 1, 2].forEach(k => put(2 + k * 0.4, <g className="hot" role="button" tabIndex={k ? -1 : 0} aria-label="Server" onClick={() => onOpen("server")}><Box x={0.5 + k * 1.35} y={0.6} w={1.15} d={1.1} h={2.3} c="rack" />{[0.4, 0.8, 1.2, 1.6, 2].map((z, j) => <circle key={z} className={"led l" + ((k + j) % 3)} cx={X(0.8 + k * 1.35, 1.72)} cy={Y(0.8 + k * 1.35, 1.72, z)} r="2.6" />)}</g>));
    put(8.6, <Desk x={5.6} y={2.3} on two />); bot(11.7, "watch", 8.3, 3.5, "sky"); bot(14.6, "engineer", 8.2, 6.2, "gold");
    put(7, <Desk x={1.2} y={4} on />); bot(8.3, "claude", 1.9, 6.2, "mint", { id: "claude", name: "Claude", state: "idle" });
    put(4.6, <Lamp onTap={fun.onLamp} x={0.5} y={2.9} />);
    put(13.2, <><Box x={6.9} y={6.5} w={0.62} d={0.62} h={0.55} c="box" /><Box x={6.95} y={6.55} z={0.55} w={0.5} d={0.5} h={0.4} c="box" /></>); bot(14, "janitor", 5.2, 8, "violet");
  }
  if (fun.catOn === id) { const [a, b] = CAT_AT[id]; put(a + b, <Cat x={a} y={b} awake={fun.catAwake} love={fun.love} onTap={fun.onCat} />); }
  things.sort((a, b) => a[0] - b[0]);
  return (
    <svg className={`fl ${sky.light}${fun.lampOff ? " off" : ""}${fun.party ? " party" : ""}`} viewBox="-3 4 488 344" role="group" aria-label="Lantai kantor">
      {poly("slabL", [0, D, 0], [W, D, 0], [W, D, -0.5], [0, D, -0.5])}{poly("slabR", [W, 0, 0], [W, D, 0], [W, D, -0.5], [W, 0, -0.5])}
      {poly("wallR", [0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H])}{poly("wallL", [0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H])}{poly("cap", [0, 0, H], [W, 0, H], [W, -0.16, H], [-0.16, -0.16, H], [-0.16, D, H], [0, D, H])}
      {poly("floor", [0, 0], [W, 0], [W, D], [0, D])}{Array.from({ length: 8 }, (_, k) => <path key={k} className="grain" d={`M${pt(0, k + 1)}L${pt(W, k + 1)}`} />)}
      <clipPath id={clip}>{poly("floor", [0, 0], [W, 0], [W, D], [0, D])}</clipPath><ellipse className="pool" clipPath={`url(#${clip})`} cx={X(lamp[0], lamp[1])} cy={Y(lamp[0], lamp[1]) + 10} rx="120" ry="60" />{poly("spill", [0.2, 1], [3.6, 2.8], [3.6, 5.4], [0.2, 3.6])}{rug}{wall}{fun.party && <g className="disco" clipPath={`url(#${clip})`}>{[[150, 190], [300, 170], [240, 270], [360, 240]].map(([a, b], k) => <ellipse key={k} className={"d" + k} cx={a} cy={b} rx="78" ry="39" />)}</g>}{things.map(t => t[1])}{tags}{says}
    </svg>
  );
}

/** The whole building at once: every floor with its people, one press opens it. */
export function OfficeTower({ floors, data, sky, vibe, fun, onPick }: { floors: { id: FloorId; name: string; line: string }[]; data: FloorData; sky: Sky; vibe: Vibe; fun: Fun; onPick: (f: FloorId) => void }) {
  return <div className="tower">{floors.map(f => <button key={f.id} type="button" onClick={() => onPick(f.id)} aria-label={`Lantai ${f.id}: ${f.name}. ${f.line}`}><span inert><OfficeFloor id={f.id} data={data} sky={sky} vibe={vibe} fun={fun} onOpen={() => {}} /></span><em><b>{f.name}</b>{f.line}</em></button>)}</div>;
}
