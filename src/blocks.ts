import { Color, DirectionalLight, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, NeutralToneMapping, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShadowMaterial, Vector3, WebGLRenderer } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { UK } from "./ukBlocks";

/*
  The moving picture of the guide: one set of blocks that takes four shapes.
  map: the UK, height = how many finds. pound: "£0". tick: a tick. near: the ten miles around the visitor, one block for two miles, height = the finds in it.
  Drawn on the phone, only while something moves; nothing here is loaded before the guide is on screen.
*/
export type Shape = "map" | "pound" | "tick" | "near";
export type Spot = { east: number; north: number }; // miles from the visitor
type Tile = { x: number; z: number; h: number; s: number; v: number; gold?: boolean };

const STOPS: [Color, number][] = ([["#f1f6f3", 0], ["#c9efdf", 0.12], ["#6fd9b0", 0.34], ["#12a377", 0.56], ["#007a56", 0.72], ["#ffd27a", 0.7201], ["#ffb52e", 1]] as [string, number][]).map(([c, t]) => [new Color(c), t]);
const paint = (v: number, to: Color) => { for (let i = 1; i < STOPS.length; i++) if (v <= STOPS[i][1]) return to.copy(STOPS[i - 1][0]).lerp(STOPS[i][0], (v - STOPS[i - 1][1]) / (STOPS[i][1] - STOPS[i - 1][1])); return to.copy(STOPS[STOPS.length - 1][0]); };
const high = (v: number) => 0.34 + v * v * 4.6 + v * 1.1;
const N = UK.length, TOP = Math.log(256);
const PLATE_W = 27, PLATE_H = Math.floor(N / PLATE_W);
// The two signs as raised blocks on the plate: # green, o gold.
const POUND = [
  "....######.....oooo..",
  "...########...oooooo.",
  "...###..###..ooo..ooo",
  "...###.......ooo..ooo",
  "...###.......ooo..ooo",
  "########.....ooo..ooo",
  "########.....ooo..ooo",
  "...###.......ooo..ooo",
  "...###.......ooo..ooo",
  "...###.......ooo..ooo",
  "..###........ooo..ooo",
  "..###........ooo..ooo",
  "###########...oooooo.",
  "###########....oooo..",
];
const TICK = [
  "...............###", "..............####", ".............####.", "............####..", "...........####...", "..........####....", "###......####.....", "####....####......", ".####..####.......", "..########........", "...######.........", "....####..........", ".....##...........",
];
const plate = (art: string[], v: number): Tile[] => {
  const ox = Math.floor((PLATE_W - art[0].length) / 2), oy = Math.floor((PLATE_H - art.length) / 2), out: Tile[] = [];
  for (let i = 0; i < N; i++) { const c = i % PLATE_W, r = Math.floor(i / PLATE_W), m = art[r - oy]?.[c - ox], on = m === "#" || m === "o"; out.push({ x: c - (PLATE_W - 1) / 2, z: r - (PLATE_H - 1) / 2, h: on ? 2.3 : 0.34, s: r < PLATE_H ? 1 : 0.0001, v: m === "o" ? 1 : on ? v : 0 }); }
  return out;
};
const land: Tile[] = UK.map(([a, b, n]) => { const v = n ? Math.max(0.07, Math.log(1 + n) / TOP) : 0; return { x: b + 8.5, z: 267 - a, h: high(v), s: 1, v }; });
const around = (spots: Spot[]): Tile[] => {
  const side = 9, m = new Map<string, number>(); for (const p of spots) { const k = `${Math.round(p.east / 2)},${Math.round(-p.north / 2)}`; m.set(k, (m.get(k) ?? 0) + 1); }
  const max = Math.log(2 + Math.max(4, ...m.values())), out: Tile[] = [];
  for (let i = 0; i < N; i++) { const c = (i % side) - 4, r = Math.floor(i / side) - 4, ok = i < side * side && Math.hypot(c, r) <= 4.4, n = m.get(`${c},${r}`) ?? 0, me = !c && !r, v = me ? 1 : n ? Math.min(0.71, 0.1 + 0.6 * Math.log(1 + n) / max) : 0; out.push({ x: ok ? c * 1.02 : (i % 27) - 13, z: ok ? r * 1.02 : (Math.floor(i / 27) - 10), h: me ? 3.1 : 0.34 + v * 3, s: ok ? 1 : 0.0001, v, gold: me }); }
  return out;
};
// Where the camera stands for each shape: how far away, how high, and the point it looks at. [wide, tall] pictures differ in distance.
const VIEW: Record<Shape, { d: number; up: number; x: number; z: number; turn: number }> = {
  map: { d: 100, up: 0.62, x: 1.1, z: -1.2, turn: 0.1 }, pound: { d: 78, up: 0.9, x: 0, z: 0.2, turn: -0.16 }, tick: { d: 76, up: 0.88, x: 0, z: 0.2, turn: 0.16 }, near: { d: 30, up: 0.68, x: 0, z: -1.15, turn: 0.2 },
};
const soft = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10));
export const MOVE = 1500; // how long one change of shape takes, in ms

export function makeBlocks(canvas: HTMLCanvasElement) {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; r.toneMapping = NeutralToneMapping;
  const s = new Scene(), pm = new PMREMGenerator(r), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04); s.environment = env.texture; s.environmentIntensity = 0.55; pm.dispose();
  const sun = new DirectionalLight("#fff3df", 2.5); sun.position.set(-16, 30, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -0.0006; s.add(sun);
  const floor = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ color: "#0b3a2c", opacity: 0.14 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
  const geo = new RoundedBoxGeometry(0.86, 1, 0.86, 2, 0.15), mat = new MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3 }), mesh = new InstancedMesh(geo, mat, N), g = new Group(); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh); s.add(g);
  const cam = new PerspectiveCamera(20, 1, 1, 400), m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), k3 = new Vector3(), c1 = new Color(), gold = new Color("#ffb52e");
  let w = 1, h = 1, from: Tile[] = land.map(t => ({ ...t, h: 0.34, v: 0 })), to: Tile[] = from, fromV = VIEW.map, toV = VIEW.map, start = -1e9, now: Tile[] = from, view = { ...VIEW.map };
  // Height of the picture decides the distance: a wide, low picture needs the camera further back for the tall map.
  const fit = (d: number) => d * Math.max(1, 1.02 / Math.max(0.6, w / h));
  const draw = (t: number, sway = 0) => {
    const k = (t - start) / MOVE;
    now = to.map((b, i) => {
      const a = from[i], wait = Math.min(0.42, Math.hypot(b.x, b.z) * 0.026), e = soft((k - wait) / 0.56), hop = Math.sin(Math.PI * Math.min(1, Math.max(0, e))) * (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 0.5 ? 1.1 : 0.35), mix = (x: number, y: number) => x + (y - x) * e;
      const o: Tile = { x: mix(a.x, b.x), z: mix(a.z, b.z), h: mix(a.h, b.h), s: mix(a.s, b.s), v: mix(a.v, b.v), gold: b.gold };
      m4.compose(p.set(o.x, o.h * o.s / 2 + hop * o.s, o.z), q, k3.set(o.s, o.h * o.s, o.s)); mesh.setMatrixAt(i, m4);
      paint(a.v, c1).lerp(b.gold ? gold : paint(b.v, new Color()), e); mesh.setColorAt(i, c1); return o;
    });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const e = soft(k), mv = (n: "d" | "up" | "x" | "z" | "turn") => fromV[n] + (toV[n] - fromV[n]) * e; view = { d: mv("d"), up: mv("up"), x: mv("x"), z: mv("z"), turn: mv("turn") };
    const size = view.d * 0.27; Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
    g.rotation.y = view.turn + sway; const d = fit(view.d), y = Math.sin(view.up), z = Math.cos(view.up); cam.position.set(view.x, d * y, view.z + d * z); cam.lookAt(view.x, 0, view.z); g.updateMatrixWorld(); cam.updateMatrixWorld(); r.render(s, cam);
  };
  return {
    size(cw: number, ch: number, dpr: number) { w = cw; h = ch; r.setPixelRatio(dpr); r.setSize(cw, ch, false); cam.aspect = cw / ch; cam.updateProjectionMatrix(); },
    go(shape: Shape, t: number, spots: Spot[] = [], calm = false) { from = now; fromV = view; to = shape === "map" ? land : shape === "pound" ? plate(POUND, 0.56) : shape === "tick" ? plate(TICK, 0.56) : around(spots); toV = VIEW[shape]; start = calm ? -1e9 : t; },
    draw,
    busy: (t: number) => t - start < MOVE + 60,
    /** Where a point around the visitor stands on the picture, in CSS pixels, at the top of its block. */
    at(spot: Spot) { const c = Math.round(spot.east / 2), n = Math.round(-spot.north / 2), b = now.find(x => x.s > 0.5 && Math.abs(x.x - c * 1.02) < 0.2 && Math.abs(x.z - n * 1.02) < 0.2); if (!b) return null; const v = p.set(b.x, b.h, b.z).applyMatrix4(g.matrixWorld).project(cam); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; },
    end() { geo.dispose(); mat.dispose(); mesh.dispose(); floor.geometry.dispose(); env.dispose(); room.dispose(); r.dispose(); },
  };
}
