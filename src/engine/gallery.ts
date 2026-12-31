import { Renderer, loop, LOOK, Draw, Mat } from './gl';
import { grid, quad, lathe } from './geom';
import { BikeModel, makeBike, bikeDraws, paintFor } from './bike';
import { V3, hex, mat, translate, rotY, rotX, chain, clamp01, smooth, lerp } from './math';
import { canvasTex, fitText, textCanvas, fontsReady, loadImage } from './tex';
import { BIKES, BikeId } from '../lib/data';

const START = -8, END = 72, STEP = 0.1, H = 3.75;
export const ROOM_AT = [0, 20, 40, 58];
export const PHOTOS: [string, string][] = [['Superman', 'hands off, feet off, nothing but sky'], ['Flat out', 'through the smoke, still on the gas'], ['Pine run', 'loose dirt and no line to follow'], ['Full tuck', 'the view most riders get'], ['Wheelie', 'power the moment you ask for it'], ['Stoppie', 'all the weight on one wheel']];

// centre line: gentle S-bends, straight for the last stretch
const line: [number, number, number][] = [];
{
  let x = 0, z = -START;
  for (let s = START; s <= END + 6; s += STEP) {
    const h = 0.6 * Math.sin((2 * Math.PI * Math.min(s, 60)) / 40);
    line.push([x, z, h]);
    x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
  }
}
const pt = (s: number) => line[Math.max(0, Math.min(line.length - 1, Math.round((s - START) / STEP)))];
export const at = (s: number, side: number, y: number): V3 => { const [x, z, h] = pt(s); return [x + Math.cos(h) * side, y, z + Math.sin(h) * side]; };

const strip = (s0: number, s1: number, side0: number, y0: number, side1: number, y1: number) =>
  grid(Math.max(1, Math.round((s1 - s0) / 0.6)), 1, (u, v) => at(lerp(s0, s1, u), lerp(side0, side1, v), lerp(y0, y1, v)));
/** a panel that follows the bend of the wall, from s0 (viewer's left) to s1 */
const curved = (s0: number, s1: number, d: number, y0: number, y1: number) =>
  grid(12, 1, (u, v) => at(lerp(s0, s1, u), d, lerp(y1, y0, v)));
/** a flat panel hung on a wall, facing into the room */
const onWall = (s: number, side: -1 | 1, y: number, w: number, h: number) => {
  return curved(s + (side * w) / 2, s - (side * w) / 2, side * 3.93, y - h / 2, y + h / 2);
};

function mural(room: number) {
  return canvasTex(2048, 512, (g, w, h) => {
    g.fillStyle = '#f6f2ec'; g.fillRect(0, 0, w, h);
    if (room === 0) {
      g.strokeStyle = '#e7d9c8'; g.lineWidth = 3;
      for (let k = 0; k < 16; k++) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, 40 + k * 16 + Math.sin(x / 150 + k * 0.5) * 30); g.stroke(); }
      for (const [y, c, a] of [[300, '#ffc08a', 60], [370, '#ff8a2e', 80], [440, '#d94e00', 46]] as const) {
        g.fillStyle = c; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 64) g.lineTo(x, y - Math.abs(Math.sin(x / 190 + y)) * a);
        g.lineTo(w, h); g.fill();
      }
    } else if (room === 1) {
      for (const [y, c, t] of [[150, '#dcd8d1', 34], [230, '#ff6600', 110], [355, '#141416', 56], [425, '#ff6600', 14]] as const) {
        g.strokeStyle = c; g.lineWidth = t; g.beginPath();
        for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 4) * 40);
        g.stroke();
      }
    } else if (room === 2) {
      g.fillStyle = '#ffd7b0'; g.fillRect(0, 180, w, h);
      g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(w * 0.62, 300, 110, 0, Math.PI * 2); g.fill();
      for (let k = 0; k < 44; k++) {
        const x = k * 48, top = 250 + ((k * 73) % 160);
        g.fillStyle = k % 3 ? '#26211f' : '#3a302b'; g.fillRect(x, top, 46, h - top);
        g.fillStyle = '#ffb34a';
        for (let y = top + 14; y < h - 20; y += 26) for (let i = 8; i < 40; i += 14) if ((i + y + k) % 5 < 2) g.fillRect(x + i, y, 6, 10);
      }
    } else { g.fillStyle = '#ff6600'; g.fillRect(0, 0, w, h); }
    const fade = g.createLinearGradient(0, 0, 0, 140);
    fade.addColorStop(0, room === 3 ? '#ff8533' : '#ffffff'); fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade; g.fillRect(0, 0, w, 140);
  });
}

export type Plate = { x: number; y: number; on: boolean };
export function galleryScene(canvas: HTMLCanvasElement, photos: string[], onFrame: (plates: Record<string, Plate>, room: number, walked: number) => void) {
  const r = new Renderer(canvas);
  const statics: Draw[] = [], floors: Draw[] = [], plinths: { id: BikeId; s: number; side: number }[] = [
    { id: 'ridge', s: 11, side: 2.5 }, { id: 'scrub', s: 18, side: -2.5 }, { id: 'fang', s: 27, side: 2.5 }, { id: 'dart', s: 38, side: -2.5 }, { id: 'trail', s: 50, side: 2.5 },
  ];
  const models = new Map<BikeId, BikeModel>();
  let progress = 0, walked = START, vel = 0, dead = false, stop = () => {}, hover: BikeId | null = null, mouse = 0, shown = false;
  const M = (color: string, o: Partial<Mat> = {}): Mat => ({ color: hex(color), unlit: 1, ...o });
  const add = (g: Parameters<Renderer['mesh']>[0], m: Mat, list = statics) => list.push({ mesh: r.mesh(g), mat: m, model: mat() });
  const T = (c: HTMLCanvasElement | HTMLImageElement) => M('#ffffff', { tex: r.texture(c) });

  // route, worked out once: where to look for every 10 cm
  const glances: [number, number, number][] = [[6, -3.8, 1.4], [8, -2.5, 0.8], [17, 2.5, 1], [23, -3.6, 0.7], [27, 2.5, 1.2], [33, -3.6, 0.7], [38, -2.5, 1.1], [46, 3.6, 0.6], [50, 2.5, 1], [2, 3.8, 1.5]];
  const route: { side: number; look: number }[] = [];
  for (let s = START; s <= END; s += STEP) {
    let w = 0, sum = 0;
    for (const [gs, gside, imp] of glances) { const k = Math.exp(-(((gs - s - 3.5) / 2.6) ** 2)) * imp; w += k; sum += k * gside; }
    const fade = 1 - smooth(END - 14, END - 8, s);
    const g = w > 0.001 ? (sum / w) * Math.min(1, w) * fade : 0;
    route.push({ side: -g * 0.22, look: g * 0.62 });
  }
  const blur = (key: 'side' | 'look') => {
    const src = route.map((q) => q[key]), rad = 24;
    route.forEach((q, i) => { let a = 0, b = 0; for (let j = -rad; j <= rad; j++) { const k = Math.exp(-((j / 12) ** 2) / 2); a += k * src[Math.max(0, Math.min(src.length - 1, i + j))]; b += k; } q[key] = a / b; });
  };
  blur('side'); blur('look');

  const build = async () => {
    const imgs = await Promise.all(photos.map(loadImage));
    if (dead) return;
    const frame = () => new Promise((ok) => requestAnimationFrame(ok));
    const murals: Mat[] = [];
    for (let k = 0; k < 4; k++) { murals.push(T(mural(k))); await frame(); if (dead) return; }
    add(strip(START, END + 4, -4, 0, 4, 0), M('#e9e5df', { alpha: 0.84 }), floors);
    add(strip(START, END, -1.15, 0.006, 1.15, 0.006), M('#2a2a2d', { alpha: 0.93 }), floors);
    for (const side of [-1, 1]) add(strip(START, END, side * 1.15, 0.012, side * 1.22, 0.012), M('#ff6600'), floors);
    for (let s = START; s < END - 2; s += 2.4) add(strip(s, s + 1.1, -0.035, 0.014, 0.035, 0.014), M('#ffffff'), floors);
    const bounds = [START, 17, 37, 55, END];
    for (let room = 0; room < 4; room++) for (const side of [-1, 1]) {
      for (let s = bounds[room]; s < bounds[room + 1]; s += 9) {
        const e = Math.min(bounds[room + 1], s + 9);
        add(grid(16, 1, (u, v) => at(side < 0 ? lerp(s, e, u) : lerp(e, s, u), side * 4, (1 - v) * 2.95)), murals[room]);
      }
    }
    for (const side of [-1, 1]) {
      add(strip(START, END, side * 4, 0, side * 3.96, 0.1), M('#ff8c33'));
      add(strip(START, END, side * 4, 2.95, side * 3.7, 3.02), M('#ffffff'));
      add(strip(START, END, side * 4, 3.0, side * 3.2, H), M('#ece8e2'));
    }
    add(strip(START, END, -3.2, H, 3.2, H), M('#f4f1ec'));
    add(strip(START, END, -0.45, H - 0.02, -0.25, H - 0.02), M('#ffffff'));
    add(quad(at(END, -4, 0), at(END, 4, 0), at(END, 4, H), at(END, -4, H)), M('#ff6600'));
    // words in solid letters: stacked cut-outs
    ['RIDDEN BY', 'PASSION'].forEach((word, i) => {
      const y = 2.35 - i * 0.9;
      const face = T(textCanvas(word, '#141416', 1024, 256)), edge = T(textCanvas(word, '#ff6600', 1024, 256));
      for (let k = 0; k < 10; k++) add(curved(1, 10.5, -3.9 + k * 0.016, y - 0.55, y + 0.55), k === 9 ? face : edge);
    });
    ['POWERED BY', 'TRUST'].forEach((word, i) => {
      const y = 2.45 - i * 0.95, f = END - 0.05;
      const tex = T(textCanvas(word, '#ffffff', 1024, 256)), dk = T(textCanvas(word, '#b84300', 1024, 256));
      for (let k = 0; k < 8; k++) add(quad(at(f - k * 0.016, -2.4, y - 0.55), at(f - k * 0.016, 2.4, y - 0.55), at(f - k * 0.016, 2.4, y + 0.55), at(f - k * 0.016, -2.4, y + 0.55)), k === 7 ? tex : dk);
    });
    // framed photos
    [[12, -1], [14, 1], [24, -1], [33, -1], [43, 1], [47, -1]].forEach(([s, side], i) => {
      const sd = side as -1 | 1;
      add(onWall(s, sd, 1.7, 1.6, 2.1), M('#17171a'));
      const img = imgs[i];
      if (img) add(curved(s + sd * 0.72, s - sd * 0.72, sd * 3.9, 0.73, 2.67), T(img));
      add(onWall(s, sd, 0.4, 1.5, 0.34), T(canvasTex(512, 116, (g) => {
        g.fillStyle = '#111113'; g.fillRect(0, 0, 512, 116);
        fitText(g, PHOTOS[i][0].toUpperCase(), 256, 38, 480, 46, '#ffffff');
        fitText(g, PHOTOS[i][1], 256, 88, 480, 26, '#d6d2cc', '"DM Sans"');
      })));
    });
    // room posters
    [[19.5, -1, 'TRACK', 'Race-bred, flat out'], [39.5, 1, 'STREET', 'Stunts, corners, commutes'], [5, 1, 'DIRT', 'Enduro and motocross']].forEach(([s, side, name, sub]) =>
      add(onWall(s as number, side as -1 | 1, 1.65, 1.7, 2.4), T(canvasTex(512, 724, (g) => {
        g.fillStyle = '#111113'; g.fillRect(0, 0, 512, 724);
        g.fillStyle = '#ff6600';
        for (const [y, t] of [[150, 190], [400, 36]]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y - 90); g.lineTo(512, y - 90 + t); g.lineTo(0, y + t); g.fill(); }
        fitText(g, name as string, 256, 555, 450, 190, '#ffffff');
        fitText(g, sub as string, 256, 670, 450, 34, '#ffffff', '"DM Sans"');
      }))));
    ['Only genuine parts', 'Certified technicians', 'Delivery across India', 'Easy EMI options'].forEach((t, i) =>
      add(onWall(60 + Math.floor(i / 2) * 6, i % 2 ? 1 : -1, 1.8, 4, 0.8), T(textCanvas(t.toUpperCase(), '#ffffff', 1024, 200, '#141416'))));
    // bikes on plinths
    let i = 0;
    const next = () => {
      if (dead) return;
      const p = plinths[i];
      models.set(p.id, makeBike(r, p.id));
      const [x, , z] = at(p.s, p.side, 0);
      statics.push({ mesh: r.mesh(lathe([[0.001, 0.3], [1.3, 0.3], [1.35, 0]], 48)), mat: M('#ffffff'), model: chain(translate(x, 0, z), rotX(-Math.PI / 2)) });
      statics.push({ mesh: r.mesh(lathe([[1.36, 0.07], [1.43, 0]], 48)), mat: M('#ff6600'), model: chain(translate(x, 0, z), rotX(-Math.PI / 2)) });
      if (++i < plinths.length) requestAnimationFrame(next);
    };
    next();
    let lastSig = '';
    stop = loop(canvas, (dt) => {
      r.adapt(dt);
      const target = START + (END - 7 - START) * clamp01(progress / 0.9);
      if (!shown || Math.abs(target - walked) > 25) { walked = target; vel = 0; shown = true; }
      // critically damped spring with a top speed
      const w = 7.5;
      vel += (w * w * (target - walked) - 2 * w * vel) * dt;
      vel = Math.max(-15, Math.min(15, vel));
      walked += vel * dt;
      const sig = walked.toFixed(3) + hover + r.canvas.width + 'x' + r.canvas.height + models.size + mouse.toFixed(2);
      if (sig === lastSig && Math.abs(vel) < 0.002) return;
      lastSig = sig;
      const q = route[Math.max(0, Math.min(route.length - 1, Math.round((walked - START) / STEP)))];
      const aspect = r.w / r.h, tall = aspect < 0.9;
      const eye = at(walked, q.side, 1.62);
      const ahead = at(walked + 5, q.side + q.look * (tall ? 1.2 : 3) + mouse, 1.45);
      r.look = { ...LOOK, key: [1.35, 1.3, 1.25], fill: [0.4, 0.4, 0.42], sky: [0.85, 0.85, 0.88], ground: [0.4, 0.32, 0.26], fog: hex('#efebe6'), fogNear: 16, fogFar: 44 };
      r.camera(eye, ahead, tall ? 74 : 56);
      r.begin(r.look.fog, paintFor('orange'));
      const bikesNow = plinths.filter((p) => models.has(p.id) && p.s > walked - 2 && p.s < walked + 24);
      const poses = bikesNow.map((p) => {
        const [x, , z] = at(p.s, p.side, 0);
        const facing = Math.atan2(-(eye[2] - z), eye[0] - x); // nose towards the visitor
        const h = pt(p.s)[2];
        const set = -h + Math.PI / 2 * 0 + (p.side < 0 ? -Math.PI / 2 + 0.9 : -Math.PI / 2 - 0.9);
        let d = Math.atan2(Math.sin(facing - 0.8 - set), Math.cos(facing - 0.8 - set));
        d = Math.max(-1.05, Math.min(1.05, d));
        return { p, m: chain(translate(x, 0.3 + (hover === p.id ? 0.08 : 0), z), rotY(set + d)) };
      });
      const drawBikes = (mode: 'normal' | 'mirror') => {
        for (const { p, m } of poses) {
          r.setPaint(paintFor(BIKES.find((b) => b.id === p.id)!.own));
          for (const d of bikeDraws(models.get(p.id)!)) r.draw({ ...d, model: m }, mode);
        }
      };
      drawBikes('mirror');
      for (const d of statics) r.draw(d, 'mirror');
      r.clearDepth();
      for (const d of floors) r.draw(d);
      for (const d of statics) r.draw(d);
      drawBikes('normal');
      const plates: Record<string, Plate> = {};
      for (const p of plinths) {
        const s = r.project(at(p.s, p.side - Math.sign(p.side) * 1.1, 0.18));
        plates[p.id] = { x: s.x, y: s.y, on: s.z > 1.5 && s.z < 13 && s.x > 40 && s.x < r.w - 40 && s.y < r.h - 60 };
      }
      let room = 0;
      ROOM_AT.forEach((d, k) => { if (walked + 2.5 >= d) room = k; });
      onFrame(plates, room, walked);
    });
  };

  const ro = new ResizeObserver(() => r.resize()); ro.observe(canvas); r.resize();
  const mm = (e: PointerEvent) => { if (e.pointerType === 'mouse') mouse = (e.clientX / window.innerWidth - 0.5) * 0.9; };
  window.addEventListener('pointermove', mm);
  fontsReady().then(build);
  return {
    set: (p: number) => { progress = p; },
    hover: (id: BikeId | null) => { hover = id; },
    /** scroll progress that stands at a room's door */
    progressFor: (room: number) => clamp01((ROOM_AT[room] + 1 - START) / (END - 7 - START)) * 0.9,
    dispose: () => { dead = true; stop(); ro.disconnect(); window.removeEventListener('pointermove', mm); r.dispose(); },
  };
}