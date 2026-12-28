// Walking on three or four spider legs: coxa turns, femur and tibia bend. Same rules as the biped: feet live in platform space, a
// planted foot never slides, swings aim for where the hip is going to be. The root may be tilted freely (climbing, leaping).
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, lerp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Bone, twoBone, toLocal, pyr } from './ik.js';

const _a = new Vector3(), _t = new Vector3(), _k = new Vector3(), _p = new Vector3(), _up = new Vector3(), _f = new Vector3(), _h = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion(), _qc = new Quaternion(), UP = new Vector3(0, 1, 0);

export class Crawler {
  /**
   * c: { ids, phase:[0..1 per leg], body (root joint name), hip (body height), stride(v), duty, lift, kick, spread, stepTime, slack, bob, lean, springK, springC }
   */
  constructor(rig, c, onStep) {
    this.rig = rig; this.c = c; this.onStep = onStep; const R = (n) => rig.rest(n), N = (n) => rig.node(n), d = (a, b) => new Vector3().subVectors(R(b), R(a)); this.body = N(c.body); this.restY = R(c.body).y; const B = c.body;
    this.legs = c.ids.map((i, k) => { const cx = `coxa_${i}`, fe = `femur_${i}`, ti = `tibia_${i}`, tp = `tip_${i}`, l = { id: i, ph: c.phase[k], coxa: N(cx), femur: N(fe), tibia: N(ti), off: d(B, cx), oF: d(cx, fe), bF: new Bone(d(fe, ti), UP), bT: new Bone(d(ti, tp), UP), home: R(tp).clone(), pos: new Vector3(), from: new Vector3(), to: new Vector3(), planted: true, t: 0, gone: false, curl: 0 }; l.home.x *= c.spread ?? 1; l.home.z *= c.spread ?? 1; l.ang = Math.atan2(R(tp).x - R(cx).x, R(tp).z - R(cx).z); return l; });
    this.P = new Vector3(); this.Q = new Quaternion(); this.hs = new Spring(c.springK ?? 240, c.springC ?? 16); this.lp = new Spring(90, 11); this.lr = new Spring(90, 11); this.fl = new SpringV(190, 12); this.pose = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 }; this.seed = Math.random() * 1000; this.reset(0, 0, 0, 0);
  }
  reset(x, y, z, yaw) { this.y = y; this.phase = Math.random(); this.moving = false; this.pvx = this.pvz = this.af = this.ar = 0; this.speed = 0; this.t = 0; for (const s of [this.hs, this.lp, this.lr, this.fl]) s.reset(0); const cy = Math.cos(yaw), sy = Math.sin(yaw); for (const l of this.legs) { l.gone = false; l.planted = true; l.t = 0; l.curl = 0; l.lame = 0; l.pos.set(x + l.home.x * cy + l.home.z * sy, y, z - l.home.x * sy + l.home.z * cy); } this.clearPose(); }
  /** Leg `id` is damaged: it barely lifts, and the body jolts each time it comes down. */
  limp(id, k) { for (const l of this.legs) if (l.id === id) l.lame = Math.min(1, (l.lame ?? 0) + k); }
  clearPose() { const p = this.pose; p.x = p.y = p.z = p.pitch = p.yaw = p.roll = 0; }
  hit(dir, k) { this.fl.kick(dir.z * 4 * k, (Math.random() - 0.5) * 5 * k, -dir.x * 4 * k); this.hs.kick(-0.5 * k); }
  _plan(l, b, tr, T, duty) { const lead = this.moving ? duty * T * 0.5 : 0, yaw = b.yaw + (b.yawRate ?? 0) * tr, cy = Math.cos(yaw), sy = Math.sin(yaw), ox = b.x + l.home.x * cy + l.home.z * sy, oz = b.z - l.home.x * sy + l.home.z * cy; let x = ox + b.vx * (tr + lead), z = oz + b.vz * (tr + lead), y = NaN; for (let i = 0; i < 4; i++) { y = b.nav ? b.nav.floor(x, z, b.y, 0.6, 0.8) : b.y; if (y === y) break; x = lerp(x, b.x, 0.3); z = lerp(z, b.z, 0.3); } l.to.set(x, y === y ? y : b.y, z); }
  _down(l, k) { l.planted = true; l.pos.copy(l.to); l.t = 0; this.hs.kick(-this.c.kick * k * (1 + 1.6 * (l.lame ?? 0))); this.onStep?.(l, k); }

  /** b: {x, y, z, yaw, yawRate, vx, vz, air, tuck, quat (root orientation, overrides yaw), nav, low 0..1} */
  update(dt, b) {
    const c = this.c, p = this.pose, sp = (this.speed = Math.hypot(b.vx, b.vz)), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw); this.t += dt; this.y = Math.abs(this.y - b.y) > 0.7 || b.air || b.quat ? b.y : damp(this.y, b.y, 16, dt);
    if (dt > 1e-5) { const ax = (b.vx - this.pvx) / dt, az = (b.vz - this.pvz) / dt; this.af = damp(this.af, clamp(-ax * sy - az * cy, -40, 40), 14, dt); this.ar = damp(this.ar, clamp(ax * cy - az * sy, -40, 40), 14, dt); this.pvx = b.vx; this.pvz = b.vz; }
    const S = c.stride(sp), T = S / Math.max(sp, 0.25), duty = c.duty, was = this.moving; this.moving = !b.air && !b.quat && sp > (was ? 0.15 : 0.3);
    if (b.air) for (const l of this.legs) l.planted = false; else if (b.quat) this._surface(dt, b);
    else if (this.moving) { this.phase += (sp / S) * dt; for (const l of this.legs) { if (l.gone) continue; const f = (this.phase + l.ph) % 1; if (f >= duty) { if (l.planted) { l.planted = false; l.from.copy(l.pos); } l.t = (f - duty) / (1 - duty); if (l.t < 0.75) this._plan(l, b, (1 - f) * T, T, duty); } else if (!l.planted) { this._plan(l, b, 0, T, duty); this._down(l, clamp01(sp / 5) * 0.7 + 0.3); } } }
    else { let busy = 0; for (const l of this.legs) if (!l.planted && !l.gone) { busy++; l.t += dt / (c.stepTime ?? 0.16); if (l.t < 0.8) this._plan(l, b, 0, T, duty); if (l.t >= 1) this._down(l, 0.3); } if (busy < (c.together ?? 1)) { let worst = null, we = c.slack ?? 0.12; for (const l of this.legs) { if (!l.planted || l.gone) continue; const hx = b.x + l.home.x * cy + l.home.z * sy, hz = b.z - l.home.x * sy + l.home.z * cy, e = Math.hypot(l.pos.x - hx, l.pos.z - hz); if (e > we) { we = e; worst = l; } } if (worst) { worst.planted = false; worst.t = 0; worst.from.copy(worst.pos); this._plan(worst, b, 0, T, duty); } } }
    // Body height follows the feet, so it pitches on stairs and settles between them.
    let hy = 0, n = 0, px = 0, pz = 0; if (!b.air && !b.quat) for (const l of this.legs) if (!l.gone) { const y = l.planted ? l.pos.y : l.to.y; hy += y - this.y; n++; px += (y - this.y) * Math.sign(l.home.z); pz += (y - this.y) * Math.sign(l.home.x); } if (n) { hy /= n; px /= n; pz /= n; } this.sl = damp(this.sl ?? 0, clamp(-px * 1.4, -0.5, 0.5), 8, dt); this.sr = damp(this.sr ?? 0, clamp(pz * 1.4, -0.5, 0.5), 8, dt);
    const mv = smoothstep(0.2, 1.5, sp), vf = -b.vx * sy - b.vz * cy, vr = b.vx * cy - b.vz * sy, L = c.lean ?? 1; this.lp.target = clamp(-(vf * 0.012 + this.af * 0.006) * L, -0.35, 0.35); this.lr.target = clamp(-(vr * 0.02 + this.ar * 0.007) * L, -0.35, 0.35); const lp = this.lp.update(dt), lr = this.lr.update(dt), fl = this.fl.update(dt), br = this.t + this.seed; this.hs.update(dt);
    this.P.set(p.x, c.hip + hy * 0.6 + this.hs.x + p.y - (b.low ?? 0) * (c.lowDrop ?? 0.12) + Math.sin(this.phase * Math.PI * 4) * c.bob * mv + noise1(br * 0.8, 2) * 0.006 * (1 - mv), p.z); pyr(lp + p.pitch + this.sl + fl.x + Math.sin(this.phase * Math.PI * 4 + 1) * c.bob * 1.2 * mv, p.yaw + fl.y + Math.sin(this.phase * Math.PI * 2) * (c.wag ?? 0.05) * mv, lr + p.roll + this.sr + fl.z + Math.cos(this.phase * Math.PI * 2) * (c.rock ?? 0.05) * mv, this.Q); this.body.position.copy(this.P); this.body.quaternion.copy(this.Q);
  }
  /** Root tilted against a wall or rail: feet step on the plane under the body. */
  _surface(dt, b) { const c = this.c, busy = this.legs.filter((l) => !l.planted).length; let k = 0; for (const l of this.legs) { if (l.gone) continue; _t.set(l.home.x, 0, l.home.z).applyQuaternion(b.quat); _t.x += b.x + (b.sx ?? 0) * 0.07; _t.y += b.y + (b.sy ?? 0) * 0.07; _t.z += b.z + (b.sz ?? 0) * 0.07; if (l.planted) { if (busy + k < 2 && l.pos.distanceTo(_t) > 0.2) { l.planted = false; l.from.copy(l.pos); l.t = 0; k++; } } else { l.to.copy(_t); l.t += dt / 0.085; if (l.t >= 1) this._down(l, 0.5); } } }

  finish(b) {
    const r = this.rig.root, c = this.c; r.position.set(b.x, this.y, b.z); if (b.quat) r.quaternion.copy(b.quat); else r.quaternion.set(0, Math.sin(b.yaw / 2), 0, Math.cos(b.yaw / 2)); _qc.copy(r.quaternion).conjugate();
    for (const l of this.legs) {
      if (l.gone) continue; _h.copy(l.off).applyQuaternion(this.Q).add(this.P);
      if (b.air || l.curl) { const k = l.curl || (b.tuck ?? 0), s = 1 - 0.45 * k, w = Math.sin(this.t * 31 + l.ph * 9) * 0.05 * (b.flail ?? 0); _t.set(l.home.x * s * 1.1 + w, this.P.y - lerp(0.62, 0.2, k) * c.hip + w, l.home.z * s * (l.home.z > 0 ? 1.35 : 1.1)); l.pos.copy(_t).applyQuaternion(r.quaternion).add(r.position); l.from.copy(l.pos); l.to.copy(l.pos); l.t = 1; }
      else { if (!l.planted) { const t = clamp01(l.t), e = t * t * (3 - 2 * t); l.pos.lerpVectors(l.from, l.to, e); _up.set(0, 1, 0); if (b.quat) _up.applyQuaternion(b.quat); l.pos.addScaledVector(_up, Math.sin(Math.PI * Math.pow(t, 0.8)) * (c.lift * (1 - 0.75 * (l.lame ?? 0)) + clamp(l.to.y - l.from.y, 0, 0.5) * 0.5)); } _t.subVectors(l.pos, r.position).applyQuaternion(_qc); }
      // Coxa turns the leg plane towards the foot, the rest is a two-bone chain in that plane.
      _a.subVectors(_t, _h).applyQuaternion(_q3.copy(this.Q).conjugate()); const an = clamp(wrapPi(Math.atan2(_a.x, _a.z) - l.ang), -1.1, 1.1); _q.set(0, Math.sin(an / 2), 0, Math.cos(an / 2)); l.coxa.quaternion.copy(_q); _q.premultiply(this.Q); _f.copy(l.oF).applyQuaternion(_q).add(_h); _up.set(0, 1, 0).applyQuaternion(this.Q); twoBone(_f, _t, _up, l.bF.len, l.bT.len, _k); l.bF.aim(_p.subVectors(_k, _f), _up, _q2); toLocal(_q, _q2, l.femur.quaternion); l.bT.aim(_p.subVectors(_t, _k), _up, _q3); toLocal(_q2, _q3, l.tibia.quaternion);
    }
  }
  /** See Biped.carry. */
  carry(dx, dy, dz, on = null, y = 0) { for (const l of this.legs) if (!on || (on.over(l.pos.x, l.pos.z) && Math.abs(l.pos.y + dy - y) < 0.7)) { l.pos.x += dx; l.pos.y += dy; l.pos.z += dz; l.from.x += dx; l.from.y += dy; l.from.z += dz; l.to.x += dx; l.to.y += dy; l.to.z += dz; } this.y += dy; }
  land(b, k = 1) { const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw); for (const l of this.legs) { if (l.gone) continue; const x = b.x + (l.home.x * cy + l.home.z * sy) * 1.12, z = b.z + (-l.home.x * sy + l.home.z * cy) * 1.12, f = b.nav?.floor(x, z, b.y, 0.5, 0.6); l.to.set(x, f === f && f !== undefined ? f : b.y, z); l.planted = true; l.pos.copy(l.to); l.t = 0; } this.y = b.y; this.hs.kick(-this.c.kick * 3.2 * k); this.onStep?.(this.legs[0], 0.4 + 0.6 * k); }
}
