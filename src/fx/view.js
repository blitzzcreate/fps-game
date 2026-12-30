// First-person side of the guns: flash on the weapon model, barrel smoke and brass from the eject port.
import { Matrix4, PointLight, Quaternion, Vector3, Vector4 } from 'three';
import { CELL as C, SHEET as S, Env, O, Puffs } from './puffs.js';
import { damp } from '../core/math.js'; import { spotUniforms } from './spots.js';
import { perp, rnd, rr, cone } from './util.js';

const VITRIOL = [0.0232, 0.107, 1], HOT = [1, 0.52, 0.2], CYAN = [0.32, 0.82, 1], SLAG = [1, 0.4, 0.07], CASE = { kestrel: 'brass', anvil: 'hull', notice: 'slug' };
const V = {
  star: { sheet: S.glow, cell: C.muzzle, cells: 4, size: 0.1, grow: 1.25, life: [0.028, 0.042], alpha: 0, emit: 22, drag: 0, wind: 0, floor: false, soft: 0.01, out: 0.3, ride: 1, pop: 0.05 },
  tongue: { sheet: S.glow, cell: C.tongue, cells: 4, size: 0.04, grow: 1.3, life: [0.028, 0.045], alpha: 0, emit: 26, drag: 0, wind: 0, floor: false, soft: 0.01, out: 0.3, mode: 1, aspect: 2.2, ride: 1, pop: 0.05 },
  glow: { sheet: S.glow, cell: C.soft, size: 0.3, life: 0.05, alpha: 0, emit: 1.6, drag: 0, wind: 0, floor: false, soft: 0.01, out: 0, ride: 1, pop: 0.05 },
  burst: { sheet: S.glow, cell: C.burst, cells: 4, size: 0.12, grow: 1.4, life: [0.05, 0.09], alpha: 0, emit: 10, drag: 0, wind: 0, floor: false, soft: 0.01, out: 0.1, ride: 1, pop: 0.05 },
  streamGlow: { sheet: S.glow, cell: C.soft, size: 0.09, life: 0.13, alpha: 0, emit: 1.1, drag: 0, wind: 0, floor: false, soft: 0.01, out: 0, ride: 1, pop: 0.05 },
  drip: { sheet: S.glow, cell: C.core, size: [0.005, 0.01], grow: 0.6, life: [0.12, 0.3], alpha: 0, tint: SLAG, emit: 15, drag: 1, rise: -5, wind: 0, floor: false, soft: 0.01, out: 0.4 },
  puff: { sheet: S.smoke, size: [0.012, 0.02], grow: [6, 9], life: [0.35, 0.6], alpha: 0.24, in: 0.04, out: 0.2, outPow: 1.4, tint: [0.6, 0.58, 0.55], drag: 4, rise: 0.12, wind: 0.07, turb: 0.25, erode: 0.8, spin: 1.2, soft: 0.01, floor: false },
  wisp: { sheet: S.smoke, size: [0.005, 0.008], grow: [9, 14], ease: 1.5, life: [0.7, 1.1], alpha: 0.26, in: 0.08, out: 0.25, outPow: 1.4, tint: [0.66, 0.64, 0.6], drag: 3, rise: 0.22, wind: 0.05, turb: 0.3, erode: 0.8, spin: 1, soft: 0.01, floor: false, frame0: [0, 14], frames: 46 },
  vapour: { sheet: S.smoke, size: [0.05, 0.08], grow: [2.6, 3.8], ease: 1.8, life: [0.4, 0.75], alpha: 0.42, in: 0.1, out: 0.25, outPow: 1.4, tint: [0.86, 0.885, 0.92], drag: 2.5, rise: 0.25, wind: 0.03, turb: 0.4, erode: 0.85, spin: 1, soft: 0.01, floor: false, frame0: [8, 18], frames: 40 },
  grain: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.018, 0.034], grow: [1.8, 2.6], life: [0.22, 0.42], alpha: 0.95, out: 0.5, tint: [0.8, 0.79, 0.77], drag: 0.8, rise: -3, wind: 0, floor: false, soft: 0.01 },
  zap: { sheet: S.glow, cell: C.burst, cells: 4, size: [0.07, 0.13], grow: 1.2, life: [0.05, 0.1], alpha: 0, tint: [0.46, 0.3, 1], emit: 5, drag: 0, wind: 0, floor: false, soft: 0.01, out: 0.2, ride: 1, pop: 0.05 },
  spit: { sheet: S.glow, cell: C.core, size: [0.004, 0.008], grow: 0.4, life: [0.15, 0.4], alpha: 0, tint: [0.7, 0.55, 1], emit: 18, drag: 1.5, rise: -1.5, wind: 0, turb: 3, floor: false, soft: 0.01, out: 0.3 },
  ember: { sheet: S.glow, cell: C.core, size: [0.004, 0.009], grow: 0.5, life: [0.35, 0.8], alpha: 0, tint: [1, 0.36, 0.07], emit: 16, drag: 1.5, rise: 0.5, wind: 0.04, turb: 2.2, floor: false, soft: 0.01, out: 0.4 },
};
const STYLE = {
  kestrel: { color: HOT, star: 1.0, len: 0.17, jets: 3, emit: 1, puffs: 1, light: 3.2, heat: 0.16, brass: 'brass' },
  anvil: { color: HOT, star: 1.45, len: 0.3, jets: 0, emit: 1.1, puffs: 5, light: 6.5, heat: 0.7, brass: 'hull', delay: 0.34 },
  longbow: { color: CYAN, star: 1.6, len: 0.42, jets: 2, emit: 1, puffs: 1, light: 6, heat: 0.55, brass: null },
  riveter: { color: HOT, star: 1.1, len: 0.16, jets: 2, emit: 0.9, puffs: 4, light: 3.6, heat: 0.3, brass: null },
  notice: { color: HOT, star: 1.5, len: 0.34, jets: 0, gap: 1, emit: 1, puffs: 3, light: 6, heat: 0.42, brass: null },
  ladle: { color: SLAG, star: 0, len: 0, jets: 0, emit: 1, puffs: 0, light: 2.2, heat: 0.1, brass: null },
  splicer: { color: CYAN, star: 0, len: 0, jets: 0, emit: 1, puffs: 0, light: 1.1, heat: 0.05, brass: null },
};
const SIDES = [1, -1], _p = new Vector3(), _d = new Vector3(), _r = new Vector3(), _u = new Vector3(), _v = new Vector3(), _w = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), ZERO = new Vector3(), FWD = new Vector3(0, 0, -1), one = new Vector3(1, 1, 1);

export class ViewFx {
  constructor(ctx, fx, { uniforms, haze, lights }) {
    this.ctx = ctx; this.fx = fx; this.sun = new Vector3(0, 1, 0); this.u = { ...uniforms, uHasDepth: { value: 0 }, uNear: { value: 0.01 }, uNearK: { value: 1 }, tScene: { value: null }, uHazeOn: { value: 0 }, uSunDir: { value: this.sun }, ...spotUniforms(), uLP: { value: Array.from({ length: lights }, () => new Vector4(0, -99, 0, 1)) }, uLC: { value: Array.from({ length: lights }, () => new Vector3()) } };
    this.puffs = new Puffs({ cap: 96, uniforms: this.u, haze, lights, motion: false, view: true }); this.puffs.mesh.renderOrder = 100; this.puffs.budget = 99; ctx.viewScene.add(this.puffs.mesh); this.light = new PointLight(0xffffff, 0, 3, 2); this.light.name = 'fx_view_light'; ctx.viewScene.add(this.light);
    /** Two frames particles can ride: 0 the muzzle, 1 the world as seen from the moving camera. */ this.frames = [{ delta: new Matrix4() }, { delta: new Matrix4() }]; this.prevMuzzle = new Matrix4(); this.prevCam = new Matrix4(); this.first = true; this.muzzle = null; this.E = new Env(); this.E.platform = 0; this.heat = 0; this.since = 9; this.acc = 0; this.lt = 0; this.ll = 1; this.lp = 0; this.wind = new Vector3(); this.queue = []; this.ejects = new WeakMap(); this.style = STYLE.kestrel; /** Has a gun ever said when its brass leaves (weapon:casing)? Until then it follows the shot. */ this.told = false;
  }
  reset() { this.puffs.clear(); this.heat = 0; this.light.intensity = 0; this.muzzle = null; this.queue.length = 0; this.first = true; this.since = 9; }
  _emit(t, p, v, k, color, emit) { const o = this.puffs.emit(t, p.x, p.y, p.z, v.x, v.y, v.z, this.E, k); if (o >= 0) { const d = this.puffs.d; if (color) { d[o + O.TINT] = color[0]; d[o + O.TINT + 1] = color[1]; d[o + O.TINT + 2] = color[2]; } if (emit) d[o + O.EMIT] *= emit; if (!t.ride) d[o + O.PLAT] = 1; } return o; }
  _tongue(p, dir, w, len, color, emit) { _w.copy(p).addScaledVector(dir, len * 0.9); const o = this._emit(V.tongue, _w, ZERO, w / V.tongue.size, color, emit); if (o >= 0) { this.puffs.axis(o, dir.x, dir.y, dir.z); this.puffs.d[o + O.ASPECT] = len / w; } }
  fire(e) {
    const m = e.viewMuzzle, s = (this.style = STYLE[e.weapon] ?? STYLE.kestrel); if (this.muzzle !== m) { this.muzzle = m; this.first = true; } m.updateWorldMatrix(true, false); this.prevMuzzle.copy(m.matrixWorld); _p.setFromMatrixPosition(m.matrixWorld); _d.copy(FWD).transformDirection(m.matrixWorld); const k = e.ads ? 0.72 : 1, S = s.star * k * rr(0.85, 1.2);
    this._emit(V.star, _p, ZERO, S, s.color, s.emit); if (e.weapon !== 'kestrel') this._emit(V.star, _p, ZERO, S * 0.7, s.color, s.emit); this._tongue(_p, _d, 0.036 * s.star * k, s.len * rr(0.8, 1.2), s.color, s.emit); this._tongue(_p, _d, 0.022 * s.star * k, s.len * rr(1.2, 1.6), s.color, s.emit * 0.6); this._emit(V.glow, _p, ZERO, 1.1 * s.star * k, s.color, 1);
    if (s.jets) { perp(_d, _r); _u.crossVectors(_d, _r); const a0 = rnd() * 6.28; for (let i = 0; i < s.jets; i++) { const a = a0 + (i / s.jets) * 6.283 + rr(-0.25, 0.25); _v.copy(_r).multiplyScalar(Math.cos(a)).addScaledVector(_u, Math.sin(a)).addScaledVector(_d, 0.3).normalize(); this._tongue(_p, _v, 0.02 * k, s.len * rr(0.35, 0.65), s.color, 0.8); } }
    if (s.gap) { perp(_d, _r); for (const q of SIDES) { _v.copy(_r).multiplyScalar(q).addScaledVector(_d, 0.2).normalize(); _u.copy(_p).addScaledVector(_d, -0.17); this._tongue(_u, _v, 0.026, 0.1 * rr(0.8, 1.3), s.color, 0.7); } } if (e.weapon === 'longbow') this._emit(V.burst, _p, ZERO, 1.5, CYAN, 1); for (let i = 0; i < s.puffs; i++) { cone(_d, 0.12, _v); _v.multiplyScalar(rr(0.6, 2.2)); this._emit(V.puff, _p, _v, s.star, null, 0); }
    this.light.position.copy(_p).addScaledVector(_d, 0.05); this.light.position.y += 0.05; this.light.color.setRGB(...s.color); this.lp = s.light; this.lt = 0; this.ll = 0.06; this.light.intensity = this.lp; this.heat = Math.min(1.6, this.heat + s.heat); this.since = 0; if (s.brass && !this.told) this.queue.push({ t: s.delay ?? 0.015, kind: s.brass, m });
  }
  /** One unit of a running stream: something at the muzzle, but no flash. */
  stream(e) {
    const m = e.viewMuzzle, s = (this.style = STYLE[e.weapon] ?? STYLE.ladle); if (this.muzzle !== m) { this.muzzle = m; this.first = true; m.updateWorldMatrix(true, false); this.prevMuzzle.copy(m.matrixWorld); } m.updateWorldMatrix(true, false); _p.setFromMatrixPosition(m.matrixWorld); _d.copy(FWD).transformDirection(m.matrixWorld); this._emit(V.streamGlow, _p, ZERO, rr(0.8, 1.2) * (s.color === CYAN ? 0.5 : 1), s.color, s.color === CYAN ? 0.6 : 1); if (s.color === CYAN) this._emit(V.burst, _p, ZERO, 0.26, CYAN, 0.4); else for (let i = 0; i < 2; i++) { cone(_d, 0.2, _v); _v.multiplyScalar(rr(0.4, 1.4)); this._emit(V.drip, _p, _v, rr(0.7, 1.3), null, 0); }
    this.light.position.copy(_p).addScaledVector(_d, 0.05); this.light.color.setRGB(s.color[0], s.color[1], s.color[2]); this.lp = s.light * rr(0.8, 1.1); this.lt = 0; this.ll = 0.24; this.heat = Math.min(0.9, this.heat + s.heat); this.since = 0;
  }
  /** Brass leaves the gun now: n cases from viewEject. */
  casing(e) { this.told = true; this.queue.length = 0; this.eject(CASE[e.weapon] ?? 'brass', e.viewEject ?? this.muzzle, e.n ?? 1); }
  /** Throw n cases from a point of the view layer. Several at once fall out of an open cylinder. */
  eject(kind, node, n = 1) { if (!node) return; for (let i = 0; i < n; i++) this._brass(kind, node, n > 1); }
  /** Burnt: embers whirl up past the eyes and a little smoke rises at the bottom of the view. k about 0.4 to 1.6. */
  scorch(k = 1) {
    for (let i = 0, n = Math.ceil(7 * k); i < n && this.puffs.n < 70; i++) { const z = rr(0.32, 0.7), x = (rnd() < 0.5 ? -1 : 1) * rr(0.25, 0.75) * z; _p.set(x, rr(-0.6, -0.15) * z, -z); _v.set(-x * rr(0.1, 0.6), rr(0.35, 0.95), rr(-0.1, 0.1)); this._emit(V.ember, _p, _v, rr(0.6, 1.3), null, 0); }
    if (rnd() < 0.5 * k) { _p.set(rr(-0.25, 0.25), -0.3, -0.5); _v.set(0, rr(0.2, 0.35), 0); this._emit(V.puff, _p, _v, 3, [0.12, 0.11, 0.1], 0); }
  }
  /** Scalded: white vapour rolls up over the hands and drops fly past. k about 0.4 to 1.7. */
  scald(k = 1) {
    for (let i = 0, n = Math.ceil(4 * k); i < n && this.puffs.n < 70; i++) { const z = rr(0.35, 0.7), x = (rnd() < 0.5 ? -1 : 1) * rr(0.2, 0.75) * z; _p.set(x, rr(-0.62, -0.38) * z, -z); _v.set(-x * rr(0, 0.3), rr(0.25, 0.6), rr(-0.05, 0.05)); this._emit(V.vapour, _p, _v, rr(0.8, 1.3) * z * 2, null, 0); }
    for (let i = 0, n = Math.ceil(3 * k); i < n && this.puffs.n < 70; i++) { _p.set(rr(-0.4, 0.4), rr(-0.35, -0.2), -0.55); _v.set(rr(-0.4, 0.4), rr(0.5, 1.2), 0); this._emit(V.grain, _p, _v, rr(0.7, 1.2), null, 0); }
  }
  /** Under a load of salt: a white rush from above, grains running down in front of the eyes. */
  salted(k = 1) {
    for (let i = 0, n = Math.ceil(9 * k); i < n && this.puffs.n < 70; i++) { const z = rr(0.35, 0.7); _p.set(rr(-0.8, 0.8) * z, rr(0.1, 0.6) * z, -z); _v.set(rr(-0.15, 0.15), -rr(0.3, 1.2), 0); this._emit(V.grain, _p, _v, rr(0.8, 1.6), null, 0); }
    for (let i = 0, n = Math.ceil(5 * k); i < n && this.puffs.n < 70; i++) { const z = rr(0.4, 0.7); _p.set(rr(-0.7, 0.7) * z, rr(-0.5, 0.5) * z, -z); _v.set(rr(-0.2, 0.2), -rr(0.05, 0.4), 0); this._emit(V.vapour, _p, _v, rr(1, 1.7) * z * 2, [0.8, 0.79, 0.77], 0); }
  }
  /** Electric shock: violet-white discharge (blue: vitriol, the works' own) jumps in from the edges of the view, over the hands. k about 0.4 to 1.6. */
  shock(k = 1, blue = false) {
    this.E.platform = -1; for (let i = 0, n = Math.ceil(3 * k); i < n && this.puffs.n < 70; i++) { const z = rr(0.35, 0.6), low = rnd() < 0.55, x = (low ? rr(-0.6, 0.6) : (rnd() < 0.5 ? -1 : 1) * rr(0.6, 0.85)) * z, y = (low ? rr(-0.55, -0.34) : rr(-0.35, 0.45)) * z; _p.set(x, y, -z); { const o = this._emit(V.zap, _p, ZERO, z * 2 * rr(0.8, 1.3), blue ? VITRIOL : null, blue ? 0.45 : 0); if (blue) this.puffs.ink(o, VITRIOL); } for (let j = 0; j < 3; j++) { _v.set(rr(-0.8, 0.8), rr(-0.2, 0.9), rr(-0.2, 0.2)); this._emit(V.spit, _p, _v, 1, blue ? VITRIOL : null, 0); } } this.E.platform = 0;
    this.light.position.set(rr(-0.2, 0.2), -0.05, -0.3); if (blue) this.light.color.setRGB(0.09, 0.24, 1); else this.light.color.setRGB(0.66, 0.52, 1); this.lp = 2.4 * k; this.lt = 0; this.ll = 0.12;
  }
  /** The weapon model's eject locator, found once per model. */
  _eject(m) { let e = this.ejects.get(m); if (e === undefined) { let r = m; while (r.parent && r.parent !== this.ctx.viewScene) r = r.parent; e = r.getObjectByName('eject') ?? null; this.ejects.set(m, e); } return e; }
  /** Where a point of the view layer appears in the world: same pixel, same depth, although the two cameras have different fields of view. */
  toWorld(p, out) { const c = this.ctx.camera, k = Math.tan((c.fov * Math.PI) / 360) / Math.tan((this.ctx.viewCamera.fov * Math.PI) / 360); return out.set(p.x * k, p.y * k, p.z).applyQuaternion(c.quaternion).add(c.position); }
  _brass(kind, node, dump) {
    let e = node; if (node === this.muzzle) { const l = this._eject(node); if (l) e = l; } e.updateWorldMatrix(true, false); if (e === this.muzzle) _p.set(0.03, 0.02, 0.36).applyMatrix4(e.matrixWorld); else _p.setFromMatrixPosition(e.matrixWorld); const c = this.ctx.camera; this.toWorld(_p, _w); _r.set(1, 0, 0).applyQuaternion(c.quaternion); _u.set(0, 1, 0).applyQuaternion(c.quaternion); _d.set(0, 0, -1).applyQuaternion(c.quaternion);
    if (dump) { _w.addScaledVector(_r, rr(-0.03, 0.03)).addScaledVector(_d, rr(-0.02, 0.03)); _v.copy(_r).multiplyScalar(rr(-0.5, 0.7)).addScaledVector(_u, rr(-0.6, 0.3)).addScaledVector(_d, rr(-0.7, -0.1)); } else { const hull = kind === 'hull' ? 0.75 : 1; _v.copy(_r).multiplyScalar(rr(2.1, 2.9) * hull).addScaledVector(_u, rr(1.3, 2.1) * hull).addScaledVector(_d, rr(-0.55, 0.35)); }
    const b = this.ctx.player?.body; if (b) { _v.add(b.vel); if (b.platform) _v.add(b.platform.velocityAt(b.pos, _d)); } this.fx.casings.spawn(kind, _w, _v, { platform: b?.platform ?? null, size: 1.45, spin: dump ? 9 : 30 });
  }
  update(dt, realDt) {
    if (dt > 0 && this.queue.length) for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if ((q.t -= dt) <= 0) { this.queue.splice(i, 1); this._brass(q.kind, q.m, false); } } /* a frozen hit must not freeze the flash in front of the target */ if (dt > 0 && dt < realDt * 0.3) dt = realDt * 0.6;
    const c = this.ctx.camera; this.sun.copy(this.fx.sunDir).applyQuaternion(_q.copy(c.quaternion).invert()); _m.compose(c.position, c.quaternion, one); if (this.first) this.prevCam.copy(_m); const W = this.frames[1].delta; W.copy(_m).invert().multiply(this.prevCam); if (dt > 0) this.prevCam.copy(_m); /* photo mode flies the camera away and back while nothing moves */ if (this.muzzle) { this.muzzle.updateWorldMatrix(true, false); this.frames[0].delta.copy(this.prevMuzzle).invert().premultiply(this.muzzle.matrixWorld); this.prevMuzzle.copy(this.muzzle.matrixWorld); } this.first = false; if (Math.abs(W.elements[12]) + Math.abs(W.elements[13]) + Math.abs(W.elements[14]) > 1.5) W.identity(); // teleports
    if (dt > 0) { this.since += dt; this.lt += dt; this.light.intensity = this.lt < this.ll ? this.lp * (1 - this.lt / this.ll) ** 2 : 0; this.wind.copy(this.fx.wind).applyQuaternion(_q); this.heat = damp(this.heat, 0, this.since > 0.1 ? 0.9 : 0.1, dt); this.puffs.update(dt, this.wind, this.frames); if (this.muzzle && this.since > 0.09 && this.heat > 0.28) { this.acc += dt * 34 * Math.min(1, this.heat); while (this.acc > 1) { this.acc -= 1; _p.setFromMatrixPosition(this.muzzle.matrixWorld); _v.set(rr(-0.03, 0.03), rr(0.05, 0.16), rr(-0.03, 0.03)); this._emit(V.wisp, _p, _v, 1, this.style.color === CYAN ? [0.7, 0.8, 0.85] : null, 0); } } }
    this.puffs.write(ZERO, FWD, 30);
  }
}
