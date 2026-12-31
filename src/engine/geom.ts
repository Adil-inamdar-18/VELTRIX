import { V3, add, sub, mul, cross, norm, M4, transformPoint } from './math';

export type Geo = { p: number[]; n: number[]; u: number[]; i: number[] };
export const empty = (): Geo => ({ p: [], n: [], u: [], i: [] });

export function merge(into: Geo, g: Geo, m?: M4): Geo {
  const base = into.p.length / 3;
  for (let k = 0; k < g.p.length; k += 3) {
    let p: V3 = [g.p[k], g.p[k + 1], g.p[k + 2]], n: V3 = [g.n[k], g.n[k + 1], g.n[k + 2]];
    if (m) {
      const t = transformPoint(m, p), o = transformPoint(m, [0, 0, 0]), q = transformPoint(m, n);
      p = [t[0], t[1], t[2]]; n = norm([q[0] - o[0], q[1] - o[1], q[2] - o[2]]);
    }
    into.p.push(...p); into.n.push(...n);
  }
  into.u.push(...g.u);
  for (const x of g.i) into.i.push(x + base);
  return into;
}

/** Surface from a grid of points; normals are taken from the neighbours. */
export function grid(cols: number, rows: number, f: (i: number, j: number) => V3, flip = false): Geo {
  const g = empty(), pts: V3[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pts.push(f(i / cols, j / rows));
  const at = (i: number, j: number) => pts[Math.max(0, Math.min(rows, j)) * (cols + 1) + Math.max(0, Math.min(cols, i))];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const du = sub(at(i + 1, j), at(i - 1, j)), dv = sub(at(i, j + 1), at(i, j - 1));
    const n = norm(cross(du, dv));
    g.p.push(...at(i, j)); g.n.push(...(flip ? mul(n, -1) : n)); g.u.push(i / cols, j / rows);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
    g.i.push(a, b, c, b, d, c);
  }
  return g;
}

export function quad(a: V3, b: V3, c: V3, d: V3): Geo {
  const n = norm(cross(sub(b, a), sub(d, a)));
  return { p: [...a, ...b, ...c, ...d], n: [...n, ...n, ...n, ...n], u: [0, 1, 1, 1, 1, 0, 0, 0], i: [0, 1, 2, 0, 2, 3] };
}

function catmull(pts: V3[], t: number): V3 {
  const n = pts.length - 1, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k;
  const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n, k + 2)];
  return [0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * f + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * f * f + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * f * f * f)) as V3;
}

/** Round tube along points. radius may vary along the path. Ends are closed. */
export function tube(points: V3[], radius: number | ((t: number) => number), seg = 10, curve = false): Geo {
  const out = empty();
  const rad = typeof radius === 'number' ? () => radius : radius;
  const run = (pts: (t: number) => V3, steps: number, r: (t: number) => number) => {
    let side: V3 | null = null;
    const frames: [V3, V3, V3][] = [];
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, c = pts(t), d = norm(sub(pts(Math.min(1, t + 0.01)), pts(Math.max(0, t - 0.01))));
      let s: V3 = side ? norm(sub(side, mul(d, side[0] * d[0] + side[1] * d[1] + side[2] * d[2]))) : norm(cross(d, Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]));
      side = s;
      frames.push([c, s, cross(d, s)]);
    }
    const ring = (j: number, a: number, k: number): V3 => {
      const [c, s, u] = frames[j];
      return add(c, add(mul(s, Math.cos(a) * k), mul(u, Math.sin(a) * k)));
    };
    merge(out, grid(seg, steps, (i, v) => { const j = Math.round(v * steps); return ring(j, i * Math.PI * 2, r(v)); }));
    for (const end of [0, steps]) merge(out, grid(seg, 1, (i, v) => ring(end, i * Math.PI * 2 * (end ? 1 : -1), r(end / steps) * (1 - v))));
  };
  if (curve) run((t) => catmull(points, t), (points.length - 1) * 8, rad);
  else for (let k = 0; k < points.length - 1; k++) run((t) => add(points[k], mul(sub(points[k + 1], points[k]), t)), 1, rad);
  return out;
}

/** Revolve a (radius, z) profile about the Z axis. */
export function lathe(profile: [number, number][], seg = 48): Geo {
  const n = profile.length - 1;
  return grid(seg, n, (i, v) => {
    const [r, z] = profile[Math.round(v * n)], a = i * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  });
}

/** Body panel: cross-sections [x, yTop, yBottom, halfWidth] joined smoothly. `sq` > 2 makes it boxier. */
export function loft(st: number[][], sq = 2.6, seg = 28): Geo {
  const out = empty(), steps = (st.length - 1) * 6;
  const at = (t: number) => {
    const a = catmull(st.map((s) => [s[0], s[1], s[2]] as V3), t), b = catmull(st.map((s) => [s[3], 0, 0] as V3), t);
    return { x: a[0], top: a[1], bot: a[2], w: Math.max(0.002, b[0]) };
  };
  const pw = (c: number) => Math.sign(c) * Math.pow(Math.abs(c), 2 / sq);
  const pt = (i: number, t: number, k = 1): V3 => {
    const s = at(t), a = i * Math.PI * 2, mid = (s.top + s.bot) / 2, h = (s.top - s.bot) / 2;
    return [s.x, mid + pw(Math.sin(a)) * h * k, pw(Math.cos(a)) * s.w * k];
  };
  merge(out, grid(seg, steps, (i, t) => pt(i, t), true));
  merge(out, grid(seg, 1, (i, v) => pt(i, 0, 1 - v), false));
  merge(out, grid(seg, 1, (i, v) => pt(i, 1, 1 - v), true));
  return out;
}

export function box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): Geo {
  const g = empty(), h = [sx / 2, sy / 2, sz / 2];
  const P = (x: number, y: number, z: number): V3 => [cx + x * h[0], cy + y * h[1], cz + z * h[2]];
  const faces: number[][][] = [
    [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
    [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
    [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
  ];
  for (const f of faces) merge(g, quad(P(f[0][0], f[0][1], f[0][2]), P(f[1][0], f[1][1], f[1][2]), P(f[2][0], f[2][1], f[2][2]), P(f[3][0], f[3][1], f[3][2])));
  return g;
}

export const sphere = (c: V3, r: number, sx = 1, sy = 1, sz = 1): Geo =>
  grid(20, 14, (i, j) => {
    const a = i * Math.PI * 2, b = (j - 0.5) * Math.PI;
    return [c[0] + Math.cos(a) * Math.cos(b) * r * sx, c[1] + Math.sin(b) * r * sy, c[2] - Math.sin(a) * Math.cos(b) * r * sz];
  });
