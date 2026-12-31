import { Renderer, loop, LOOK, Draw } from './gl';
import { quad, lathe } from './geom';
import { makeBike, bikeDraws, paintFor, Part } from './bike';
import { V3, mat, translate, rotX, chain, smooth, lerp, clamp01, hex, ease } from './math';

export const PART_INFO: { part: Part; label: string; off: V3; anchor: V3 }[] = [
  { part: 'rearWheel', label: 'WHEELS', off: [-0.85, 0, 0], anchor: [-1, 0.75, 0.1] },
  { part: 'tail', label: 'TAIL UNIT', off: [-0.55, 0.55, 0], anchor: [-0.75, 1.0, 0.1] },
  { part: 'seat', label: 'SEAT', off: [-0.2, 0.8, 0], anchor: [-0.25, 0.95, 0.1] },
  { part: 'tank', label: 'FUEL TANK', off: [0.05, 0.85, 0], anchor: [0.2, 1.12, 0.1] },
  { part: 'fairing', label: 'BODYWORK', off: [0.75, 0.65, 0.5], anchor: [0.55, 0.95, 0.22] },
  { part: 'engine', label: 'V-TWIN ENGINE', off: [0.05, -0.02, 0.9], anchor: [0, 0.5, 0.2] },
  { part: 'exhaust', label: 'EXHAUST', off: [-0.15, -0.05, 1.5], anchor: [-0.5, 0.4, 0.22] },
  { part: 'frame', label: 'TRELLIS FRAME', off: [0, 0.18, 0], anchor: [0.3, 0.72, 0.14] },
  { part: 'swingarm', label: 'SWINGARM', off: [-0.35, -0.02, 0.35], anchor: [-0.62, 0.48, 0.14] },
  { part: 'forks', label: 'FRONT FORKS', off: [0.55, 0.12, 0], anchor: [0.78, 0.78, 0.12] },
  { part: 'bars', label: 'HANDLEBAR', off: [0.35, 0.65, 0], anchor: [0.42, 1.22, 0.3] },
  { part: 'frontWheel', label: 'FRONT BRAKE', off: [0.95, 0, 0], anchor: [1, 0.5, 0.12] },
];

export type Tag = { x: number; y: number; on: number };
export function explodeScene(canvas: HTMLCanvasElement, onFrame: (tags: Tag[]) => void) {
  const r = new Renderer(canvas);
  const bike = makeBike(r, 'fang');
  const floor: Draw = { mesh: r.mesh(quad([-12, 0, 6], [12, 0, 6], [12, 0, -6], [-12, 0, -6])), mat: { color: hex('#1c1714'), unlit: 1, alpha: 0.86 }, model: mat() };
  const ring: Draw = { mesh: r.mesh(lathe([[2.5, 0.01], [2.53, 0]], 96)), mat: { color: hex('#8a4a18'), unlit: 1 }, model: chain(translate(0, 0.005, 0), rotX(-Math.PI / 2)) };
  let progress = 0, shown = 0, dirty = true;
  const resize = () => { r.resize(); dirty = true; };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  const stop = loop(canvas, (dt) => {
    if (!dirty && Math.abs(progress - shown) < 0.0004) return;
    shown = dirty ? progress : shown + (progress - shown) * ease(10, dt);
    dirty = false;
    const p = shown, e = smooth(0.08, 0.38, p) * (1 - smooth(0.74, 0.96, p));
    const aspect = r.w / r.h, narrow = aspect < 1.3;
    r.look = { ...LOOK, key: [1.6, 1.3, 1], fill: [0.14, 0.14, 0.18], sky: [0.4, 0.34, 0.3], rim: [1.3, 0.8, 0.4], fog: hex('#16110f'), fogNear: 12, fogFar: 26 };
    // narrow screens travel along the loose parts instead of shrinking them
    const pan = narrow ? lerp(-1.3, 1.3, clamp01((p - 0.28) / 0.45)) * e : 0;
    const dist = narrow ? 5.6 / Math.max(0.62, aspect) : lerp(4.9, 7.2, e) * Math.max(1, 1.9 / aspect);
    r.camera([pan + Math.sin((p - 0.5) * 1.2) * 0.8, lerp(1.25, 1.5, e), dist], [pan, 0.82, 0], 33);
    r.begin(r.look.fog, paintFor('orange'));
    const off = (part: Part) => PART_INFO.find((q) => q.part === part)!.off;
    const draws = bikeDraws(bike).map((d) => {
      const part = bike.parts.find((q) => q.draw === d)!.part, o = off(part);
      return { ...d, model: translate(o[0] * e, o[1] * e, o[2] * e) };
    });
    for (const d of draws) r.draw(d, 'mirror');
    r.clearDepth();
    r.draw(floor); r.draw(ring);
    if (e < 0.5) for (const d of draws) r.draw({ ...d, fade: 1 - e * 2 }, 'shadow');
    for (const d of draws) r.draw(d);
    onFrame(PART_INFO.map((q) => {
      const s = r.project([q.anchor[0] + q.off[0] * e, q.anchor[1] + q.off[1] * e, q.anchor[2] + q.off[2] * e]);
      return { x: s.x, y: s.y, on: smooth(0.6, 0.95, e) };
    }));
  });
  return { set: (p: number) => { progress = p; }, dispose: () => { stop(); ro.disconnect(); r.dispose(); } };
}

