import { Geo } from './geom';
import { M4, V3, mat, mmul, perspective, lookAt, transformPoint, scale, norm } from './math';

export type Mat = { color: V3; metal?: number; rough?: number; slot?: number; emit?: number; alpha?: number; tex?: WebGLTexture | null; unlit?: number; key?: string };
export type Mesh = { vao: WebGLVertexArrayObject; count: number; buffers: WebGLBuffer[] };
export type Draw = { mesh: Mesh; mat: Mat; model: M4; fade?: number; noReflect?: boolean; shadow?: boolean };
export type Look = {
  key: V3; keyDir: V3; fill: V3; sky: V3; ground: V3; rim: V3; env: V3; fog: V3; fogNear: number; fogFar: number; exposure: number;
};
export const LOOK: Look = {
  key: [1.5, 1.42, 1.34], keyDir: [0.35, 0.8, 0.55], fill: [0.22, 0.23, 0.26], sky: [0.55, 0.57, 0.62], ground: [0.16, 0.14, 0.13],
  rim: [0.6, 0.62, 0.7], env: [1, 1, 1], fog: [0.04, 0.035, 0.035], fogNear: 14, fogFar: 40, exposure: 1,
};
export type Paint = { paint: V3; panel: V3; trim: V3 };

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 u;
uniform mat4 VP, M; uniform float flatten; uniform vec3 keyDir;
out vec3 vP, vN; out vec2 vU;
void main(){
  vec4 w = M*vec4(p,1.); vP=w.xyz; vN=mat3(M)*n; vU=u;
  if(flatten>0.){ w.xyz -= keyDir*((w.y)/max(keyDir.y,.2)); w.y=.004; }
  gl_Position = VP*w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vP, vN; in vec2 vU; out vec4 o;
uniform vec3 eye, color, key, keyDir, fill, sky, ground, rim, envTint, fogCol, paint, panel, trim;
uniform float metal, rough, emit, alpha, unlit, useTex, fogNear, fogFar, exposure, flatten, mirrored, glow;
uniform int slot; uniform sampler2D tex;
vec3 envMap(vec3 r){
  vec3 c = mix(ground*.6, sky, smoothstep(-.25,.45,r.y));
  float strip = smoothstep(.55,.62,r.y)*smoothstep(.86,.78,r.y);
  float side = smoothstep(.86,.98,dot(r,normalize(vec3(-.7,.25,.65))));
  float side2 = smoothstep(.93,.99,dot(r,normalize(vec3(.9,.15,-.3))));
  return (c + key*strip*.9 + key*side*.7 + rim*side2*1.2)*envTint;
}
void main(){
  if(flatten>0.){ o=vec4(0.,0.,0.,alpha); return; }
  if(mirrored>0. && vP.y>0.) discard;
  vec3 base = color;
  if(slot==1) base=paint; else if(slot==2) base=panel; else if(slot==3) base=trim;
  float a = alpha;
  if(useTex>0.){ vec4 t=texture(tex,vU); base*=t.rgb; a*=t.a; if(a<.02) discard; }
  float f = clamp((length(vP-eye)-fogNear)/(fogFar-fogNear),0.,1.);
  if(unlit>0.){ o=vec4(mix(base*glow,fogCol,f),a); return; }
  vec3 alb = pow(base, vec3(2.2));
  vec3 N = normalize(vN), V = normalize(eye-vP); if(dot(N,V)<0.) N=-N;
  vec3 L = normalize(keyDir), H = normalize(L+V);
  float nl = max(dot(N,L),0.), nv = max(dot(N,V),.001);
  float ao = mix(.45,1.,smoothstep(0.,.75,abs(vP.y)));
  vec3 diff = alb*(1.-metal)*(key*nl*.85 + fill + mix(ground,sky,N.y*.5+.5)*.8)*ao;
  float sh = mix(220.,8.,rough);
  vec3 F0 = mix(vec3(.045), alb, metal);
  vec3 F = F0 + (1.-F0)*pow(1.-nv,5.)*(1.-rough*.7);
  vec3 spec = F0*key*pow(max(dot(N,H),0.),sh)*(1.-rough)*(sh*.03) + F*envMap(reflect(-V,N))*mix(1.,.18,rough)*ao;
  vec3 c = diff + spec + rim*pow(1.-nv,3.)*.35*(1.-rough*.5) + alb*emit*3.;
  c *= exposure;
  c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c = pow(clamp(c,0.,1.), vec3(1./2.2));
  o = vec4(mix(c,fogCol,f), a);
}`;

export class Renderer {
  gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private loc = new Map<string, WebGLUniformLocation | null>();
  private white: WebGLTexture;
  vp: M4 = mat();
  eye: V3 = [0, 1, 5];
  look: Look = LOOK;
  glow = 1;
  ratio: number;
  w = 1; h = 1;
  private meshes: Mesh[] = [];
  private textures: WebGLTexture[] = [];
  private slow = 0;

  constructor(public canvas: HTMLCanvasElement, opts: { alpha?: boolean; preserve?: boolean; ratio?: number } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: !!opts.alpha, premultipliedAlpha: false, stencil: true, preserveDrawingBuffer: !!opts.preserve });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.ratio = opts.ratio ?? Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.25 : 1.6);
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    this.prog = p;
    this.white = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.white);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  }

  mesh(g: Geo): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!, buffers: WebGLBuffer[] = [];
    gl.bindVertexArray(vao);
    [[g.p, 3], [g.n, 3], [g.u, 2]].forEach(([data, size], k) => {
      const b = gl.createBuffer()!; buffers.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data as number[]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size as number, gl.FLOAT, false, 0, 0);
    });
    const e = gl.createBuffer()!; buffers.push(e);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const m = { vao, count: g.i.length, buffers };
    this.meshes.push(m);
    return m;
  }

  texture(src: TexImageSource): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.textures.push(t);
    return t;
  }

  resize(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    this.w = Math.max(1, w); this.h = Math.max(1, h);
    const W = Math.round(this.w * this.ratio), H = Math.round(this.h * this.ratio);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
  }

  /** shift moves the picture sideways / up without turning the camera (share of the screen) */
  camera(eye: V3, at: V3, fovDeg: number, shiftX = 0, shiftY = 0) {
    const p = perspective((fovDeg * Math.PI) / 180, this.w / this.h, 0.1, 200);
    p[8] = -shiftX * 2; p[9] = -shiftY * 2;
    this.eye = eye;
    this.vp = mmul(p, lookAt(eye, at));
  }

  project(p: V3) {
    const t = transformPoint(this.vp, p);
    return { x: ((t[0] / t[3]) * 0.5 + 0.5) * this.w, y: (0.5 - (t[1] / t[3]) * 0.5) * this.h, z: t[3] };
  }

  private u(n: string) {
    if (!this.loc.has(n)) this.loc.set(n, this.gl.getUniformLocation(this.prog, n));
    return this.loc.get(n)!;
  }

  begin(bg: V3 | null, paint: Paint) {
    const gl = this.gl, L = this.look;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...(bg ?? [0, 0, 0]), bg ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(this.u('VP'), false, this.vp);
    gl.uniform3fv(this.u('eye'), this.eye);
    for (const k of ['key', 'fill', 'sky', 'ground', 'rim'] as const) gl.uniform3fv(this.u(k), L[k]);
    gl.uniform3fv(this.u('keyDir'), norm(L.keyDir));
    gl.uniform3fv(this.u('envTint'), L.env);
    gl.uniform3fv(this.u('fogCol'), L.fog);
    gl.uniform1f(this.u('fogNear'), L.fogNear);
    gl.uniform1f(this.u('fogFar'), L.fogFar);
    gl.uniform1f(this.u('exposure'), L.exposure);
    gl.uniform1f(this.u('glow'), this.glow);
    this.setPaint(paint);
  }

  setPaint(p: Paint) {
    this.gl.uniform3fv(this.u('paint'), p.paint);
    this.gl.uniform3fv(this.u('panel'), p.panel);
    this.gl.uniform3fv(this.u('trim'), p.trim);
  }

  draw(d: Draw, mode: 'normal' | 'mirror' | 'shadow' = 'normal') {
    const gl = this.gl, m = d.mat, alpha = (m.alpha ?? 1) * (d.fade ?? 1);
    if (alpha <= 0.01) return;
    gl.uniformMatrix4fv(this.u('M'), false, mode === 'mirror' ? mmul(scale(1, -1, 1), d.model) : d.model);
    gl.uniform3fv(this.u('color'), m.color);
    gl.uniform1f(this.u('metal'), m.metal ?? 0);
    gl.uniform1f(this.u('rough'), m.rough ?? 0.5);
    gl.uniform1i(this.u('slot'), m.slot ?? 0);
    gl.uniform1f(this.u('emit'), m.emit ?? 0);
    gl.uniform1f(this.u('alpha'), mode === 'shadow' ? 0.38 * (d.fade ?? 1) : alpha);
    gl.uniform1f(this.u('unlit'), m.unlit ?? 0);
    gl.uniform1f(this.u('useTex'), m.tex ? 1 : 0);
    gl.uniform1f(this.u('flatten'), mode === 'shadow' ? 1 : 0);
    gl.uniform1f(this.u('mirrored'), mode === 'mirror' ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, m.tex || this.white);
    gl.depthMask(alpha > 0.98 && mode !== 'shadow');
    if (mode === 'shadow') { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); }
    gl.bindVertexArray(d.mesh.vao);
    gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_INT, 0);
    if (mode === 'shadow') gl.disable(gl.STENCIL_TEST);
    gl.depthMask(true);
  }

  clearDepth() { this.gl.clear(this.gl.DEPTH_BUFFER_BIT); }

  /** Drop 20% of the pixels when frames keep coming late. */
  adapt(dt: number) {
    if (dt > 0.2) return;
    this.slow = Math.max(0, this.slow + (dt > 0.028 ? 1 : -1));
    if (this.slow > 45 && this.ratio > 0.75) { this.ratio *= 0.8; this.slow = 0; this.resize(); }
  }

  dispose() {
    const gl = this.gl;
    for (const m of this.meshes) { gl.deleteVertexArray(m.vao); m.buffers.forEach((b) => gl.deleteBuffer(b)); }
    this.textures.forEach((t) => gl.deleteTexture(t));
    this.meshes = []; this.textures = [];
    gl.deleteProgram(this.prog);
  }
}

/** A render loop that runs only while its element is near the screen and the tab is visible. */
export function loop(el: Element, frame: (dt: number, t: number) => void) {
  let raf = 0, last = 0, on = false;
  const tick = (now: number) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    frame(dt, now / 1000);
    raf = requestAnimationFrame(tick);
  };
  const set = () => {
    const run = on && !document.hidden;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const io = new IntersectionObserver((e) => { on = e[0].isIntersecting; set(); }, { rootMargin: '10%' });
  io.observe(el);
  document.addEventListener('visibilitychange', set);
  return () => { io.disconnect(); document.removeEventListener('visibilitychange', set); cancelAnimationFrame(raf); };
}
