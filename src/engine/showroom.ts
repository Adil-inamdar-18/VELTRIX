import { Renderer, loop, LOOK, Look, Draw, Mat, Paint } from './gl';
import { box, grid, quad, merge, empty, tube } from './geom';
import { BikeModel, makeBike, placeBike, bikeDraws, paintFor, headlightOf, wheelRadius } from './bike';
import { V3, hex, mat, scale, translate, rotY, chain, pivotZ, ease, lerp, lerp3, smooth, clamp01, transformPoint } from './math';
import { canvasTex, textCanvas } from './tex';
import { BIKES, BikeId, FinishId } from '../lib/data';

export type LookName = 'studio' | 'sunset' | 'night';
type Room = Look & { wall: V3; wall2: V3; floor: V3; num: V3; beam: number; rails: V3 };
const base: Room = { ...LOOK, fogNear: 14, fogFar: 34, wall: hex('#3a1c10'), wall2: hex('#b4501c'), floor: hex('#171211'), fog: hex('#120b09'), num: hex('#ff6600'), beam: 0, rails: hex('#8a7a70') };
export const ROOMS: Record<'lineup' | LookName, Room> = {
  lineup: { ...base, key: [1.35, 1.2, 1.08], rim: [1.1, 0.55, 0.25], sky: [0.5, 0.4, 0.36] },
  studio: { ...base, wall: hex('#77767a'), wall2: hex('#d9d7d4'), floor: hex('#3a393c'), fog: hex('#55545a'), key: [1.55, 1.52, 1.5], sky: [0.75, 0.75, 0.78], ground: [0.22, 0.21, 0.2], rim: [0.6, 0.6, 0.65], num: hex('#e9e6df'), rails: [1, 1, 1] },
  sunset: { ...base, wall: hex('#4a2a55'), wall2: hex('#ff9a4a'), floor: hex('#2a1a20'), fog: hex('#3a2030'), key: [2.1, 1.25, 0.55], keyDir: [0.9, 0.32, 0.3], fill: [0.2, 0.14, 0.3], sky: [0.62, 0.34, 0.42], ground: [0.2, 0.1, 0.08], rim: [1.4, 0.7, 0.3], num: hex('#ff7a1a'), rails: hex('#2a1a20') },
  night: { ...base, wall: hex('#070a14'), wall2: hex('#18233f'), floor: hex('#06070d'), fog: hex('#05060c'), key: [0.45, 0.55, 0.85], fill: [0.08, 0.1, 0.18], sky: [0.14, 0.2, 0.42], ground: [0.04, 0.04, 0.08], rim: [0.3, 0.7, 1.8], num: hex('#ff5500'), beam: 0.22, rails: hex('#4aa0ff') },
};
function mixRoom(a: Room, b: Room, t: number): Room {
  const o: any = {};
  for (const k of Object.keys(a) as (keyof Room)[]) {
    const x = a[k], y = b[k];
    o[k] = Array.isArray(x) ? lerp3(x, y as V3, t) : lerp(x, y as number, t);
  }
  return o;
}

const SPEED = 9, BRAKE = 1.1;
const distanceLeft = (t: number) => (t <= 0 ? 0 : t < BRAKE ? (SPEED * t * t) / (2 * BRAKE) : SPEED * (t - BRAKE / 2));

export type ShowroomState = { chosen: BikeId | null; hover: BikeId | null; finish: FinishId; look: LookName; instant?: boolean };
export type Label = { x: number; y: number; w: number; h: number; ly: number };

export function showroom(canvas: HTMLCanvasElement, state: ShowroomState, onFrame: (labels: Record<string, Label>, parked: boolean) => void, still: boolean) {
  const r = new Renderer(canvas);
  const flat = (color: V3, extra: Partial<Mat> = {}): Mat => ({ color, unlit: 1, ...extra });
  // room
  const wallMats: Mat[] = [], slats: Draw[] = [];
  for (let k = -16; k <= 16; k++) {
    const m = flat([0, 0, 0]); wallMats.push(m);
    slats.push({ mesh: r.mesh(box(k * 0.8, 3.2, -4.6 - (k % 2 ? 0.14 : 0), 0.6, 6.6, 0.1)), mat: m, model: mat() });
  }
  const backMat = flat([0, 0, 0]);
  const back: Draw = { mesh: r.mesh(quad([-16, -0.01, -4.9], [16, -0.01, -4.9], [16, 8, -4.9], [-16, 8, -4.9])), mat: backMat, model: mat() };
  const floorMat = flat([0, 0, 0], { alpha: 0.82 });
  const floor: Draw = { mesh: r.mesh(quad([-18, 0, 9], [18, 0, 9], [18, 0, -4.9], [-18, 0, -4.9])), mat: floorMat, model: mat() };
  const railMat = flat([1, 1, 1]);
  const rails = [-6, -2, 2, 6].map((x) => ({ mesh: r.mesh(tube([[x - 0.8, 4.3, -3.6], [x + 0.6, 4.05, -1.4]], 0.035, 6)), mat: railMat, model: mat() }));
  const dustG = empty();
  for (let k = 0; k < 260; k++) {
    const rnd = (n: number) => { const v = Math.sin(k * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v); };
    merge(dustG, box(rnd(1) * 16 - 8, rnd(2) * 4, rnd(3) * 8 - 4.5, 0.012, 0.012, 0.012));
  }
  const dust: Draw = { mesh: r.mesh(dustG), mat: flat([1, 0.85, 0.7], { alpha: 0.45 }), model: mat() };
  const beamMat = flat([0.75, 0.85, 1], { alpha: 0 });
  const beam: Draw = { mesh: r.mesh(grid(24, 1, (u, v) => { const a = u * Math.PI * 2; return [v * 2.6, Math.sin(a) * v * 0.55 - v * 0.35, Math.cos(a) * v * 0.55]; })), mat: beamMat, model: mat() };

  // parking slots
  const slotG = empty();
  slotG.p.length = 0;
  const slotMat = flat([0.8, 0.75, 0.7], { alpha: 0.5 });
  const slotMesh = r.mesh([[0, 0, -0.7, 2.5, 0.035], [-1.25, 0, 0, 0.035, 1.4], [1.25, 0, 0, 0.035, 1.4]].reduce((g, [x, , z, w, d]) => merge(g, box(x, 0.002, z, w, 0.002, d)), empty()));

  // numerals: a stack of cut-out layers reads as a solid number
  const numMats = new Map<BikeId, { face: Mat; side: Mat; draws: Draw[] }>();
  const numeral = (id: BikeId) => {
    if (!numMats.has(id)) {
      const b = BIKES.find((x) => x.id === id)!;
      const tex = r.texture(textCanvas(b.numeral, '#ffffff', 1024, 512));
      const face = flat([1, 1, 1], { tex }), side = flat([0.5, 0.5, 0.5], { tex });
      const draws: Draw[] = [];
      for (let k = 0; k < 16; k++) draws.push({ mesh: r.mesh(quad([-2.6, 0, k * 0.014], [2.6, 0, k * 0.014], [2.6, 2.6, k * 0.014], [-2.6, 2.6, k * 0.014])), mat: k === 15 ? face : side, model: mat() });
      numMats.set(id, { face, side, draws });
    }
    return numMats.get(id)!;
  };

  const models: BikeModel[] = [];
  const slots: { x: number; z: number; yaw: number }[] = [];
  const order: BikeId[] = ['dart', 'trail', 'scrub', 'fang', 'ridge'];
  let pending = [...order];
  let dead = false;
  const toNumber: BikeId[] = [...order];
  // one bike per frame, then one numeral per frame, so opening a bike never hitches
  const build = () => {
    if (dead) return;
    if (pending.length) models.push(makeBike(r, pending.shift()!));
    else if (toNumber.length) numeral(toNumber.shift()!);
    else return;
    requestAnimationFrame(build);
  };
  build();

  let upright = false;
  // share of the canvas hidden behind the configurator panel (right side or bottom)
  let coverX = 0, coverY = 0, measured = false;
  // portrait: choose where each bike sits on screen, then find that point on the floor,
  // so the five rows clear the title and each other on any phone shape
  const AIM = 1.8, LIFT = 0.72;
  const portraitSlot = (i: number) => {
    const aspect = r.w / r.h, h = canvas.clientHeight || 800;
    const d = Math.max(15, 9.5 / aspect), ey = d * LIFT, t = Math.tan((36 * Math.PI) / 360);
    const top = Math.max(0.36, 235 / h), bottom = 1 - 66 / h;
    const ndc = 1 - 2 * (top + ((bottom - top) * i) / 4);
    const off = Math.atan(ndc * t), down = Math.atan((ey - 0.6) / d) - off;
    const halfW = (ey / Math.sin(down)) * Math.cos(off) * t * aspect;
    return { x: halfW * [-0.46, 0.46, -0.46, 0.46, -0.1][i], z: AIM + d - ey / Math.tan(down), yaw: -0.4 };
  };
  const layout = () => {
    r.resize(); measured = false;
    upright = r.w / r.h < 0.95;
    slots.length = 0;
    order.forEach((_, i) => {
      if (upright) slots.push(portraitSlot(i));
      else slots.push({ x: (i - 2) * 2.75, z: [0.9, -0.9, 1.1, -0.9, 0.9][i], yaw: -0.65 });
    });
  };
  layout();
  const ro = new ResizeObserver(layout); ro.observe(canvas);

  let focus = 0, last: BikeId = 'fang', room = ROOMS.lineup, drag = 0, dragGoal = 0, sway = 0, swayGoal = 0;
  let started = 0, arrived = still ? 99 : -1, paint: Paint = paintFor('orange'), fadeP = 0;
  const hoverAmt = [0, 0, 0, 0, 0];
  let down: number | null = null;
  const pd = (e: PointerEvent) => { if (state.chosen) { down = e.clientX - dragGoal * 300; canvas.setPointerCapture(e.pointerId); } };
  const pm = (e: PointerEvent) => {
    if (down !== null) dragGoal = Math.max(-1.1, Math.min(1.1, (e.clientX - down) / 300));
    swayGoal = (e.clientX / window.innerWidth - 0.5) * 0.35;
  };
  const pu = () => { down = null; };
  canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm);
  canvas.addEventListener('pointerup', pu); canvas.addEventListener('pointercancel', pu);

  let visibleRide = false;
  const trigger = new IntersectionObserver((e) => { visibleRide = e[0].intersectionRatio > 0.3; if (!e[0].isIntersecting && !still && !state.chosen) arrived = -1; }, { threshold: [0, 0.3, 0.32] });
  trigger.observe(canvas);

  const stop = loop(canvas, (dt, now) => {
    r.adapt(dt);
    if (arrived < 0 && visibleRide && !pending.length) { arrived = 0; started = now; }
    else if (arrived >= 0 && !still) arrived = now - started;
    if (state.chosen) {
      last = state.chosen;
      // a chosen bike must be on screen: never let it still be riding in
      if (!still && (arrived < 0 || arrived < 6)) { arrived = 6; started = now - 6; }
    } else dragGoal = 0;
    if (!state.chosen) measured = false;
    else if (!measured) {
      const panel = canvas.closest('.pin')?.querySelector<HTMLElement>('.panel');
      if (panel && panel.offsetWidth) {
        const side = panel.offsetWidth < r.w * 0.9;
        coverX = side ? panel.offsetWidth / r.w : 0;
        coverY = side ? 0 : Math.max(0, 1 - panel.offsetTop / r.h);
        measured = true;
      }
    }
    // opened from elsewhere, behind the sweep: no camera move
    if (state.instant && state.chosen) { focus = 1; state.instant = false; }
    focus = still ? (state.chosen ? 1 : 0) : clamp01(focus + (state.chosen ? dt / 1.2 : -dt / 0.9));
    const f = smooth(0, 1, focus);
    drag += (dragGoal - drag) * ease(8, dt); sway += (swayGoal - sway) * ease(4, dt);
    room = mixRoom(room, ROOMS[state.chosen ? state.look : 'lineup'], ease(6, dt));
    r.look = upright ? { ...room, fogNear: 24 - 10 * smooth(0, 1, focus), fogFar: 60 - 26 * smooth(0, 1, focus) } : room;

    // camera
    const aspect = r.w / r.h;
    const lineDist = upright ? Math.max(15, 9.5 / aspect) : Math.max(13.5, 29 / aspect);
    const lineEye: V3 = [sway, upright ? lineDist * LIFT : 3.3, lineDist + (upright ? AIM : 0)], lineAt: V3 = [0, upright ? 0.6 : 0.95, upright ? AIM : 0];
    const seen = (aspect * (1 - coverX)) / (1 - coverY);
    const confDist = 4.6 / Math.min(1.15, Math.max(0.55, seen)) / (1 - coverY);
    const a = drag * 0.75 + sway * 0.3;
    const confEye: V3 = [Math.sin(a) * confDist, 1.45, Math.cos(a) * confDist + 0.4];
    r.camera(lerp3(lineEye, confEye, f), lerp3(lineAt, [0, 0.75, 0], f), lerp(upright ? 36 : 30, 36, f), (-coverX / 2) * f, (coverY / 2) * f);

    for (const m of wallMats) m.color = room.wall;
    wallMats.forEach((m, i) => { const d = Math.exp(-(((i - 16) / 11) ** 2)); m.color = lerp3(room.wall, room.wall2, i % 2 ? d : d * 0.6); });
    backMat.color = lerp3(room.fog, room.wall, 0.6);
    floorMat.color = room.floor; railMat.color = room.rails;

    const chosenIdx = order.indexOf(last);
    const finishNow = paintFor(state.finish);
    fadeP += (1 - fadeP) * ease(7, dt);
    for (const k of ['paint', 'panel', 'trim'] as const) paint[k] = lerp3(paint[k], finishNow[k], ease(7, dt));

    const items: { i: number; m: ReturnType<typeof mat>; fade: number; paint: Paint; light: number }[] = [];
    let parked = arrived >= 0;
    models.forEach((b, i) => {
      const s = slots[i];
      const id = order[i];
      hoverAmt[i] += ((state.hover === id && !state.chosen ? 1 : 0) - hoverAmt[i]) * ease(8, dt);
      const stopAt = 1.4 + i * 0.28;
      const left = arrived < 0 ? 99 : Math.max(0, stopAt - arrived);
      if (left > 0) parked = false;
      const since = arrived - stopAt;
      const pitch = arrived < 0 ? 0 : left > 0 ? (left < BRAKE ? -0.035 : 0) : -0.035 * Math.exp(-5 * since) * Math.cos(10 * since);
      const chosen = i === chosenIdx;
      let x = s.x - distanceLeft(left) + Math.cos(s.yaw) * hoverAmt[i] * 0.3, z = s.z - Math.sin(s.yaw) * hoverAmt[i] * 0.3;
      let yaw = s.yaw, fade = 1;
      if (chosen) { x = lerp(x, 0, f); z = lerp(z, 0, f); yaw = lerp(s.yaw, -0.5, f); }
      else { x += f * (i < chosenIdx ? -5 : 5); fade = 1 - smooth(0, 0.7, focus); }
      if (fade < 0.02 || (arrived < 0)) return;
      const m = chain(translate(x, 0, z), rotY(yaw), pivotZ(1, 0, pitch));
      const dim = state.hover && state.hover !== id && !state.chosen ? 0.6 : 1;
      items.push({ i, m, fade: fade * dim, paint: chosen && state.chosen ? paint : paintFor(BIKES.find((q) => q.id === id)!.own), light: Math.max(hoverAmt[i], left > 0.05 ? 1 : 0, chosen && state.look === 'night' ? f : 0) });
    });

    const num = numeral(last);
    num.face.color = room.num;
    num.side.color = lerp3([0, 0, 0], room.num, 0.55);
    // grows up from floor level, so no part of it can ever show below the floor
    const numModel = chain(translate(0, upright ? 0.5 * f : 0, -2.6), scale(1, f, 1));
    back.model = mat();
    for (const d of num.draws) d.model = numModel;

    r.begin(room.fog, paint);
    // reflections
    for (const it of items) { placeBike(models[it.i], it.m, it.fade); r.setPaint(it.paint); for (const d of bikeDraws(models[it.i])) r.draw(d, 'mirror'); }
    if (f > 0.05) for (const d of num.draws) r.draw({ ...d, fade: f }, 'mirror');
    r.draw(back); for (const d of slats) r.draw(d);
    r.clearDepth();
    r.draw(back); for (const d of slats) r.draw(d);
    r.draw(floor);
    // on portrait the ceiling rails would cross the title, so they only appear once a bike is chosen
    if (!upright || f > 0.5) for (const d of rails) r.draw(d);
    if (f > 0.02) for (const d of num.draws) r.draw(d);
    for (const [i, s] of slots.entries()) r.draw({ mesh: slotMesh, mat: slotMat, model: chain(translate(s.x, 0, s.z), rotY(s.yaw)), fade: 1 - f });
    for (const it of items) { placeBike(models[it.i], it.m, it.fade); for (const d of bikeDraws(models[it.i])) if (d.shadow) r.draw(d, 'shadow'); }
    for (const it of items) {
      placeBike(models[it.i], it.m, it.fade); r.setPaint(it.paint);
      for (const d of bikeDraws(models[it.i])) r.draw(it.light > 0.5 && d.mat.emit === 0.7 ? { ...d, mat: { ...d.mat, emit: 1.4 } } : d);
    }
    if (!still) { dust.model = translate(Math.sin(arrived * 0.11) * 0.2, (arrived * 0.02) % 0.6, 0); r.draw(dust); }
    beamMat.alpha = room.beam * f;
    const own = items.find((q) => q.i === chosenIdx);
    if (own && beamMat.alpha > 0.01) { const h = headlightOf(order[chosenIdx]); beam.model = chain(own.m, translate(h[0], h[1], h[2])); r.draw(beam); }

    const labels: Record<string, Label> = {};
    if (focus < 0.5) models.forEach((_, i) => {
      const s = slots[i], id = order[i], R = wheelRadius(id);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      const m = chain(translate(s.x, 0, s.z), rotY(s.yaw));
      for (const px of [-1 - R, 1 + R]) for (const py of [0, 1.5]) { const w = transformPoint(m, [px, py, 0]); const q = r.project([w[0], w[1], w[2]]); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      labels[id] = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, ly: y1 };
    });
    onFrame(labels, parked && arrived >= 0);
  });

  return () => {
    dead = true; stop(); ro.disconnect(); trigger.disconnect();
    canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm);
    canvas.removeEventListener('pointerup', pu); canvas.removeEventListener('pointercancel', pu);
    r.dispose();
  };
}