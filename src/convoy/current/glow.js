// The light in the bars: a skin of it on the copper, a halo with arcs in it round that, and what falls on the ground, as wide as the bar strikes. One mesh a section, seen only while there is something in one of its bars. It reads the bars and touches nothing.
// While the breaker buzzes the light creeps out from its plate; when the bar is live it runs through in an instant, from the plate or from the pan it came out of, and stands there crawling.
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Sphere, Vector3, Vector4 } from 'three';
import { approach, clamp01 } from '../../core/math.js'; import { VOLT } from '../../world/layout.js';
/** The colour of the current and of nothing else. */ export const VITRIOL = 0x2a5cff;
const RUN = 0.14 /* s from end to end */, SKIN = 0.095, HALO = 0.42, STEP = 0.5; /** Middle of the copper over the floor of its bar, on the ground and overhead (tools/blender/station/stkit.py). */ const COPPER = 0.8, OVER = 3.36;

export class Glow {
  constructor(ctx, works) {
    this.works = works; this.t = 0; this.list = works.bars.list; this.bars = this.list.map(() => new Vector4()); /* where it starts, how far it has run, live, warning */ this.mat = glowMaterial(this.bars, this.list.length); this.meshes = []; /** Of each bar: metres along it at every one of its points, its whole length, what it showed last. */ this.info = this.list.map(() => ({ along: [], length: 0, shown: null }));
    for (const P of works.place.Ps) this._section(P);
  }
  _section(P) {
    const pos = [], bar = [], uv = [], index = []; this.list.forEach((b, i) => { if (b.P === P) this._bar(b, i, { pos, bar, uv, index }); }); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('bar', new BufferAttribute(new Float32Array(bar), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index); g.boundingSphere = new Sphere(new Vector3(0, 2, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 2);
    const m = new Mesh(g, this.mat); m.name = `current_${P.id}`; m.visible = false; m.renderOrder = 3; m.castShadow = m.receiveShadow = false; P.object3D.add(m); this.meshes.push({ P, m });
  }
  /** Along the bar: skin and halo, also up the risers where it goes overhead, and the ground under what stands on it. bar: metres along it, which one, 0 skin, 1 ground, 2 halo. */
  _bar(b, i, G) {
    const I = this.info[i], { pts, over = [], y } = b.def, floor = y - VOLT.up, up = floor + OVER, v = (p, s, kind, u, w) => { G.pos.push(...p); G.bar.push(s, i, kind); G.uv.push(u, w); return G.pos.length / 3 - 1; }, quad = (a, c, d, e) => G.index.push(a, c, d, a, d, e);
    /** From p to q: the skin with four sides, and two bands of halo across each other. */ const tube = (p, q, s0) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (L < 0.01) return s0; const d = q.map((c, k) => (c - p[k]) / L), n1 = Math.abs(d[1]) > 0.5 ? [1, 0, 0] : [-d[2], 0, d[0]], n2 = Math.abs(d[1]) > 0.5 ? [0, 0, 1] : [0, 1, 0], n = Math.max(1, Math.round(L / STEP)), C = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]; let last = null;
      for (let k = 0; k <= n; k++) { const t = (k / n) * L, row = C.map(([a, c], j) => v(p.map((o, m) => o + d[m] * t + (n1[m] * a + n2[m] * c) * SKIN), s0 + t, 0, s0 + t, j)); if (last) for (let j = 0; j < 4; j++) quad(last[j], row[j], row[j + 1], last[j + 1]); if (k === 0 || k === n) quad(row[0], row[1], row[2], row[3]); last = row; }
      for (const e of [[1, 1], [1, -1]]) { last = null; for (let k = 0; k <= n; k++) { const t = (k / n) * L, row = [-1, 1].map((g) => v(p.map((o, m) => o + d[m] * t + (n1[m] * e[0] + n2[m] * e[1]) * g * HALO * 0.7071), s0 + t, 2, s0 + t, g)); if (last) quad(last[0], last[1], row[1], row[0]); last = row; } } return s0 + L;
    };
    let s = 0; const at = ([x, z], h) => [x, h, z], copper = floor + COPPER, high = (k) => (over.includes(k) ? up : copper); I.along = [];
    for (let k = 0; k + 1 < pts.length; k++) {
      if (k && high(k) !== high(k - 1)) s = tube(at(pts[k], high(k - 1)), at(pts[k], high(k)), s); I.along.push(s); const s0 = s, [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; s = tube(at(pts[k], high(k)), at(pts[k + 1], high(k)), s); if (over.includes(k)) continue;
      const n = Math.max(1, Math.round(L / STEP)), r = VOLT.reach; let last = null; for (let j = 0; j <= n; j++) { const t = (j / n) * L, row = [-1, 0, 1].map((e) => v([ax + dx * t - dz * e * r, floor + 0.045, az + dz * t + dx * e * r], s0 + t, 1, s0 + t, e)); if (last) for (let e = 0; e < 2; e++) quad(last[e], last[e + 1], row[e + 1], row[e]); last = row; }
    } I.length = s;
  }
  /** Metres along a bar where the current comes in: at the plate that was shot, or in the pan it came out of. */
  _start(b, I) {
    const m = b.from ? b.P.marker(b.from) : null, box = m ? null : b.P.def.pans.find((p) => p.id === b.from)?.box, to = m ? [m.pos.x, m.pos.z] : box ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : b.def.pts[0]; let best = 0, near = Infinity;
    for (let k = 0; k + 1 < b.def.pts.length; k++) { const [ax, az] = b.def.pts[k], [bx, bz] = b.def.pts[k + 1], dx = bx - ax, dz = bz - az, t = clamp01(((to[0] - ax) * dx + (to[1] - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(to[0] - ax - dx * t, to[1] - az - dz * t); if (d < near) { near = d; best = I.along[k] + t * Math.hypot(dx, dz); } } return best;
  }
  update(dt) {
    this.t += dt; this.mat.uniforms.uTime.value = this.t;
    this.list.forEach((b, i) => {
      const u = this.bars[i], I = this.info[i]; if (b.state === 'warn') { u.x = this._start(b, I); u.w = 1 - b.t / b.span; u.y = 0.6 + u.w * u.w * 0.35 * I.length; u.z = 0; I.shown = 'warn'; return; }
      u.w = 0; if (b.state === 'live') { if (I.shown !== 'live') { I.shown = 'live'; u.x = this._start(b, I); } u.y = ((VOLT.live - b.t + dt) / RUN) * I.length; u.z = 1; } else { I.shown = null; u.z = approach(u.z, 0, dt / 0.22); }
    }); for (const { P, m } of this.meshes) m.visible = this.list.some((b, i) => b.P === P && (this.bars[i].z > 0 || this.bars[i].w > 0));
  }
  hide() { for (const { m } of this.meshes) m.visible = false; }
  reset() { for (const u of this.bars) u.set(0, 0, 0, 0); for (const I of this.info) I.shown = null; this.hide(); }
}

/** bars[i]: x metres along where it starts, y metres it has run, z live 0..1, w warning 0..1. */
function glowMaterial(bars, n) {
  return new ShaderMaterial({
    name: 'M_current', uniforms: { uBars: { value: bars }, uTime: { value: 0 }, uBlue: { value: new Color(VITRIOL) } }, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: /* glsl */`
attribute vec3 bar; uniform vec4 uBars[${n}]; varying vec4 vB; varying vec2 vUv; varying float vKind, vS;
void main() { vB = uBars[int(bar.y + 0.5)]; vS = bar.x; vKind = bar.z; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
uniform float uTime; uniform vec3 uBlue; varying vec4 vB; varying vec2 vUv; varying float vKind, vS;
float h1(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float d = abs(vS - vB.x), on = 1.0 - smoothstep(vB.y - 0.5, vB.y + 0.1, d), power = vB.z, warn = vB.w * step(vB.z, 0.001); if (on * (power + warn) < 0.004) discard;
  // hair-thin arcs that jump twenty times a second and creep in between
  float k = floor(uTime * 22.0), ground = step(0.5, vKind) * step(vKind, 1.5), halo = step(1.5, vKind), a = 0.0; for (int i = 0; i < 3; i++) { float s = float(i) * 17.3, line = (n2(vec2(vS * 2.6 + s, k * 1.7 + s)) - 0.5) * 2.0 + (n2(vec2(vS * 9.0 + s, k * 3.1)) - 0.5) * 0.7; a += smoothstep(0.10, 0.0, abs(vUv.y - line * 0.9)); }
  float head = exp(-pow((vB.y - d) * 1.6, 2.0)) * step(d, vB.y), hum = 0.86 + 0.14 * sin(uTime * 314.0), buzz = step(0.35, h1(vec2(k, 3.0))), e = 1.0 - abs(vUv.y);
  vec3 col; float al;
  if (ground > 0.5) { float rim = smoothstep(0.10, 0.0, abs(e - 0.05)); al = clamp((0.62 * e * e + 0.45 * rim) * power + 0.10 * warn * e * buzz, 0.0, 0.85); col = uBlue * (0.9 * al * hum + 1.1 * a * e * power); }
  else if (halo > 0.5) { float g = exp(-vUv.y * vUv.y * 11.0) * smoothstep(0.0, 0.3, e), arcs = a * smoothstep(0.0, 0.3, e); al = clamp(g * (0.26 * power + 0.16 * warn * buzz) + arcs * (0.5 * power + 0.25 * warn * buzz), 0.0, 0.9); col = uBlue * (g * (0.55 * power * hum + 0.3 * warn * buzz) + arcs * (2.0 * power + 0.9 * warn * buzz)); }
  else { al = power * 0.85 + warn * 0.5 * buzz; col = uBlue * (1.5 * power * hum + 0.8 * warn * buzz); }
  col += uBlue * head * power * 2.4 * mix(1.0, 0.35, ground) * mix(1.0, exp(-vUv.y * vUv.y * 7.0), halo); gl_FragColor = vec4(col * on, al * on);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}
