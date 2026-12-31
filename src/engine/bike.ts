import { Geo, empty, merge, tube, lathe, loft, box, sphere, grid } from './geom';
import { V3, hex, translate, chain, rotZ, rotX, rotY, M4 } from './math';
import type { Mat, Paint, Renderer, Draw } from './gl';
import { BikeId, FinishId, FINISHES } from '../lib/data';

export const paintFor = (f: FinishId): Paint => {
  const x = FINISHES.find((q) => q.id === f)!;
  return { paint: hex(x.paint), panel: hex(x.panel), trim: hex(x.trim) };
};

export const MATS: Record<string, Mat> = {
  paint: { color: [1, 0.4, 0], slot: 1, rough: 0.18, metal: 0.15 },
  panel: { color: [0.9, 0.9, 0.9], slot: 2, rough: 0.2, metal: 0.15 },
  trim: { color: [0.1, 0.1, 0.1], slot: 3, rough: 0.3, metal: 0.1 },
  black: { color: [0.085, 0.085, 0.095], rough: 0.45, metal: 0.25 },
  matte: { color: [0.11, 0.11, 0.12], rough: 0.85 },
  rubber: { color: [0.06, 0.06, 0.065], rough: 0.92 },
  engine: { color: [0.2, 0.2, 0.22], rough: 0.38, metal: 0.75 },
  alu: { color: [0.68, 0.69, 0.72], rough: 0.3, metal: 0.95 },
  steel: { color: [0.82, 0.8, 0.77], rough: 0.14, metal: 1 },
  gold: { color: [0.82, 0.6, 0.25], rough: 0.25, metal: 1 },
  lamp: { color: [0.95, 0.97, 1], rough: 0.05, emit: 0.7 },
  tail: { color: [1, 0.08, 0.05], rough: 0.2, emit: 0.4 },
  glass: { color: [0.55, 0.65, 0.72], rough: 0.02, metal: 0.6, alpha: 0.32 },
};

export type Part = 'rearWheel' | 'frontWheel' | 'frame' | 'engine' | 'exhaust' | 'tank' | 'seat' | 'tail' | 'forks' | 'swingarm' | 'fairing' | 'bars';
type Bag = Map<string, { part: Part; mat: string; geo: Geo }>;

type Spec = {
  R: number; rearW: number; frontW: number; wire: boolean; knobs: boolean; rim: string;
  seatY: number; headX: number; headY: number; barY: number; kind: 'adv' | 'naked' | 'enduro' | 'sport';
};
const SPECS: Record<BikeId, Spec> = {
  ridge: { R: 0.45, rearW: 0.16, frontW: 0.105, wire: false, knobs: false, rim: 'black', seatY: 0.98, headX: 0.52, headY: 1.14, barY: 1.36, kind: 'adv' },
  fang: { R: 0.43, rearW: 0.2, frontW: 0.12, wire: false, knobs: false, rim: 'black', seatY: 0.94, headX: 0.5, headY: 1.06, barY: 1.2, kind: 'naked' },
  scrub: { R: 0.46, rearW: 0.12, frontW: 0.085, wire: true, knobs: true, rim: 'black', seatY: 1.1, headX: 0.52, headY: 1.2, barY: 1.44, kind: 'enduro' },
  trail: { R: 0.45, rearW: 0.13, frontW: 0.09, wire: true, knobs: true, rim: 'black', seatY: 1.03, headX: 0.52, headY: 1.15, barY: 1.37, kind: 'enduro' },
  dart: { R: 0.42, rearW: 0.17, frontW: 0.115, wire: false, knobs: false, rim: 'paint', seatY: 0.9, headX: 0.5, headY: 1.02, barY: 1.07, kind: 'sport' },
};
export const wheelRadius = (id: BikeId) => SPECS[id].R;
export const headlightOf = (id: BikeId): V3 => [SPECS[id].headX + 0.3, SPECS[id].headY - 0.03, 0];

function wheel(put: (p: Part, m: string, g: Geo, x?: M4) => void, part: Part, cx: number, s: Spec, w: number) {
  const R = s.R, at = translate(cx, R, 0), h = w / 2;
  const tyreIn = R - (s.knobs ? 0.1 : 0.085);
  const prof: [number, number][] = [];
  for (let k = 0; k <= 14; k++) { const a = -Math.PI * 0.72 + (k / 14) * Math.PI * 1.44; prof.push([tyreIn + 0.012 + Math.cos(a) * (R - tyreIn - 0.012) * (Math.cos(a) > 0 ? 1 : 0.3), Math.sin(a) * h * 1.12]); }
  put(part, 'rubber', lathe(prof, 64), at);
  if (s.knobs) for (let k = 0; k < 44; k++) for (const z of [-0.55, 0.55]) {
    const a = (k / 44) * Math.PI * 2 + (z > 0 ? 0.07 : 0);
    put(part, 'rubber', box(R - 0.004, 0, z * h, 0.032, 0.035, w * 0.36), chain(at, rotZ(a)));
  }
  put(part, s.rim, lathe([[tyreIn + 0.02, -h * 0.75], [tyreIn - 0.02, -h * 0.7], [tyreIn - 0.035, 0], [tyreIn - 0.02, h * 0.7], [tyreIn + 0.02, h * 0.75]], 56), at);
  put(part, 'paint', lathe([[tyreIn - 0.006, h * 0.78], [tyreIn + 0.012, h * 0.78]], 56), at);
  put(part, 'paint', lathe([[tyreIn - 0.006, -h * 0.78], [tyreIn + 0.012, -h * 0.78]], 56), at);
  put(part, 'alu', tube([[0, 0, -h * 0.9], [0, 0, h * 0.9]], 0.055, 16), at);
  put(part, 'black', tube([[0, 0, -h - 0.05], [0, 0, h + 0.05]], 0.03, 10), at);
  if (s.wire) for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2, b = a + (k % 2 ? 0.55 : -0.55), z = (k % 4 < 2 ? 1 : -1) * h * 0.55;
    put(part, 'alu', tube([[Math.cos(a) * 0.05, Math.sin(a) * 0.05, z], [Math.cos(b) * (tyreIn - 0.025), Math.sin(b) * (tyreIn - 0.025), 0]], 0.0045, 4), at);
  }
  else for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, r = tyreIn - 0.02;
    for (const d of [-0.16, 0.16]) put(part, s.rim, tube([[Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0], [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0], [Math.cos(a + d) * r, Math.sin(a + d) * r, 0]], 0.016, 8), at);
  }
  const discR = part === 'frontWheel' ? R * 0.52 : R * 0.36;
  for (const z of part === 'frontWheel' && !s.wire ? [-h * 0.95, h * 0.95] : [h * 0.95]) {
    put(part, 'steel', lathe([[discR * 0.72, z], [discR, z], [discR, z + 0.008], [discR * 0.72, z + 0.008]], 48), at);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; put(part, 'alu', tube([[Math.cos(a) * 0.05, Math.sin(a) * 0.05, z], [Math.cos(a + 0.35) * discR * 0.75, Math.sin(a + 0.35) * discR * 0.75, z]], 0.008, 5), at); }
    put(part, 'paint', loft([[-0.05, 0.035, -0.035, 0.025], [0, 0.05, -0.045, 0.032], [0.05, 0.035, -0.035, 0.025]], 4, 12), chain(at, rotZ(part === 'frontWheel' ? 2.5 : 0.7), translate(discR * 0.92, 0, z), rotZ(1.57)));
  }
}

export function bikeGeometry(id: BikeId): { part: Part; mat: string; geo: Geo }[] {
  const s = SPECS[id], R = s.R, K = s.kind;
  const bag: Bag = new Map();
  const put = (part: Part, m: string, g: Geo, x?: M4) => {
    const key = part + ':' + m;
    if (!bag.has(key)) bag.set(key, { part, mat: m, geo: empty() });
    merge(bag.get(key)!.geo, g, x);
  };
  const both = (part: Part, m: string, make: (z: number) => Geo) => { put(part, m, make(1)); put(part, m, make(-1)); };
  const sy = s.seatY, hx = s.headX, hy = s.headY;

  wheel(put, 'rearWheel', -1, s, s.rearW);
  wheel(put, 'frontWheel', 1, s, s.frontW);

  // forks, clamps and steering
  const fz = s.frontW / 2 + 0.05;
  const along = (t: number, z: number): V3 => [1 + (hx - 1) * t, R + (hy + 0.08 - R) * t, z];
  both('forks', K === 'enduro' ? 'alu' : 'steel', (z) => tube([along(0, z * fz), along(0.5, z * fz)], 0.028));
  both('forks', K === 'naked' || K === 'sport' ? 'black' : 'trim', (z) => tube([along(0.45, z * fz), along(1.02, z * fz)], 0.043, 14));
  both('forks', 'gold', (z) => tube([along(0.44, z * fz), along(0.48, z * fz)], 0.047, 14));
  both('forks', 'black', (z) => tube([along(0, z * fz * 1.3), along(0.14, z * fz)], 0.035));
  for (const t of [0.78, 1.0]) put('forks', 'engine', box(0, 0, 0, 0.1, 0.05, fz * 2 + 0.11), chain(translate(...along(t, 0)), rotZ(0.45)));
  const by = s.barY, bx = hx - 0.06, bw = K === 'sport' ? 0.29 : 0.42;
  both('bars', 'black', (z) => tube([[hx, hy + 0.1, z * 0.04], [bx, by, z * 0.12], [bx - 0.03, by + 0.02, z * 0.24], [bx - 0.09, by - 0.01, z * bw]], 0.018, 8, true));
  both('bars', 'rubber', (z) => tube([[bx - 0.075, by - 0.003, z * (bw - 0.1)], [bx - 0.1, by - 0.012, z * (bw + 0.02)]], 0.029));
  both('bars', 'alu', (z) => tube([[bx - 0.02, by + 0.015, z * (bw - 0.12)], [bx + 0.05, by - 0.01, z * (bw - 0.02)]], 0.008, 6));
  if (K !== 'enduro') both('bars', 'black', (z) => {
    const g = tube([[bx - 0.03, by + 0.02, z * 0.22], [bx + 0.02, by + 0.16, z * (bw - 0.02)]], 0.009, 6);
    merge(g, loft([[bx - 0.03, by + 0.19, by + 0.15, 0.03], [bx + 0.02, by + 0.215, by + 0.135, 0.075], [bx + 0.06, by + 0.19, by + 0.15, 0.03]], 3), translate(0, 0, z * (bw + 0.02)));
    return g;
  });
  if (K === 'adv' || K === 'enduro') both('bars', K === 'adv' ? 'black' : 'panel', (z) => loft([[bx - 0.12, by + 0.035, by - 0.02, 0.015], [bx + 0.02, by + 0.07, by - 0.055, 0.04], [bx + 0.1, by + 0.03, by - 0.035, 0.02]], 2.2));

  // swingarm, chain, rear shock
  const pv: V3 = [-0.22, R + 0.07, 0], rz = s.rearW / 2 + 0.035;
  both('swingarm', K === 'enduro' ? 'alu' : 'black', (z) => tube([[pv[0], pv[1], z * rz], [-0.62, R + 0.06, z * rz], [-1, R, z * rz]], (t) => 0.045 - t * 0.012, 8));
  put('swingarm', 'matte', tube([[-1, R + 0.11, rz + 0.025], [-0.24, R + 0.15, rz + 0.025]], 0.012, 6));
  put('swingarm', 'matte', tube([[-1, R - 0.09, rz + 0.025], [-0.24, R + 0.01, rz + 0.025]], 0.012, 6));
  put('swingarm', 'alu', lathe([[0.03, 0], [0.11, 0], [0.11, 0.015], [0.03, 0.015]], 32), translate(-1, R, rz + 0.015));
  put('swingarm', 'paint', tube([[-0.45, R + 0.08, 0], [-0.3, sy - 0.16, 0]], 0.035, 12));
  for (let k = 0; k < 9; k++) { const t = 0.15 + k * 0.08; put('swingarm', 'steel', lathe([[0.042, 0], [0.06, 0.008], [0.042, 0.016]], 20), chain(translate(-0.45 + 0.15 * t, R + 0.08 + (sy - 0.24 - R) * t, 0), rotX(-1.57))); }

  // frame: trellis
  const fw = 0.14;
  const F = {
    head: [hx + 0.02, hy, 0] as V3, headLow: [hx + 0.11, hy - 0.2, 0] as V3,
    mid: [0.02, sy - 0.14, 0] as V3, low: [pv[0], pv[1] + 0.02, 0] as V3, belly: [0.36, 0.42, 0] as V3, back: [-0.34, sy - 0.14, 0] as V3, end: [-0.86, sy + 0.04, 0] as V3,
  };
  const zed = (p: V3, z: number): V3 => [p[0], p[1], z];
  put('frame', 'engine', tube([F.head, F.headLow], 0.06, 12));
  const frameMat = K === 'adv' || K === 'sport' || K === 'naked' || K === 'enduro' ? 'paint' : 'black';
  for (const z of [-fw, fw]) {
    const T = (a: V3, b: V3, za = z, zb = z, r = 0.026) => put('frame', frameMat, tube([zed(a, za), zed(b, zb)], r, 8));
    T(F.head, F.mid, z * 0.4, z); T(F.headLow, F.mid, z * 0.4, z); T(F.headLow, F.belly, z * 0.4, z * 0.8, 0.028); T(F.belly, F.low, z * 0.8, z); T(F.mid, F.low);
    T(F.head, [0.3, sy - 0.02, 0], z * 0.4, z * 0.85, 0.02); T([0.3, sy - 0.02, 0], F.mid, z * 0.85, z, 0.02); T([0.3, sy - 0.02, 0], F.headLow, z * 0.85, z * 0.5, 0.02);
    T(F.mid, F.back); T(F.back, F.end, z, z * 0.55, 0.022); T(F.low, F.end, z, z * 0.55, 0.018); T(F.low, F.back, z, z, 0.02);
    for (const p of [F.mid, F.low, F.back]) put('frame', 'black', tube([zed(p, z - 0.03), zed(p, z + 0.03)], 0.033, 10));
  }

  // engine
  const big = id === 'ridge' || id === 'fang';
  put('engine', 'engine', loft([[-0.27, 0.64, 0.38, 0.09], [-0.13, 0.7, 0.3, 0.13], [0.12, 0.68, 0.28, 0.13], [0.34, 0.6, 0.33, 0.09]], 3.2));
  const cylinders: [number, number][] = big ? [[0.2, -0.55], [-0.08, 0.45]] : [[0.08, -0.18]];
  for (const [x, a] of cylinders) {
    const base = chain(translate(x, 0.66, 0), rotZ(a));
    put('engine', 'engine', loft([[-0.09, 0.02, -0.02, 0.09], [0, 0.03, -0.03, 0.11], [0.09, 0.02, -0.02, 0.09]], 4), base);
    for (let k = 0; k < 5; k++) put('engine', 'engine', box(0, 0.04 + k * 0.035, 0, 0.19, 0.016, 0.22), base);
    put('engine', 'black', loft([[-0.1, 0.27, 0.2, 0.08], [0, 0.3, 0.2, 0.12], [0.1, 0.27, 0.2, 0.08]], 4), base);
  }
  for (const z of [1, -1]) {
    put('engine', 'black', lathe([[0, 0.055], [0.08, 0.05], [0.14, 0.02], [0.15, 0]], 32), chain(translate(0.01, 0.49, z * 0.13), z > 0 ? translate(0, 0, 0) : rotY(Math.PI)));
    put('engine', 'alu', lathe([[0.096, 0.047], [0.11, 0.042]], 32), chain(translate(0.01, 0.49, z * 0.13), z > 0 ? translate(0, 0, 0) : rotY(Math.PI)));
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; put('engine', 'steel', sphere([0.01 + Math.cos(a) * 0.125, 0.49 + Math.sin(a) * 0.125, z * 0.16], 0.011)); }
    put('engine', 'alu', tube([[-0.2, 0.43, z * 0.1], [-0.2, 0.43, z * 0.21]], 0.025));
  }
  both('frame', 'black', (z) => tube([[-0.25, 0.44, z * 0.2], [-0.33, 0.4, z * 0.22]], 0.014, 8));
  if (K !== 'enduro') {
    put('engine', 'matte', box(0.47, 0.74, 0, 0.05, 0.3, 0.32));
    for (let k = 0; k < 11; k++) put('engine', 'engine', box(0.5, 0.61 + k * 0.026, 0, 0.012, 0.008, 0.3));
  } else put('engine', 'alu', loft([[-0.2, 0.32, 0.27, 0.1], [0.05, 0.29, 0.22, 0.14], [0.36, 0.38, 0.33, 0.1]], 4));
  put('engine', 'black', tube([[0.3, 0.75, 0.12], [0.45, 0.86, 0.15], [0.45, 0.6, 0.12]], 0.022, 8, true));

  // exhaust
  const ez = s.rearW / 2 + 0.11;
  const hi = K === 'enduro';
  put('exhaust', 'steel', tube([[0.25, 0.68, 0.1], [0.45, 0.55, 0.14], [0.42, 0.3, 0.14], [0.1, hi ? 0.42 : 0.24, 0.15], [-0.25, hi ? 0.66 : 0.3, ez - 0.02], [-0.55, hi ? sy - 0.22 : 0.45, ez]], 0.035, 12, true));
  const muffler: [V3, V3] = hi ? [[-0.55, sy - 0.22, ez], [-1.1, sy - 0.06, ez]] : K === 'sport' || K === 'naked' ? [[-0.3, 0.3, ez - 0.02], [-0.72, 0.47, ez]] : [[-0.5, 0.45, ez], [-1.12, 0.74, ez]];
  const lp = (t: number): V3 => [0, 1, 2].map((a) => muffler[0][a] + (muffler[1][a] - muffler[0][a]) * t) as V3;
  put('exhaust', 'alu', tube([lp(0), lp(0.18), lp(0.95)], (t) => 0.04 + 0.04 * Math.min(1, t * 2), 18));
  put('exhaust', 'black', tube([lp(0.93), lp(1.04)], 0.066, 18));
  put('exhaust', 'black', tube([lp(0.36), lp(0.42)], 0.087, 18));

  // bodywork
  if (K === 'naked') {
    put('tank', 'paint', loft([[-0.2, sy - 0.02, sy - 0.14, 0.09], [-0.02, sy + 0.14, sy - 0.14, 0.17], [0.2, sy + 0.21, sy - 0.1, 0.22], [0.42, sy + 0.15, sy - 0.06, 0.18], [0.52, sy + 0.08, sy - 0.02, 0.09]], 2.8));
    put('tank', 'trim', loft([[-0.1, sy + 0.105, sy + 0.06, 0.05], [0.18, sy + 0.232, sy + 0.17, 0.085], [0.4, sy + 0.175, sy + 0.12, 0.06]], 3));
    both('fairing', 'paint', (z) => loft([[0.1, 0.84, 0.77, 0.008], [0.34, sy + 0.07, 0.72, 0.03], [0.55, sy + 0.04, 0.82, 0.025], [0.66, 0.95, 0.91, 0.006]], 4));
    for (const k of ['fairing:paint']) { const g = bag.get(k)!.geo; const half = g.p.length / 2; for (let i = 0; i < g.p.length; i += 3) g.p[i + 2] += i < half ? 0.2 : -0.2; }
  } else if (K === 'adv') {
    put('tank', 'panel', loft([[-0.2, sy - 0.02, sy - 0.16, 0.1], [0, sy + 0.14, sy - 0.22, 0.19], [0.24, sy + 0.25, sy - 0.26, 0.25], [0.46, sy + 0.2, sy - 0.14, 0.2], [0.6, sy + 0.1, sy - 0.02, 0.1]], 3));
    put('tank', 'trim', loft([[-0.08, sy + 0.12, sy + 0.05, 0.06], [0.22, sy + 0.272, sy + 0.2, 0.1], [0.45, sy + 0.222, sy + 0.16, 0.07]], 3));
    both('fairing', 'paint', () => loft([[0.14, sy - 0.04, sy - 0.14, 0.008], [0.5, sy + 0.12, sy - 0.27, 0.02], [0.72, sy + 0.14, sy - 0.02, 0.012]], 4));
    { const g = bag.get('fairing:paint')!.geo, half = g.p.length / 2; for (let i = 0; i < g.p.length; i += 3) g.p[i + 2] += i < half ? 0.245 : -0.245; }
    put('fairing', 'panel', loft([[0.55, hy + 0.14, hy - 0.04, 0.15], [0.72, hy + 0.11, hy - 0.12, 0.14], [0.86, hy + 0.02, hy - 0.08, 0.07]], 3));
    put('fairing', 'glass', grid(16, 10, (u, v) => { const a = (u - 0.5) * 2; return [hx + 0.24 - v * 0.14 - a * a * 0.1, hy + 0.13 + v * 0.3, a * (0.16 - v * 0.05)]; }));
    put('fairing', 'black', loft([[0.8, hy - 0.08, hy - 0.16, 0.08], [1.05, hy - 0.16, hy - 0.2, 0.06], [1.24, hy - 0.24, hy - 0.27, 0.015]], 3));
    put('tail', 'black', tube([[-0.85, sy + 0.08, 0.16], [-1.2, sy + 0.12, 0.14], [-1.2, sy + 0.12, -0.14], [-0.85, sy + 0.08, -0.16]], 0.018, 8));
  } else if (K === 'sport') {
    put('tank', 'panel', loft([[-0.18, sy - 0.02, sy - 0.14, 0.09], [0.02, sy + 0.16, sy - 0.14, 0.17], [0.22, sy + 0.2, sy - 0.1, 0.2], [0.46, sy + 0.12, sy - 0.02, 0.13]], 2.6));
    put('fairing', 'panel', loft([[0.42, sy + 0.14, sy - 0.16, 0.17], [0.62, sy + 0.18, sy - 0.18, 0.19], [0.82, sy + 0.12, sy - 0.12, 0.14], [0.96, sy + 0.01, sy - 0.06, 0.04]], 2.8));
    both('fairing', 'panel', () => loft([[-0.14, 0.52, 0.34, 0.008], [0.14, 0.8, 0.27, 0.03], [0.46, 0.92, 0.36, 0.04], [0.68, 0.96, 0.66, 0.012]], 3.5));
    { const g = bag.get('fairing:panel')!.geo; const n = g.p.length; const loftN = n / 3; for (let i = loftN; i < n; i += 3) g.p[i + 2] += i < loftN * 2 ? 0.17 : -0.17; }
    both('fairing', 'paint', () => loft([[0.0, 0.5, 0.45, 0.005], [0.36, 0.67, 0.55, 0.02], [0.66, 0.86, 0.8, 0.005]], 4));
    { const g = bag.get('fairing:paint')!.geo, half = g.p.length / 2; for (let i = 0; i < g.p.length; i += 3) g.p[i + 2] += i < half ? 0.208 : -0.208; }
    put('fairing', 'glass', grid(14, 8, (u, v) => { const a = (u - 0.5) * 2; return [0.83 - v * 0.24 - a * a * 0.1, sy + 0.12 + v * 0.2, a * (0.13 - v * 0.04)]; }));
  } else {
    put('tank', 'panel', loft([[-0.12, sy, sy - 0.1, 0.07], [0.14, sy + 0.08, sy - 0.16, 0.12], [0.36, sy + 0.1, sy - 0.1, 0.11], [0.46, sy + 0.04, sy - 0.04, 0.06]], 2.6));
    both('fairing', 'panel', () => loft([[-0.02, sy - 0.02, sy - 0.14, 0.008], [0.3, sy + 0.07, sy - 0.36, 0.022], [0.56, sy + 0.12, sy - 0.2, 0.018], [0.7, sy + 0.02, sy - 0.05, 0.005]], 4));
    { const g = bag.get('fairing:panel')!.geo, half = g.p.length / 2; for (let i = 0; i < g.p.length; i += 3) g.p[i + 2] += i < half ? 0.17 : -0.17; }
    both('fairing', id === 'trail' ? 'trim' : 'paint', () => loft([[0.16, sy - 0.14, sy - 0.2, 0.004], [0.4, sy - 0.05, sy - 0.22, 0.012], [0.58, sy + 0.03, sy - 0.04, 0.004]], 4));
    { const g = bag.get('fairing:' + (id === 'trail' ? 'trim' : 'paint'))!.geo, half = g.p.length / 2; for (let i = 0; i < g.p.length; i += 3) g.p[i + 2] += i < half ? 0.195 : -0.195; }
    put('fairing', 'panel', loft([[hx + 0.12, hy + 0.14, hy - 0.14, 0.1], [hx + 0.21, hy + 0.12, hy - 0.12, 0.11], [hx + 0.27, hy + 0.04, hy - 0.08, 0.06]], 3.5));
  }

  // seat and tail
  const slim = K === 'enduro';
  put('seat', slim ? (id === 'scrub' ? 'trim' : 'matte') : 'matte', loft(slim
    ? [[-0.82, sy + 0.08, sy + 0.01, 0.06], [-0.4, sy + 0.035, sy - 0.06, 0.09], [0.05, sy + 0.06, sy - 0.04, 0.08], [0.24, sy + 0.11, sy + 0.02, 0.04]]
    : [[-0.74, sy + 0.14, sy + 0.08, 0.07], [-0.52, sy + 0.1, sy + 0.01, 0.11], [-0.34, sy + 0.01, sy - 0.08, 0.13], [-0.08, sy, sy - 0.08, 0.12], [0.06, sy + 0.08, sy - 0.02, 0.07]], 2.8));
  const tailMat = K === 'naked' ? 'trim' : 'panel';
  put('tail', tailMat, loft([[-1.08, sy + 0.14, sy + 0.08, 0.04], [-0.8, sy + 0.09, sy - 0.05, 0.11], [-0.46, sy - 0.01, sy - 0.14, 0.145], [-0.14, sy - 0.04, sy - 0.13, 0.1]], 3));
  both('tail', 'paint', (z) => tube([[-1.02, sy + 0.08, z * 0.065], [-0.7, sy + 0.01, z * 0.14], [-0.34, sy - 0.08, z * 0.15]], 0.012, 6, true));
  put('tail', 'tail', box(-1.085, sy + 0.11, 0, 0.02, 0.035, 0.08));
  put('tail', 'black', tube([[-0.98, sy + 0.05, 0], [-1.3, sy - 0.14, 0]], 0.025, 8));
  put('tail', 'matte', box(-1.33, sy - 0.2, 0, 0.015, 0.13, 0.18), chain(translate(-1.33, sy - 0.2, 0), rotZ(-0.3), translate(1.33, 0.2 - sy, 0)));
  both('tail', 'lamp', (z) => sphere([-1.2, sy - 0.07, z * 0.09], 0.025, 1.4, 0.8, 1));

  // front mudguard
  const arc = (r: number, a0: number, a1: number, w: number) => grid(20, 8, (u, v) => {
    const a = a0 + (a1 - a0) * u, q = (v - 0.5) * 2;
    return [1 + Math.cos(a) * (r - q * q * 0.035), R + Math.sin(a) * (r - q * q * 0.035), q * w * (1 - 0.25 * Math.abs(u - 0.5) * 2)];
  }, true);
  if (slim) {
    put('frontWheel', 'panel', grid(20, 8, (u, v) => { const q = (v - 0.5) * 2; return [hx - 0.02 + u * 0.82, hy - 0.16 - u * u * 0.17 + Math.sin(u * 3.1) * 0.07 - q * q * 0.035, q * (0.1 - u * u * 0.07)]; }, true));
    both('forks', 'panel', (z) => loft([[0, 0.02, -0.02, 0.012], [0.16, 0.04, -0.04, 0.02], [0.34, 0.025, -0.025, 0.012]], 4));
    { const g = bag.get('forks:panel')!.geo, half = g.p.length / 2, dir = [hx - 1, hy - R]; const len = Math.hypot(dir[0], dir[1]); for (let i = 0; i < g.p.length; i += 3) { const x = g.p[i], y = g.p[i + 1], t = x + 0.06; g.p[i] = 1 + (dir[0] / len) * t + (dir[1] / len) * y + 0.035; g.p[i + 1] = R + (dir[1] / len) * t - (dir[0] / len) * y; g.p[i + 2] += i < half ? fz + 0.02 : -fz - 0.02; } }
  } else {
    put('frontWheel', K === 'adv' ? 'panel' : 'paint', arc(R + 0.05, 0.55, 2.2, s.frontW / 2 + 0.02));
  }
  put('tail', 'black', grid(16, 6, (u, v) => { const a = 0.75 + u * 1.3, q = (v - 0.5) * 2; return [-1 + Math.cos(a) * (R + 0.06), R + Math.sin(a) * (R + 0.06), q * (s.rearW / 2)]; }, true));

  // headlight
  const lx = hx + 0.22, ly = hy - 0.02;
  if (K !== 'sport') {
    if (K !== 'enduro') put('fairing', 'black', loft([[lx - 0.12, ly + 0.1, ly - 0.07, 0.07], [lx, ly + 0.11, ly - 0.11, 0.12], [lx + 0.08, ly + 0.06, ly - 0.08, 0.08]], 3));
    put('fairing', 'lamp', loft([[lx + 0.06, ly + 0.04, ly - 0.06, 0.05], [lx + 0.095, ly + 0.015, ly - 0.045, 0.035]], 2.4));
    both('fairing', 'lamp', (z) => tube([[lx + 0.05, ly + 0.075, z * 0.03], [lx + 0.03, ly - 0.07, z * 0.095]], 0.009, 6));
  } else both('fairing', 'lamp', (z) => loft([[0.88, sy + 0.04, sy, 0.012], [0.93, sy + 0.025, sy - 0.015, 0.035], [0.97, sy, sy - 0.02, 0.008]], 2.4));
  if (K === 'sport') { const g = bag.get('fairing:lamp')!.geo, half = g.p.length / 2; for (let i = 0; i < g.p.length; i += 3) g.p[i + 2] += i < half ? 0.05 : -0.05; }

  // side stand
  put('frame', 'matte', tube([[-0.2, 0.36, -0.12], [-0.4, 0.035, -0.34]], 0.018, 8));
  return [...bag.values()];
}

export type BikeModel = { id: BikeId; parts: { part: Part; draw: Draw }[] };
const cache = new Map<BikeId, ReturnType<typeof bikeGeometry>>();
const geometryOf = (id: BikeId) => {
  if (!cache.has(id)) cache.set(id, bikeGeometry(id));
  return cache.get(id)!;
};
/** Do the heavy modelling while the intro covers the page, so no section freezes on first use. */
export function warmBikes() {
  const ids: BikeId[] = ['fang', 'ridge', 'dart', 'scrub', 'trail'];
  const idle: (f: () => void) => void = (window as any).requestIdleCallback ? (f) => (window as any).requestIdleCallback(f, { timeout: 250 }) : (f) => setTimeout(f, 40);
  const next = () => { const id = ids.shift(); if (!id) return; geometryOf(id); idle(next); };
  idle(next);
}
export function makeBike(r: Renderer, id: BikeId): BikeModel {
  return {
    id,
    parts: geometryOf(id).map((q) => ({ part: q.part, draw: { mesh: r.mesh(q.geo), mat: MATS[q.mat], model: translate(0, 0, 0), shadow: q.mat !== 'glass' } })),
  };
}
export function placeBike(b: BikeModel, m: M4, fade = 1) {
  for (const p of b.parts) { p.draw.model = m; p.draw.fade = fade; }
}
/** Opaque parts first, then glass. */
export const bikeDraws = (b: BikeModel) => b.parts.map((p) => p.draw).sort((a, z) => (z.mat.alpha ?? 1) - (a.mat.alpha ?? 1));