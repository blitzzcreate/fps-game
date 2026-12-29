// Spent brass. Thrown with spin, bounces, rings, rolls until it lies still and then stays on the deck; the oldest make room for new ones.
// Only casings that move cost anything per frame: what lies still is a finished matrix in the space of its vehicle (riders.js).
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshDepthMaterial, Quaternion, RGBADepthPacking, Vector3 } from 'three';
import { clamp } from '../core/math.js'; import { floorUnder, rnd, rr } from './util.js';

/** cap: how many lie around at most; r: radius in metres; len: length; ring: pitch of its sound; loud: how loud. */
export const CASES = { brass: { cap: 150, r: 0.0062, len: 0.049, ring: 1.08, loud: 0.55 }, hull: { cap: 48, r: 0.0135, len: 0.071, ring: 0.68, loud: 0.8 }, slug: { cap: 48, r: 0.0088, len: 0.036, ring: 0.88, loud: 0.8 }, case40: { cap: 36, r: 0.0345, len: 0.27, ring: 0.4, loud: 1.2, shadow: true } };
const G = 16, FLY = 0, SETTLE = 1, ROLL = 2, SLEEP = 3, EMPTY = 4;
const _m = new Matrix4(), _q = new Quaternion(), _ax = new Vector3(), _p = new Vector3(), _s = new Vector3(), _r = new Vector3();

export class Casings {
  /** shapes: {kind: geometry}; material: the props material, copied and patched. */
  constructor(ctx, shapes, material, riders) {
    this.ctx = ctx; this.riders = riders; this.group = []; this.meshes = {}; this.items = {}; this.head = {}; this.dirty = {}; this.used = {}; this.awake = []; this.wind = null; this.ringT = 0; this.resting = 0; /** Shaken awake too often in one go costs time: explosions wake at most this many. */ this.stirMax = 40;
    const mat = (this.material = material.clone()); mat.name = 'fx_casings'; const base = material.onBeforeCompile; mat.onBeforeCompile = (s) => { base(s); riders.patch(s); }; mat.customProgramCacheKey = () => 'fx_casings';
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); depth.onBeforeCompile = (s) => riders.patch(s); depth.customProgramCacheKey = () => 'fx_casings_depth';
    for (const k in CASES) {
      const C = CASES[k], g = shapes[k], m = new InstancedMesh(g, mat, C.cap), slot = new InstancedBufferAttribute(new Float32Array(C.cap), 1); slot.setUsage(DynamicDrawUsage); g.setAttribute('aSlot', slot); m.name = `fx_${k}`; m.instanceMatrix.setUsage(DynamicDrawUsage); m.instanceMatrix.array.fill(0); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = !!C.shadow; m.receiveShadow = true; m.customDepthMaterial = depth; m.userData.slot = slot;
      this.meshes[k] = m; this.group.push(m); this.head[k] = this.used[k] = 0; this.dirty[k] = { from: 1e9, to: -1 }; this.items[k] = Array.from({ length: C.cap }, (_, i) => ({ k, i, C, st: EMPTY, p: new Vector3(), v: new Vector3(), q: new Quaternion(), qt: new Quaternion(), w: new Vector3(), s: 1, t: 0, floor: 0, plat: null, grate: false, chk: 0, hits: 0, spin: 0 }));
    }
  }
  /** All casings there are, flying or lying. */ get total() { let n = 0; for (const k in this.items) for (const it of this.items[k]) if (it.st !== EMPTY) n++; return n; }
  /** How many still move. */ get live() { return this.awake.length; }
  clear() { this.awake.length = 0; for (const k in this.items) { this.head[k] = this.used[k] = 0; for (const it of this.items[k]) { it.st = EMPTY; it.plat = null; } const m = this.meshes[k]; m.instanceMatrix.array.fill(0); m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.needsUpdate = true; m.count = 0; m.visible = false; this.dirty[k].from = 1e9; this.dirty[k].to = -1; } }
  /** Everything on a platform goes: it has left the stage. */
  forget(P) { for (const k in this.items) for (const it of this.items[k]) if (it.plat === P && it.st !== EMPTY) { it.st = EMPTY; it.plat = null; this._write(it); } this.awake = this.awake.filter((it) => it.st !== EMPTY); }
  spawn(k, pos, vel, { platform = null, size = 1.2, spin = 26 } = {}) {
    const L = this.items[k], it = L[this.head[k]]; this.head[k] = (this.head[k] + 1) % L.length; if (it.st === EMPTY || it.st === SLEEP) this.awake.push(it); it.st = FLY; it.p.copy(pos); it.v.copy(vel); it.q.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    // Tumbles end over end: the axis lies across the case.
    _ax.set(rnd() - 0.5, (rnd() - 0.5) * 0.25, rnd() - 0.5).normalize().applyQuaternion(it.q); it.w.copy(_ax).multiplyScalar(spin * rr(0.7, 1.3)); it.s = size; it.t = 0; it.chk = 0; it.hits = 0; it.spin = 0; it.plat = platform; this._floor(it); if (!it.plat) it.plat = platform; if (it.i >= this.used[k]) this.used[k] = it.i + 1; return it;
  }
  _floor(it) { const f = floorUnder(this.ctx.physics, _p.copy(it.p).setY(it.p.y + 0.12), 30); it.floor = f.y; it.plat = f.platform; it.grate = f.surface === 'grate'; it.soft = f.surface === 'gravel'; it.chk = 0.1; it.wl = this.waterAt ? this.waterAt(it.p) : -Infinity; }
  _ring(it, vy) {
    if (vy < 0.9 || it.hits > (it.soft ? 1 : 3) || this.ringT > 0) return; const cam = this.ctx.camera.position; if (cam.distanceToSquared(it.p) > 150) return; this.ringT = 0.035; this.ctx.audio?.play?.(it.plat && it.grate ? 'casing_grate' : 'casing_deck', { pos: it.p, platform: it.plat ?? undefined, volume: it.C.loud * clamp(vy / 4, 0.25, 1) * (it.soft ? 0.25 : it.plat ? 1 : 0.4), rate: it.C.ring * rr(0.94, 1.08) });
  }
  update(dt) {
    if (dt <= 0) return; this.ringT -= dt; const A = this.awake;
    for (let i = A.length - 1; i >= 0; i--) { const it = A[i]; if (it.st !== SLEEP && it.st !== EMPTY) this._step(it, dt); if (it.st === SLEEP || it.st === EMPTY) { A[i] = A[A.length - 1]; A.pop(); } this._write(it); }
    for (const k in this.meshes) { const d = this.dirty[k], m = this.meshes[k]; m.count = this.used[k]; m.visible = m.count > 0; if (d.to < 0) continue; const n = d.to - d.from + 1; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(d.from * 16, n * 16); m.instanceMatrix.needsUpdate = true; m.userData.slot.clearUpdateRanges(); m.userData.slot.addUpdateRange(d.from, n); m.userData.slot.needsUpdate = true; d.from = 1e9; d.to = -1; }
  }
  _step(it, dt) {
    it.t += dt; const P = it.plat, rad = it.C.r * it.s; if (P) { if (!P.enabled) { it.st = EMPTY; return; } it.p.applyMatrix4(P.delta); it.floor += P.delta.elements[13]; }
    if (it.st === FLY) {
      it.v.y -= G * dt; if (!it.plat && it.floor < -1e3 && it.v.y < -20) { it.st = EMPTY; return; } /* over the side of the ship */ const wl = it.w.length(); if (wl > 0.01) it.q.premultiply(_q.setFromAxisAngle(_ax.copy(it.w).multiplyScalar(1 / wl), wl * dt)); it.p.addScaledVector(it.v, dt); if ((it.chk -= dt) <= 0) this._floor(it); if (it.p.y < it.wl) { it.st = EMPTY; this.onSplash?.(it.p, 0.12); return; } if (it.p.y - rad > it.floor || it.v.y > 0) return;
      const vy = -it.v.y; it.p.y = it.floor + rad; it.hits++; this._ring(it, vy); if (!it.plat) { it.v.z += (this.ctx.convoy.speed - it.v.z) * 0.8; if (it.hits > 2 || it.t > 4) { it.st = EMPTY; return; } }
      // A case never lands flat: some of the fall turns into spin and a skip to the side.
      if (vy > (it.soft ? 1.8 : 1) && it.hits < 7) { const e = it.soft ? 0.45 : 1; /* ballast swallows it */ it.v.x *= e; it.v.z *= e; it.v.y = vy * rr(0.3, 0.48) * e; it.v.x = it.v.x * 0.66 + (rnd() - 0.5) * vy * 0.22; it.v.z = it.v.z * 0.66 + (rnd() - 0.5) * vy * 0.22; it.w.multiplyScalar(0.55); it.w.x += (rnd() - 0.5) * vy * 9; it.w.z += (rnd() - 0.5) * vy * 9; return; }
      it.v.y = 0; it.st = SETTLE; it.ease = 0.14; _ax.set(0, 1, 0).applyQuaternion(it.q); _p.set(_ax.x, 0, _ax.z); if (_p.lengthSq() < 1e-3) _p.set(rnd() - 0.5, 0, rnd() - 0.5); it.qt.copy(it.q).premultiply(_q.setFromUnitVectors(_ax, _p.normalize())); return;
    }
    if (!it.plat) { it.st = EMPTY; return; }
    if (it.st === SETTLE) { it.ease -= dt; it.q.slerp(it.qt, Math.min(1, dt * 22)); if (it.ease <= 0) { it.q.copy(it.qt); _ax.set(0, 1, 0).applyQuaternion(it.q); _r.set(_ax.z, 0, -_ax.x).normalize(); it.spin = clamp(it.v.dot(_r) * 0.8 + (rnd() - 0.5) * 0.35, -1.4, 1.4); it.st = ROLL; it.t = 0; } it.p.y = it.floor + rad; return; }
    // Rolling across its axis; a leaning car lets it run on for longer.
    _ax.set(0, 1, 0).applyQuaternion(it.q); _r.set(_ax.z, 0, -_ax.x).normalize(); const e = P.matrix.elements, lean = e[4] * _r.x + e[6] * _r.z; it.spin += lean * G * 0.5 * dt; it.spin *= Math.exp(-(it.soft ? 14 : it.grate ? 2.8 : 1.6) * dt); it.p.addScaledVector(_r, it.spin * dt); it.q.premultiply(_q.setFromAxisAngle(_p.set(_r.z, 0, -_r.x), it.spin * dt / rad)); it.p.y = it.floor + rad;
    if ((it.chk -= dt) <= 0) { const was = it.floor; this._floor(it); if (it.floor < was - 0.03) { it.st = FLY; it.hits = 1; it.v.copy(_r).multiplyScalar(it.spin); return; } if (it.floor > was + 0.02) { it.floor = was; it.plat = P; it.p.addScaledVector(_r, -it.spin * 0.12); it.spin *= -0.3; } } if (Math.abs(it.spin) < 0.035 || it.t > 3) it.st = SLEEP;
  }
  _write(it) {
    const m = this.meshes[it.k], a = m.instanceMatrix.array, o = it.i * 16, d = this.dirty[it.k], s = this.riders.slot(it.plat); if (it.i < d.from) d.from = it.i; if (it.i > d.to) d.to = it.i; if (it.st === EMPTY || s < 0) { a.fill(0, o, o + 16); return; }
    // The model's base is at its origin: draw it around its middle.
    _s.set(it.s, it.s, it.s); _p.set(0, -it.C.len * 0.5 * it.s, 0).applyQuaternion(it.q).add(it.p); this.riders.toSlot(_m.compose(_p, it.q, _s), it.plat).toArray(a, o); m.userData.slot.array[it.i] = s;
  }
  /** A blow to the deck near pos: brass that lies there hops and rolls again. k about 0.2 to 1. */
  stir(pos, radius, k = 0.5) {
    let n = 0; for (const kind in this.items) for (const it of this.items[kind]) {
      if (it.st !== SLEEP || !it.plat?.enabled || n >= this.stirMax) continue; _m.fromArray(this.meshes[kind].instanceMatrix.array, it.i * 16).premultiply(it.plat.matrix); _p.set(0, it.C.len * 0.5, 0).applyMatrix4(_m); const d = _p.distanceTo(pos); if (d > radius) continue; n++; _m.decompose(_s, it.q, _r); it.p.copy(_p); const f = k * (1 - d / radius); this._floor(it); it.p.y = Math.max(it.p.y, it.floor + it.C.r * it.s);
      _r.subVectors(_p, pos).setY(0); const l = _r.length() || 1; it.v.copy(_r).multiplyScalar((2.4 * f) / l); it.v.y = 0.7 + 3 * f * rr(0.6, 1.2); it.w.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(30 * f + 6); it.hits = 2; it.t = 0; it.st = FLY; this.awake.push(it);
    }
    return n;
  }
}
