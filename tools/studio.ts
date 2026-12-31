// Offline asset studio: renders every image and video frame from the same 3D models the site uses.
import { Renderer, LOOK, Look } from '../src/engine/gl';
import { makeBike, placeBike, bikeDraws, paintFor, BikeModel } from '../src/engine/bike';
import { heroScene } from '../src/engine/hero';
import { BIKES, BikeId, FinishId } from '../src/lib/data';
import { rotY, chain, translate, pivotZ, V3 } from '../src/engine/math';
import { tube, sphere, empty, merge } from '../src/engine/geom';
import { fontsReady } from '../src/engine/tex';

const cv = document.createElement('canvas'); document.body.appendChild(cv);
const r = new Renderer(cv, { alpha: true, preserve: true, ratio: 1 });
const models = new Map<BikeId, BikeModel>();
const get = (id: BikeId) => { if (!models.has(id)) models.set(id, makeBike(r, id)); return models.get(id)!; };

// a simple rider, seated or standing on the pegs
const riderParts = () => {
  const suit = empty(), trim = empty(), helm = empty(), visor = empty();
  for (const s of [-1, 1]) {
    merge(suit, tube([[-0.34, 1.08, s * 0.1], [0.12, 0.92, s * 0.23]], 0.095, 12));
    merge(suit, tube([[0.12, 0.92, s * 0.23], [-0.08, 0.5, s * 0.25]], 0.07, 12));
    merge(trim, tube([[-0.1, 0.5, s * 0.25], [0.08, 0.44, s * 0.25]], 0.065, 10));
    merge(suit, tube([[-0.04, 1.54, s * 0.19], [0.2, 1.32, s * 0.33], [0.42, 1.25, s * 0.33]], 0.06, 10));
    merge(trim, sphere([0.43, 1.25, s * 0.33], 0.06));
  }
  merge(suit, tube([[-0.36, 1.06, 0], [-0.22, 1.32, 0], [-0.04, 1.54, 0]], (t) => 0.14 + Math.sin(t * 3) * 0.05, 16, true));
  merge(trim, tube([[-0.18, 1.42, -0.2], [-0.12, 1.46, 0], [-0.18, 1.42, 0.2]], 0.05, 10, true));
  merge(helm, sphere([0.08, 1.77, 0], 0.165, 1.1, 1, 1));
  merge(visor, sphere([0.17, 1.78, 0], 0.12, 0.85, 0.55, 1.12));
  return [[suit, { color: [0.09, 0.09, 0.1], rough: 0.6 }], [trim, { color: [1, 0.4, 0], rough: 0.4 }], [helm, { color: [0.93, 0.93, 0.95], rough: 0.15, metal: 0.2 }], [visor, { color: [0.05, 0.07, 0.1], rough: 0.03, metal: 0.8 }]] as const;
};
let rider: { mesh: any; mat: any; model: any }[] | null = null;

type Shot = { id: BikeId; yaw: number; finish?: FinishId; rider?: boolean; wheelie?: number; eye?: V3; at?: V3; fov?: number; look?: Partial<Look>; shadow?: boolean };
function paintBike(o: Shot, w: number, h: number, ss = 2) {
  cv.width = w * ss; cv.height = h * ss; r.w = w; r.h = h; r.ratio = ss;
  r.look = { ...LOOK, fogNear: 100, fogFar: 200, ...o.look };
  const aspect = w / h;
  const fov = o.fov ?? (2 * Math.atan(Math.max(1.0, 1.55 / aspect) / 5.6) * 180) / Math.PI;
  r.camera(o.eye ?? [0, 1.35, 5.6], o.at ?? [0, 0.72, 0], fov);
  r.begin(null, paintFor(o.finish ?? BIKES.find((b) => b.id === o.id)!.own));
  const bike = get(o.id);
  const m = chain(rotY(o.yaw), pivotZ(-1, 0, o.wheelie ?? 0));
  placeBike(bike, m);
  if (o.shadow !== false) for (const d of bikeDraws(bike)) if (d.shadow) r.draw(d, 'shadow');
  for (const d of bikeDraws(bike)) r.draw(d);
  if (o.rider) {
    rider ??= riderParts().map(([g, mat]) => ({ mesh: r.mesh(g), mat: mat as any, model: translate(0, 0, 0) }));
    for (const d of rider) r.draw({ ...d, model: m });
  }
}

type Bg = 'none' | 'dirt' | 'road' | 'sunset' | 'track' | 'yard' | 'studio';
const rnd = (n: number) => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
function backdrop(g: CanvasRenderingContext2D, w: number, h: number, kind: Bg, t: number) {
  if (kind === 'none') return;
  const hz = h * 0.56;
  const sky: Record<string, string[]> = { dirt: ['#6f9cc4', '#e9d9bc'], road: ['#6e7884', '#cfd4d6'], sunset: ['#3b2a55', '#ff9b4a'], track: ['#8fb4d8', '#eef2f4'], yard: ['#8aa6c2', '#e8e6e0'], studio: ['#141416', '#3a2a22'] };
  const gr = g.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, sky[kind][0]); gr.addColorStop(1, sky[kind][1]);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (kind === 'sunset') { g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(w * 0.72, hz - h * 0.07, h * 0.09, 0, 7); g.fill(); }
  g.filter = `blur(${w / 500}px)`;
  if (kind !== 'studio') for (let layer = 0; layer < 2; layer++) {
    g.fillStyle = { dirt: ['#8e8274', '#4f5e3a'], road: ['#7b8489', '#47513f'], sunset: ['#6a3a55', '#32202c'], track: ['#9aa6ad', '#566a4a'], yard: ['#a3a7a6', '#6d7168'] }[kind]![layer];
    g.beginPath(); g.moveTo(0, hz);
    for (let x = -100; x <= w + 100; x += 20) g.lineTo(x, hz - (layer ? 0.035 : 0.11) * h - Math.sin((x + t * w * (0.06 + layer * 0.15)) / (w * (layer ? 0.06 : 0.17))) * h * (layer ? 0.018 : 0.045));
    g.lineTo(w, hz); g.fill();
  }
  if (kind === 'yard') for (let k = 0; k < 3; k++) { g.fillStyle = ['#c9c2b4', '#a84f3a', '#d9d9d6'][k]; g.fillRect(w * (0.04 + k * 0.34), hz - h * 0.13, w * 0.24, h * 0.13); g.fillStyle = '#4a4a4c'; g.fillRect(w * (0.08 + k * 0.34), hz - h * 0.08, w * 0.08, h * 0.08); }
  g.filter = 'none';
  const ground: Record<string, string[]> = { dirt: ['#b08a5e', '#5a3d25'], road: ['#5b5d61', '#232427'], sunset: ['#4a2f34', '#161012'], track: ['#6a6c70', '#2b2c30'], yard: ['#8d8c89', '#46464a'], studio: ['#2a211c', '#08080a'] };
  const gg = g.createLinearGradient(0, hz, 0, h);
  gg.addColorStop(0, ground[kind][0]); gg.addColorStop(1, ground[kind][1]);
  g.fillStyle = gg; g.fillRect(0, hz, w, h - hz);
  // streaks: the ground rushes past
  if (kind !== 'studio') for (let k = 0; k < 500; k++) {
    const y = hz + Math.pow(rnd(k), 1.4) * (h - hz), d = (y - hz) / (h - hz);
    const len = w * (0.01 + d * 0.1), x = ((((rnd(k + 7) - t * (0.4 + d * 2.4)) % 1) + 1) % 1) * (w + len) - len;
    g.fillStyle = `rgba(${rnd(k + 3) > 0.5 ? '255,240,215' : '0,0,0'},${kind === 'yard' ? 0.07 : 0.14})`;
    g.fillRect(x, y, kind === 'yard' ? 3 : len, 1 + d * 3);
  }
  if (kind === 'road' || kind === 'track' || kind === 'sunset') for (let k = 0; k < 7; k++) {
    const x = (((k / 6 - t * 1.6) % 1.16) + 1.16) % 1.16 * w * 1.2 - w * 0.1;
    g.fillStyle = 'rgba(245,240,225,.85)'; g.fillRect(x, h * 0.86, w * 0.08, h * 0.012);
  }
  if (kind === 'track') for (let k = 0; k < 40; k++) { g.fillStyle = k % 2 ? '#d6301f' : '#f2f2f2'; g.fillRect((((k * 0.05 - t * 1.2) % 2) + 2) % 2 * w - w * 0.5, hz, w * 0.05, h * 0.022); }
}

const out = document.createElement('canvas');
function compose(o: Shot & { bg?: Bg; t?: number; smoke?: boolean }, w: number, h: number, type = 'image/webp') {
  paintBike(o, w, h);
  out.width = w; out.height = h;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  backdrop(g, w, h, o.bg ?? 'none', o.t ?? 0);
  g.drawImage(cv, 0, 0, w, h);
  if (o.smoke) for (let k = 0; k < 70; k++) {
    const age = (rnd(k) + (o.t ?? 0) * 1.4) % 1;
    const x = w * 0.3 - age * w * 0.3 + (rnd(k + 1) - 0.5) * w * 0.12, y = h * 0.67 - age * h * 0.2 * rnd(k + 2), rad = w * (0.02 + age * 0.11);
    const s = g.createRadialGradient(x, y, 0, x, y, rad);
    s.addColorStop(0, `rgba(235,232,228,${0.4 * (1 - age)})`); s.addColorStop(1, 'rgba(235,232,228,0)');
    g.fillStyle = s; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  if (o.bg && o.bg !== 'none') {
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  }
  return out.toDataURL(type, type === 'image/webp' ? 0.88 : 0.92);
}
(window as any).compose = compose;
(window as any).poster = async (w: number, h: number) => {
  await fontsReady();
  const c = document.createElement('canvas'); c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`; document.body.appendChild(c);
  await new Promise<void>((done) => {
    const s = heroScene(c, () => { s.render(0); (window as any).__poster = c.toDataURL('image/webp', 0.86); done(); }, { preserve: true });
  });
  return (window as any).__poster;
};
