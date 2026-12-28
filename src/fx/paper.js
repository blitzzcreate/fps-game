// Paper: sheets that burst out of something, turn in the air, drift down and lie about until the next gust. Head Office's signature the way salt was the town's.
// One instanced mesh; a sheet costs something only while it is in the air. What lies on something that moves (a car, a bay, a stack) looks under itself now and then.
import { BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { cone, floorHit, floorUnder, rnd, rr } from './util.js';

const N = 560, W = 0.32, H = 0.44, UP = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), _v = new Vector3(), _p = new Vector3(), _s = new Vector3(), _q = new Quaternion(), _r = new Quaternion(), _m = new Matrix4();
const PLAIN = {}, _o = { size: 1, life: 0, hall: null };
/** Sheets are drawn a third larger than life, to be read across a hall. */
/** Typing paper, ledger cream, carbon-copy pink, green and yellow. The first two are most of it. */
const STOCK = [[0.80, 0.775, 0.70], [0.84, 0.77, 0.60], [0.80, 0.60, 0.55], [0.62, 0.74, 0.60], [0.84, 0.72, 0.38]];

function material(time) {
  const m = new MeshStandardMaterial({ name: 'fx_paper', roughness: 0.92, metalness: 0, side: DoubleSide }); m.userData.noAO = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time; // aSheet: curl, phase, flutter 0..1, number of the form
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute vec4 aSheet; varying vec2 vSheet; varying float vForm;\nfloat curl() { return aSheet.x + aSheet.z * sin(uTime * 13.0 + aSheet.y * 5.0); } vec2 along() { return vec2(cos(aSheet.y), sin(aSheet.y)); }')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec2 a = along(); objectNormal = normalize(vec3(0.0, 1.0, 0.0) - vec3(a.x, 0.0, a.y) * 2.0 * curl() * dot(position.xz, a)); }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float d = dot(position.xz, along()); transformed.y += curl() * d * d; } vSheet = position.xz / vec2(${W.toFixed(2)}, ${H.toFixed(2)}) + 0.5; vForm = aSheet.w;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSheet; varying float vForm; float hs(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (gl_FrontFacing) { // typed lines with gaps between the words, a heading, on some the blue stamp of the board
        vec2 g = vSheet; float rows = 24.0, w = fwidth(g.y) * rows, y = g.y * rows, row = floor(y), f = fract(y), far = smoothstep(0.35, 1.0, w);
        float page = step(0.10, g.x) * step(g.x, 0.90) * step(0.07, g.y) * step(g.y, 0.93), head = step(g.y, 0.17), txt = smoothstep(0.25, 0.4, f) * smoothstep(0.85, 0.7, f) * step(0.24, hs(vec2(floor(g.x * 19.0), row + vForm * 7.0))) * step(g.x, 0.55 + 0.4 * hs(vec2(row, vForm)));
        float ink = page * mix(txt * (head > 0.5 ? 1.0 : 0.72), 0.26, far); diffuseColor.rgb *= 1.0 - 0.80 * ink;
        if (fract(vForm * 0.37) > 0.6) { float r = length((g - vec2(0.70, 0.78)) * vec2(0.71, 1.0)), st = smoothstep(0.012, 0.004, abs(r - 0.085)) + smoothstep(0.012, 0.004, abs(r - 0.058)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.07, 0.42), 0.8 * min(1.0, st)); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.035; // light comes through it a little');
  };
  m.customProgramCacheKey = () => 'fx_paper'; return m;
}

export class Paper {
  constructor(fx) {
    this.fx = fx; const g = new PlaneGeometry(W, H, 3, 4).rotateX(-Math.PI / 2), a = (this.look = new InstancedBufferAttribute(new Float32Array(N * 4), 4)); a.setUsage(DynamicDrawUsage); g.setAttribute('aSheet', a); g.setAttribute('normal', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = (this.mesh = new InstancedMesh(g, material(fx.uniforms.uTime), N)); m.name = 'fx_paper'; m.instanceMatrix.setUsage(DynamicDrawUsage); m.setColorAt(0, new Color(1, 1, 1)); m.instanceColor.setUsage(DynamicDrawUsage); m.instanceColor.array.fill(1); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.visible = false;
    /** mode 0 swings from side to side, 1 rolls over and over. g: the way it glides. rest: seconds it still lies; P: what it lies on when that may move; hall: where it has to stay. */
    this.c = Array.from({ length: N }, () => ({ on: false, air: false, p: new Vector3(), v: new Vector3(), yaw: 0, yv: 0, own: 0, ph: 0, w: 4, mode: 0, tilt: 0, vt: 0.8, glide: 1, s: 1, floor: 0, chk: 0, t: 0, rest: 0, down: 0, P: null, loose: false, hall: null, curl: 0 }));
    this.n = 0; this.cur = 0; this.air = 0; this.live = 0; this.round = 0; this.lo = N; this.hi = -1;
  }
  clear() { for (const s of this.c) { s.on = s.air = false; s.P = s.hall = null; } this.n = this.cur = this.air = this.live = 0; this.lo = N; this.hi = -1; this.mesh.count = 0; this.mesh.visible = false; }
  /** The hall of the tower a point is in. */
  hallAt(p) { for (const P of this.fx.ctx.physics.platforms) { if (!P.enabled || !P.def?.hoists) continue; const s = P.def.size, o = P.position; if (Math.abs(p.x - o.x) < s[0] / 2 && Math.abs(p.z - o.z) < s[2] / 2 && p.y > o.y - 1 && p.y < P.bounds.max.y + o.y) return P; } return null; }
  _slot() { // one that is free, else one that has lain a while, else whichever is next
    let best = -1; for (let k = 0; k < N; k++) { const i = (this.cur + k) % N, s = this.c[i]; if (!s.on) { best = i; break; } if (best < 0 && !s.air) best = i; } if (best < 0) best = this.cur; this.cur = (best + 1) % N; this.n = Math.max(this.n, best + 1); return best;
  }
  /** One sheet. life: seconds it lies on the floor. */
  spawn(p, v, { size = 1, life = 0, hall } = PLAIN) {
    const i = this._slot(), s = this.c[i]; s.on = s.air = true; s.p.copy(p); s.v.copy(v); s.yaw = rnd() * 6.283; s.yv = rr(-0.7, 0.7); s.own = rnd() * 6.283; s.ph = rnd() * 6.283; s.mode = rnd() < 0.28 ? 1 : 0; s.w = s.mode ? rr(5, 9) : rr(2.6, 4.2); s.tilt = 0; s.vt = rr(0.6, 1.05); s.glide = rr(0.8, 1.9); s.s = size * rr(0.85, 1.12); s.chk = 0; s.t = s.down = 0; s.rest = life || rr(35, 80); s.P = null; s.loose = false; s.hall = hall === undefined ? this.hallAt(p) : hall; s.floor = -1e4; s.curl = rr(-0.5, 0.9);
    const u = rnd(), c = STOCK[u < 0.6 ? 0 : u < 0.86 ? 1 : u < 0.91 ? 2 : u < 0.95 ? 3 : 4], q = rr(0.86, 1.05), C = this.mesh.instanceColor, L = this.look.array; C.array[i * 3] = c[0] * q; C.array[i * 3 + 1] = c[1] * q; C.array[i * 3 + 2] = c[2] * q; C.needsUpdate = true; L[i * 4 + 1] = rnd() * 6.283; L[i * 4 + 3] = Math.floor(rnd() * 90); return s;
  }
  /** One that has lain at p for a long time. */
  lay(p) { const f = floorUnder(this.fx.ctx.physics, p, 30); if (p.y - f.y > 29) return; _v.set(0, 0, 0); _o.size = 1; _o.life = 900; _o.hall = null; const s = this.spawn(p, _v, _o); s.air = false; s.down = 0; s.floor = f.y; s.loose = floorHit.dynamic; s.P = f.platform?.def?.lift ? f.platform : null; s.p.y = f.y + 0.006 + rnd() * 0.012; s.from = s.to = rnd() < 0.5 ? 0 : Math.PI; s.tilt = s.from; }
  /** n sheets out of p (within r) in a cone round dir. */
  burst(n, p, dir, spread, v0, v1, r = 0, o = PLAIN) { _o.size = o.size ?? 1; _o.life = o.life ?? 0; _o.hall = this.hallAt(p); for (let k = this.fx.count(n); k > 0; k--) { cone(dir, spread, _v); _v.multiplyScalar(rr(v0, v1)); _p.set(p.x + rr(-r, r), p.y + rr(-r, r) * 0.6, p.z + rr(-r, r)); this.spawn(_p, _v, _o); } }
  /** A gust from p: what lies within r metres is thrown up and out, what is in the air is pushed. v: metres a second close by. */
  stir(p, r, v, up = 0.8) {
    let n = 0; for (let i = 0; i < this.n; i++) { const s = this.c[i]; if (!s.on) continue; const dx = s.p.x - p.x, dy = s.p.y - p.y, dz = s.p.z - p.z, d = Math.hypot(dx, dy, dz); if (d > r || Math.abs(dy) > r * 0.6) continue; const k = v * (1 - d / r) * rr(0.5, 1.1); if (k < 0.4) continue; const l = Math.max(0.3, Math.hypot(dx, dz)); s.v.x += (dx / l) * k; s.v.z += (dz / l) * k; s.v.y += k * up * rr(0.4, 1.1); if (!s.air) { s.air = true; s.t = 0; s.chk = 0; s.P = null; s.loose = false; s.p.y += 0.03; s.rest = Math.max(s.rest - s.down, 12); s.down = 0; } n++; } return n;
  }
  update(dt) {
    if (dt <= 0 || !this.n) return; this.air = this.live = 0; const phys = this.fx.ctx.physics;
    for (let i = 0; i < this.n; i++) {
      const s = this.c[i]; if (!s.on) continue; this.live++;
      if (!s.air) {
        s.down += dt; let moved = s.down < 0.34 + dt; if (s.P) { if (!s.P.enabled) { this._off(i); continue; } const e = s.P.delta.elements; if (e[12] || e[13] || e[14]) { s.p.applyMatrix4(s.P.delta); moved = true; if (e[13] < -0.03) { s.air = true; s.v.set(0, 0, 0); s.P = null; s.chk = 0; } } }
        if (s.loose && (i + this.round) % 24 === 0) { const f = floorUnder(phys, _p.copy(s.p).setY(s.p.y + 0.5), 6).y; if (f < s.floor - 0.05) { s.air = true; s.v.set(rr(-0.3, 0.3), 0, rr(-0.3, 0.3)); s.chk = 0; s.loose = false; } else if (f > s.floor + 0.01) { s.p.y += f - s.floor; s.floor = f; moved = true; } }
        const left = s.rest - s.down; if (left < 0) { this._off(i); continue; } if (left < 0.8) moved = true; if (moved) this._write(i, s); if (s.air) this.air++; continue;
      }
      this.air++; s.t += dt; const sp = s.v.length(), wild = Math.min(1, sp / 4), k = 1 - Math.exp(-(1.0 + 1.2 * wild) * dt); s.ph += s.w * dt * (1 + 1.8 * wild); s.yaw += s.yv * dt; const c = Math.cos(s.ph), n = Math.sin(s.ph), a = s.mode ? 0.55 * s.glide : n * s.glide * 1.25;
      s.v.x += (Math.cos(s.yaw) * a - s.v.x) * k; s.v.z += (-Math.sin(s.yaw) * a - s.v.z) * k; s.v.y += (-s.vt * (s.mode ? 1.15 + 0.35 * c : 0.35 + 1.15 * c * c) - s.v.y) * k; s.p.addScaledVector(s.v, dt); s.tilt = s.mode ? s.ph : 0.95 * c + 0.7 * wild * Math.sin(s.ph * 1.7);
      const B = s.hall; if (B) { const o = B.position, x = B.def.size[0] / 2 - 0.75, z = B.def.size[2] / 2 - 0.75; if (Math.abs(s.p.x - o.x) > x) { s.p.x = o.x + Math.sign(s.p.x - o.x) * x; s.v.x *= -0.2; } if (Math.abs(s.p.z - o.z) > z) { s.p.z = o.z + Math.sign(s.p.z - o.z) * z; s.v.z *= -0.2; } }
      if ((s.chk -= dt) <= 0) { s.chk = rr(0.25, 0.4); const f = floorUnder(phys, _p.copy(s.p).setY(s.p.y + 0.12), 30); s.floor = f.y; s.loose = floorHit.dynamic || !!f.platform?.def?.lift; s.P = f.platform?.def?.lift ? f.platform : null; } else if (s.P) s.floor += s.P.delta.elements[13];
      if (s.p.y < s.floor + 0.02 && s.v.y < 0.2) { s.air = false; s.down = 0; s.p.y = s.floor + 0.006 + (i % 9) * 0.0016; if (s.mode) s.tilt = Math.atan2(Math.sin(s.tilt), Math.cos(s.tilt)); s.from = s.tilt; s.to = Math.cos(s.tilt) < 0 ? (s.tilt < 0 ? -Math.PI : Math.PI) : 0; s.v.set(s.v.x * 0.5, 0, s.v.z * 0.5); }
      else if (s.p.y < s.floor - 3 || s.t > 40) { this._off(i); continue; } this._write(i, s);
    }
    this.round++; while (this.n > 0 && !this.c[this.n - 1].on) this.n--; const m = this.mesh; m.count = this.n; m.visible = this.live > 0;
    if (this.hi >= 0) { const f = Math.min(this.lo, this.n), n = this.hi - f + 1; if (m.instanceMatrix.updateRanges.length > 40) { m.instanceMatrix.clearUpdateRanges(); this.look.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, N * 16); this.look.addUpdateRange(0, N * 4); } else { m.instanceMatrix.addUpdateRange(f * 16, n * 16); this.look.addUpdateRange(f * 4, n * 4); } m.instanceMatrix.needsUpdate = this.look.needsUpdate = true; this.lo = N; this.hi = -1; }
  }
  _off(i) { const s = this.c[i]; s.on = s.air = false; s.P = s.hall = null; this.mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 16); if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; }
  _write(i, s) {
    let t = s.tilt, roll = 0.35 * Math.sin(s.ph * 0.6 + s.own), flap = Math.min(1, 0.35 + s.v.length() * 0.12) * 1.5, k = s.s; if (!s.air) { const u = Math.min(1, s.down / 0.3), e = 1 - (1 - u) * (1 - u); t = s.from + (s.to - s.from) * e; roll *= 1 - e; flap *= 1 - e; if (u < 1) { s.p.x += s.v.x * 0.012 * (1 - u); s.p.z += s.v.z * 0.012 * (1 - u); } k *= Math.min(1, (s.rest - s.down) / 0.8); }
    _q.setFromAxisAngle(UP, s.yaw); _q.multiply(_r.setFromAxisAngle(Z, t)); if (roll) _q.multiply(_r.setFromAxisAngle(X, roll)); _q.multiply(_r.setFromAxisAngle(UP, s.own)); _m.compose(s.p, _q, _s.setScalar(k)).toArray(this.mesh.instanceMatrix.array, i * 16);
    const L = this.look.array; L[i * 4] = s.air ? s.curl * 1.6 : (s.to ? -1 : 1) * Math.abs(s.curl) * 0.55; L[i * 4 + 2] = flap; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
  }
}
