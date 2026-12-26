// Smoke ribbons behind missiles, grenades and flying wreckage. Camera-facing strips rebuilt each frame into one buffer.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import { DEPTH } from './shaders.js';
import { rnd } from './util.js';

const N = 40, F = 14; // points per trail, floats per vertex
const VERT = /* glsl */`
attribute vec4 aUv, aCol, aLit; varying vec4 vUv4, vCol, vLit; varying float vZ; varying vec4 vHaze;
void main() { vUv4 = aUv; vCol = aCol; vLit = aLit; vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vZ = -mv.z; vHaze = fxHaze(position, cameraPosition); }`;
const FRAG = /* glsl */`
uniform sampler2D tNoise; uniform float uHot; uniform vec3 uSunCol, uAmbM, uAmbG; varying vec4 vUv4, vCol, vLit; varying float vZ; varying vec4 vHaze;
void main() {
  float v = vUv4.y, age = vUv4.z, sd = vUv4.w; float n1 = texture2D(tNoise, vec2(vUv4.x * 0.16 + sd, v * 0.20 + sd * 3.1)).r, n2 = texture2D(tNoise, vec2(vUv4.x * 0.45 + sd * 5.0, v * 0.5 - sd)).g, n = n1 * 0.65 + n2 * 0.35; float w = v + (n1 - 0.5) * 0.9 * age;
  float body = 1.0 - w * w; float a = clamp(body, 0.0, 1.0) * smoothstep(age * 0.95 - 0.35, age * 0.95 + 0.25, n + 0.12) * vCol.a; a *= softFade(vZ, 0.25) * smoothstep(0.15, 1.2, vZ);
  float nz = sqrt(max(0.0, 1.0 - v * v)); float l = vLit.x * v + vLit.y * nz; float back = max(0.0, -vLit.y) * 0.8 * (1.0 - body * 0.6); float sun = smoothstep(-0.7, 1.0, l + (n - 0.5) * 0.9) * 0.75 + back;
  vec3 c = vCol.rgb * (uSunCol * sun * vLit.z + uAmbM * 0.95 + uAmbG * 0.25 * nz); c *= a; float h = vLit.w; c += vec3(1.0, 0.33, 0.07) * h * h * 14.0 * uHot * clamp(body, 0.0, 1.0);
  c = mix(c, vHaze.rgb * a, vHaze.a); if (max(a, c.r) < 0.002) discard; gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const _t = new Vector3(), _c = new Vector3(), _s = new Vector3(), _q = new Vector3(), _l = new Vector3();
export class Trails {
  constructor({ cap = 40, uniforms, haze }) {
    this.cap = cap; const g = (this.geometry = new BufferGeometry()); const nv = cap * N * 2; this.a = { position: new Float32Array(nv * 3), aUv: new Float32Array(nv * 4), aCol: new Float32Array(nv * 4), aLit: new Float32Array(nv * 4) }; for (const k in this.a) { const b = new BufferAttribute(this.a[k], k === 'position' ? 3 : 4); b.setUsage(DynamicDrawUsage); g.setAttribute(k, b); }
    const ix = new Uint32Array(cap * (N - 1) * 6); this.ix = ix; g.setIndex(new BufferAttribute(ix, 1).setUsage(DynamicDrawUsage)); g.setDrawRange(0, 0); this.uniforms = uniforms;
    this.material = new ShaderMaterial({ name: 'fx_trails', uniforms, vertexShader: haze + VERT, fragmentShader: DEPTH + FRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.name = 'fx_trails'; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.list = Array.from({ length: cap }, () => ({ on: false, open: false, p: new Float32Array(N * 8), n: 0, head: new Vector3(), last: new Vector3(), dist: 0, life: 1, step: 0.8, w0: 0.1, w1: 0.6, col: [1, 1, 1], alpha: 1, hot: 0, seed: 0, sun: 1, wind: 0.6, rise: 0.4, acc: 0, count: 0 }));
  }
  clear() { for (const t of this.list) t.on = t.open = false; this.mesh.visible = false; }
  /** Begin a trail; call move() while the source flies and close() when it is gone. */
  open(pos, { life = 1.2, step = 0.8, w0 = 0.08, w1 = 0.6, color, alpha = 0.7, hot = 0, /** 0..1: how brightly it glows while hot. */ glow = 1, wind = 0.6, rise = 0.4, sun = 1 }) {
    let t = null; for (const x of this.list) if (!x.on) { t = x; break; } if (!t) return null; t.on = t.open = true; t.n = 0; t.dist = 0; t.count = 0; t.acc = 0; t.life = life; t.step = step; t.w0 = w0; t.w1 = w1; t.col = color; t.alpha = alpha; t.hot = hot; t.glow = Math.sqrt(glow); t.seed = rnd() * 9; t.sun = sun; t.wind = wind; t.rise = rise; t.head.copy(pos); t.last.copy(pos); this._push(t, pos); return t;
  }
  _push(t, p) { const a = t.p; if (t.n === N) { a.copyWithin(0, 8); t.n--; } const o = t.n++ * 8; a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = 0; const c = t.count++, q = t.seed * 7; /* neighbouring points drift alike, or the ribbon would fold over itself */ a[o + 4] = 0.3 * Math.sin(c * 0.31 + q) + 0.14 * Math.sin(c * 0.83 + q * 2); a[o + 5] = 0.1 + 0.22 * Math.sin(c * 0.27 + q * 3) + 0.1 * Math.sin(c * 0.71 + q); a[o + 6] = 0.3 * Math.sin(c * 0.29 + q * 1.7) + 0.14 * Math.sin(c * 0.77 + q * 0.6); a[o + 7] = t.dist; }
  move(t, p) { if (!t?.open) return; let d = t.last.distanceTo(p); t.head.copy(p); let guard = 0; while (d >= t.step && guard++ < 8) { t.last.lerp(p, t.step / d); t.dist += t.step; this._push(t, t.last); d = t.last.distanceTo(p); } }
  /** Feed a trail whose source stands still (a chimney): points leave at a steady rate with their own velocity and the wind draws them out. */
  feed(t, p, dt, rate, vx, vy, vz) { if (!t?.open) return; t.head.copy(p); t.last.copy(p); t.acc += dt * rate; let n = 0; while (t.acc > 1 && n++ < 4) { t.acc -= 1; t.dist += t.step; this._push(t, p); const o = (t.n - 1) * 8, a = t.p; a[o + 4] += vx; a[o + 5] += vy; a[o + 6] += vz; } }
  close(t) { if (t) t.open = false; }
  update(dt, wind) {
    if (dt <= 0) return; for (const t of this.list) { if (!t.on) continue; const a = t.p; let drop = 0; for (let i = 0; i < t.n; i++) { const o = i * 8, age = (a[o + 3] += dt), k = 1 - Math.exp(-2.2 * age); a[o] += (a[o + 4] + wind.x * t.wind * k) * dt; a[o + 1] += (a[o + 5] + t.rise * k) * dt; a[o + 2] += (a[o + 6] + wind.z * t.wind * k) * dt; if (age > t.life) drop = i + 1; } if (drop) { a.copyWithin(0, drop * 8, t.n * 8); t.n -= drop; } if (t.n < 1 && !t.open) t.on = false; }
  }
  write(cam, sunDir) {
    const { position: P, aUv: U, aCol: C, aLit: L } = this.a, ix = this.ix; let v = 0, q = 0;
    for (const t of this.list) {
      if (!t.on) continue; const a = t.p, m = t.n + (t.open ? 1 : 0); if (m < 2) continue;
      for (let i = 0; i < m; i++) {
        const o = i * 8, live = i < t.n; if (live) _c.set(a[o], a[o + 1], a[o + 2]); else _c.copy(t.head); const age = live ? Math.min(1, a[o + 3] / t.life) : 0, ds = live ? a[o + 7] : t.dist + t.last.distanceTo(t.head);
        const j = Math.max(0, i - 2), k = Math.min(m - 1, i + 2), oj = j * 8, ok = k * 8; if (k < t.n) _t.set(a[ok], a[ok + 1], a[ok + 2]); else _t.copy(t.head); _t.x -= a[oj]; _t.y -= a[oj + 1]; _t.z -= a[oj + 2]; if (_t.lengthSq() < 1e-8) _t.set(0, 0, 1);
        _q.subVectors(cam, _c).normalize(); _s.crossVectors(_t, _q); if (_s.lengthSq() < 1e-8) _s.copy(i ? _l : _q.set(1, 0, 0)); _s.normalize(); if (i && _s.dot(_l) < 0) _s.negate(); _l.copy(_s); const w = (t.w0 + (t.w1 - t.w0) * (1 - (1 - age) * (1 - age))) * (i === 0 && !t.open ? 0.6 : 1), al = t.alpha * (1 - age) * Math.min(1, i / 2) * (t.open ? 1 : Math.min(1, (m - i) / 2)), lx = sunDir.dot(_s), ly = sunDir.dot(_q), hot = t.hot ? Math.max(0, 1 - (live ? a[o + 3] : 0) / t.hot) * t.glow : 0;
        for (let s = -1; s <= 1; s += 2) { const b = v * 3, e = v * 4; P[b] = _c.x + _s.x * w * s; P[b + 1] = _c.y + _s.y * w * s; P[b + 2] = _c.z + _s.z * w * s; U[e] = ds; U[e + 1] = s; U[e + 2] = age; U[e + 3] = t.seed; C[e] = t.col[0]; C[e + 1] = t.col[1]; C[e + 2] = t.col[2]; C[e + 3] = al; L[e] = lx; L[e + 1] = ly; L[e + 2] = t.sun; L[e + 3] = hot; v++; }
        if (i) { const z = v - 4; ix[q++] = z; ix[q++] = z + 1; ix[q++] = z + 2; ix[q++] = z + 1; ix[q++] = z + 3; ix[q++] = z + 2; }
      }
    }
    this.mesh.visible = q > 0; this.geometry.setDrawRange(0, q); if (!q) return; for (const k in this.a) { const b = this.geometry.attributes[k]; b.clearUpdateRanges(); b.addUpdateRange(0, v * b.itemSize); b.needsUpdate = true; } const I = this.geometry.index; I.clearUpdateRanges(); I.addUpdateRange(0, q); I.needsUpdate = true;
  }
}
