import { Renderer, loop, LOOK, Draw, Mat } from './gl';
import { box, quad, tube, lathe } from './geom';
import { makeBike, bikeDraws, paintFor, BikeModel } from './bike';
import { V3, hex, mat, translate, rotY, rotX, chain, lerp, lerp3, smooth } from './math';
import { textCanvas, fontsReady } from './tex';
import { BIKES, BikeId } from '../lib/data';

/** The walk from the street into the showroom: a live 3D scene driven by scroll. */
export function heroScene(canvas: HTMLCanvasElement, ready: () => void, opts: { preserve?: boolean } = {}) {
  const r = new Renderer(canvas, { preserve: opts.preserve });
  let progress = 0, shown = -1, dirty = true, dead = false, stop = () => {};
  const statics: Draw[] = [], doors: Draw[] = [], bikes: { model: BikeModel; m: ReturnType<typeof mat>; id: BikeId; z: number }[] = [];
  const M = (color: V3, o: Partial<Mat> = {}): Mat => ({ color, unlit: 1, ...o });
  const add = (g: Parameters<Renderer['mesh']>[0], m: Mat, list = statics) => { const d: Draw = { mesh: r.mesh(g), mat: m, model: mat() }; list.push(d); return d; };
  const floorM = M(hex('#4a4644'), { alpha: 0.8 });
  let floor: Draw;

  const build = () => {
    const dark = M(hex('#26262b')), darker = M(hex('#17171a')), orange = M(hex('#f46200')), wall = M(hex('#5a5754')), ceil = M(hex('#77706a'));
    const glow = M(hex('#ffd9a8')), white = M(hex('#f3eee6'));
    const sign = (text: string, color: string, bg: string | undefined, x: number, y: number, z: number, w: number, h: number) =>
      add(quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]), M([1, 1, 1], { tex: r.texture(textCanvas(text, color, 1024, Math.round((1024 * h) / w), bg)) }));
    floor = { mesh: r.mesh(quad([-20, 0, 24], [20, 0, 24], [20, 0, -22], [-20, 0, -22])), mat: floorM, model: mat() };
    // facade at z = 6
    for (const s of [-1, 1]) {
      add(box(s * 6.7, 2, 6, 7.6, 4, 0.2), darker);
      for (let k = 0; k < 4; k++) add(box(s * (3.2 + k * 1.75), 1.7, 6.12, 1.6, 3, 0.04), M(hex('#6d4a2e')));
      for (let k = 0; k < 5; k++) add(box(s * (2.35 + k * 1.75), 1.7, 6.16, 0.1, 3.2, 0.08), darker);
      add(box(s * 8.4, 3, 8.5, 0.5, 6, 0.5), orange);
      add(box(s * 3.1, 0.02, 11, 0.09, 0.02, 7), white);
    }
    add(box(0, 4.9, 6.1, 21, 1.8, 0.5), dark);
    add(box(0, 4.9, 6.38, 8, 1.55, 0.1), orange);
    sign('VELTRIX MOTORS', '#fff6ea', undefined, 0, 4.9, 6.45, 7, 1.4);
    add(box(0, 4.0, 6.4, 21, 0.07, 0.05), M(hex('#ffab55')));
    for (const s of [-1, 1]) {
      const pane = add(box(s * 0.725, 1.75, 6.02, 1.45, 3.45, 0.05), M(hex('#aac8d8'), { alpha: 0.22 }), doors);
      const frame = add(box(s * 0.04, 1.75, 6.04, 0.07, 3.45, 0.09), darker, doors);
      (pane as any).side = (frame as any).side = s;
    }
    add(box(0, 3.72, 6, 5.8, 0.55, 0.3), darker);
    for (const s of [-1, 1]) add(box(s * 2.25, 1.75, 6, 1.4, 3.5, 0.06), M(hex('#c0905c'), { alpha: 0.28 }));
    // interior
    for (const s of [-1, 1]) {
      add(box(s * 6.6, 2, -7, 0.2, 4, 26), wall);
      for (let k = 0; k < 6; k++) {
        add(box(s * 6.46, 1.9, 3 - k * 4, 0.08, 3, 1.9), k % 2 ? orange : dark);
        add(box(s * 6.4, 3.45, 3 - k * 4, 0.04, 0.05, 1.9), glow);
      }
      add(box(s * 4.2, 3.95, -7, 0.14, 0.05, 25), glow);
      add(tube([[s * 1.7, 3.85, 5], [s * 1.7, 3.85, -18]], 0.04, 6), darker);
      for (let k = 0; k < 7; k++) {
        add(lathe([[0.001, 0.1], [0.11, 0.08], [0.09, -0.12]], 14), darker).model = chain(translate(s * 1.7, 3.72, 3 - k * 3.2), rotX(Math.PI / 2));
        add(lathe([[0.001, 0], [0.07, 0]], 14), M(hex('#fff2d8'))).model = chain(translate(s * 1.7, 3.6, 3 - k * 3.2), rotX(Math.PI / 2));
      }
    }
    add(box(0, 4.15, -7, 13.2, 0.1, 26.2), ceil);
    add(box(0, 2, -20, 13.4, 4.2, 0.2), dark);
    add(box(0, 2, -19.85, 4.6, 4, 0.1), orange);
    sign('VELTRIX MOTORS', '#17120e', undefined, 0, 2.7, -19.75, 4, 0.9);
    add(box(0, 0.55, -17.5, 3.4, 1.1, 0.7), darker);
    add(box(0, 1.14, -17.5, 3.6, 0.07, 0.85), white);
    // bikes on plinths
    const ids: BikeId[] = ['fang', 'ridge', 'dart', 'scrub', 'trail'];
    const spots = [[-3.3, 0.5], [3.3, 0.2], [-3.6, -4], [3.6, -4.4], [-3.6, -8.6], [3.6, -9], [-3.3, -13], [3.3, -13.4]];
    const made = new Map<BikeId, BikeModel>();
    let i = 0;
    const next = () => {
      if (dead) return;
      const [x, z] = spots[i], id = ids[i % 5];
      if (!made.has(id)) made.set(id, makeBike(r, id));
      add(lathe([[0.001, 0.16], [1.45, 0.16], [1.5, 0]], 48), dark).model = chain(translate(x, 0, z), rotX(-Math.PI / 2));
      add(lathe([[1.5, 0.03], [1.53, 0]], 48), orange).model = chain(translate(x, 0, z), rotX(-Math.PI / 2));
      bikes.push({ model: made.get(id)!, id, z, m: chain(translate(x, 0.16, z), rotY(x < 0 ? -0.65 : Math.PI + 0.65)) });
      dirty = true;
      if (++i < spots.length) requestAnimationFrame(next); else ready();
    };
    next();
    stop = loop(canvas, (dt) => {
      if (!dirty && Math.abs(progress - shown) < 0.0003) return;
      shown = Math.abs(progress - shown) > 0.3 || shown < 0 ? progress : shown + (progress - shown) * (1 - Math.exp(-15 * dt));
      dirty = false;
      draw(shown);
    });
  };

  const draw = (p: number) => {
    const aspect = r.w / r.h;
    const z = lerp(16.5, -1.2, smooth(0.04, 0.97, p));
    const eye: V3 = [Math.sin(p * 6) * 0.18, lerp(2.0, 1.75, smooth(0, 0.3, p)), z];
    const at: V3 = [0, lerp(2.7, 1.25, smooth(0, 0.35, p)), z - 8];
    r.look = { ...LOOK, key: [1.3, 1.15, 1], fill: [0.28, 0.24, 0.22], sky: [0.6, 0.52, 0.45], rim: [0.8, 0.5, 0.3], fogNear: 18, fogFar: 44, fog: lerp3(hex('#23344a'), hex('#2a211c'), smooth(0.2, 0.45, p)) };
    r.camera(eye, at, aspect < 1 ? 66 : 48);
    const open = smooth(0.14, 0.3, p);
    for (const d of doors) d.model = translate((d as any).side * open * 1.45, 0, 0);
    r.begin(r.look.fog, paintFor('orange'));
    const vis = bikes.filter((b) => b.z < eye[2] + 1 && (p > 0.08 || b.z > -5));
    const each = (mode: 'normal' | 'mirror' | 'shadow') => {
      for (const b of vis) {
        r.setPaint(paintFor(BIKES.find((q) => q.id === b.id)!.own));
        for (const d of bikeDraws(b.model)) if (mode !== 'shadow') r.draw({ ...d, model: b.m, fade: 1 }, mode);
      }
    };
    each('mirror');
    for (const d of statics) if (d.mat.alpha === undefined) r.draw(d, 'mirror');
    r.clearDepth();
    r.draw(floor);
    for (const d of statics) if (d.mat.alpha === undefined && !d.mat.tex) r.draw(d);
    each('normal');
    for (const d of statics) if (d.mat.tex || d.mat.alpha !== undefined) r.draw(d);
    for (const d of doors) r.draw(d);
  };

  const resize = () => { r.resize(); dirty = true; };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  fontsReady().then(() => { if (!dead) build(); });
  return {
    set: (p: number) => { progress = p; },
    render: (p: number) => { progress = shown = p; draw(p); },
    dispose: () => { dead = true; stop(); ro.disconnect(); r.dispose(); },
  };
}