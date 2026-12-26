// The two arms. Scripts describe where an arm should be in the world; these classes solve the shoulder, the telescoping
// upper arm and the elbow, and blend from whatever the arm was doing before.
import { Matrix4, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { clamp, ease, noise1 } from '../core/math.js';

const A = RIG.arm_r, B = RIG.arm_l, PIV = RIG.joints.torso.at;
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _r = new Vector3(), _u = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _tq = new Quaternion(), _m = new Matrix4();
const DOWN = new Vector3(0, -1, 0), UP = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

/** Orientation whose -Z points along dir and whose +Y is as close to top as possible. */
export function aimQuat(dir, top, out) { _d.copy(dir).normalize(); _r.crossVectors(_d, top); if (_r.lengthSq() < 1e-6) _r.crossVectors(_d, Math.abs(_d.y) < 0.9 ? UP : X); _r.normalize(); _u.crossVectors(_r, _d); return out.setFromRotationMatrix(_m.makeBasis(_r, _u, _d.negate())); }
/** Elbow of a two-bone chain from S to H with bone lengths a and b, bent towards pole. */
export function twoBone(S, H, a, b, pole, out) {
  _v.subVectors(H, S); const d = Math.max(1e-3, _v.length()); _v.multiplyScalar(1 / d); const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), s = Math.sqrt(1 - c * c);
  _w.copy(pole).addScaledVector(_v, -pole.dot(_v)); if (_w.lengthSq() < 1e-6) _w.set(-_v.y, _v.x, 0); _w.normalize(); return out.copy(S).addScaledVector(_v, a * c).addScaledVector(_w, a * s);
}
/** Length for the telescoping bone so that a chain with a fixed second bone b can span d. */
export const boneFor = (d, b, want, min, max) => clamp(clamp(want, Math.abs(d - b) + 0.5, d + b - 0.5), min, max);

const wheelPose = () => ({ E: new Vector3(), dir: new Vector3(0, 0, -1), top: new Vector3(0, 1, 0), q: new Quaternion(), roll: 0, bend: 0 });
const copyPose = (a, b) => { a.E.copy(b.E); a.q.copy(b.q); a.roll = b.roll; a.bend = b.bend; };

/** Right arm: shoulder, ram, elbow, 15 m gantry, wrist, carrier and the wheel. */
export class WheelArm {
  constructor(rig) { this.rig = rig; this.S = new Vector3(); this.cur = wheelPose(); this.from = wheelPose(); this.want = wheelPose(); this.fn = null; this.k = 1; this.T = 0; this.ease = ease.inOutCubic; this.len = A.rest; this.torn = false; this.sway = 1; /** Wrist, hub and axle in the world. */ this.W = new Vector3(); this.H = new Vector3(); this.axle = new Vector3(1, 0, 0); }
  reset() { this.mid = this.rig.get('mid_r'); this.mid0 = -7.4; this.fn = this.carry; this.k = 1; this.torn = false; this.sway = 1; this.len = A.rest; this.want.roll = this.want.bend = 0; }
  /** Move to a pose over T seconds. fn(out) writes E (elbow), dir and top (gantry axis and upper side), roll and bend, in world space, every tick. */
  to(fn, T = 1, e = ease.inOutCubic) { const root = this.rig.root; copyPose(this.from, this.cur); this.from.E.applyMatrix4(_m.copy(root.matrixWorld).invert()); this.from.q.premultiply(_q.setFromRotationMatrix(_m)); this.fn = fn; this.T = T; this.k = T > 0 ? 0 : 1; this.ease = e; }
  get settled() { return this.k >= 1; }

  // Body-relative poses, given in rest-pose coordinates of the torso.
  body(out, e, dir, top, roll = 0, bend = 0) { const M = this.rig.get('torso').matrixWorld; out.E.set(e[0] - PIV[0], e[1] - PIV[1], e[2] - PIV[2]).applyMatrix4(M); out.dir.set(...dir).transformDirection(M); out.top.set(...top).transformDirection(M); out.roll = roll; out.bend = bend; }
  /** Wheel held high beside the head. */
  carry = (o) => { const t = this.rig.t, s = this.sway; this.body(o, [14.6 + noise1(t * 0.3, 21) * 0.5 * s, 18.6 + noise1(t * 0.36, 22) * 0.6 * s, 2.6], [0.40 + noise1(t * 0.27, 23) * 0.05 * s, 0.66, -0.63 + noise1(t * 0.31, 24) * 0.06 * s], [-0.2, 0.7, 0.68], 0.35, -0.18 + noise1(t * 0.4, 25) * 0.06 * s); };
  /** Wheel dragged low behind, for the entrance. */
  trail = (o) => { const t = this.rig.t; this.body(o, [12.6, 13.6 + noise1(t * 0.5, 21) * 0.3, 4.5], [0.34, -0.33 + noise1(t * 0.9, 22) * 0.02, 0.88], [0, 0.94, 0.33], 0, 0.1); };
  /** Arm drawn back and up, wheel over the shoulder: ready to swing. */
  cock = (o) => { this.body(o, [12.4, 23.5, 1.5], [0.12, 0.78, 0.6], [0, -0.6, 0.78], 0, -0.25); };

  /** Wheel held flat-on between a shoulder pod and the player, like a shield. k: 'l' | 'r', at(): the player's position. */
  shield(k, at) {
    const s = k === 'l' ? -1 : 1, n = new Vector3(), u = new Vector3(), H = new Vector3(), f = new Vector3(), c = new Vector3();
    return (o) => { const M = this.rig.get('torso').matrixWorld; H.set(s * 5.7, 24.0 - PIV[1], -1.5).applyMatrix4(M); n.subVectors(at(), H).normalize(); u.set(1, 0, 0).transformDirection(M); u.addScaledVector(n, -u.dot(n)).normalize(); H.addScaledVector(n, 6.6); _w.crossVectors(n, u).normalize(); if (_w.y < 0) _w.negate(); // u: its right, _w: up, both square to the line of sight
      if (s > 0) f.copy(u).multiplyScalar(-0.6).addScaledVector(_w, 0.8); else f.copy(u).multiplyScalar(-0.75).addScaledVector(_w, 0.66); c.copy(u).multiplyScalar(-1).addScaledVector(_w, 0.12).normalize(); o.E.copy(H).addScaledVector(c, -A.carrier).addScaledVector(f, -A.fore); o.dir.copy(f); o.top.crossVectors(n, f); o.roll = 0; o.bend = Math.atan2(c.dot(o.top), c.dot(f)); };
  }

  update(dt) {
    const rig = this.rig, T = rig.get('torso'), up = rig.get('up_r'), ext = rig.get('ext_r'); this.S.copy(up.position).applyMatrix4(T.matrixWorld);
    const w = this.want, c = this.cur; this.fn?.(w); aimQuat(w.dir, w.top, w.q);
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.T); const k = this.ease(this.k), M = rig.root.matrixWorld; _v.copy(this.from.E).applyMatrix4(M); _q.setFromRotationMatrix(M).multiply(this.from.q); c.E.lerpVectors(_v, w.E, k); c.q.slerpQuaternions(_q, w.q, k); c.roll = this.from.roll + (w.roll - this.from.roll) * k; c.bend = this.from.bend + (w.bend - this.from.bend) * k; } else copyPose(c, w);
    solveShoulder(rig, up, ext, this.S, c.E, A.min, A.max, this); if (this.torn) return;
    const fore = rig.get('fore_r'); _tq.setFromRotationMatrix(T.matrixWorld).multiply(up.quaternion); fore.quaternion.copy(_tq.invert()).multiply(c.q); rig.get('wrist_r').quaternion.setFromAxisAngle(Z, c.roll); rig.get('carrier').quaternion.setFromAxisAngle(X, c.bend);
    _d.set(0, 0, -1).applyQuaternion(c.q); this.W.copy(c.E).addScaledVector(_d, A.fore); _q2.copy(c.q).multiply(rig.get('wrist_r').quaternion).multiply(rig.get('carrier').quaternion); _d.set(0, 0, -1).applyQuaternion(_q2); this.H.copy(this.W).addScaledVector(_d, A.carrier); this.axle.set(1, 0, 0).applyQuaternion(_q2);
  }
  /** Fill out with a chop-style reach: hub at H, arm coming from the shoulder over the top, wheel upright. */
  reach(out, H, { up = 10.5, bend = 0, pole = UP } = {}) { const L = A.fore + A.carrier, d = this.S.distanceTo(H), a = boneFor(d, L, up, A.min + 0.3, A.max - 0.2); twoBone(this.S, H, a, L, pole, out.E); out.dir.subVectors(H, out.E).normalize(); out.top.copy(pole); out.roll = 0; out.bend = bend; return out; }
}

/** Point a telescoping upper arm (rest direction -Y) at the elbow. Writes the elbow it really reached back into E. */
function solveShoulder(rig, up, ext, S, E, min, max, arm) {
  _v.subVectors(E, S); const L = clamp(_v.length(), min, max); _v.normalize(); E.copy(S).addScaledVector(_v, L); arm.len = L; _q.setFromRotationMatrix(up.parent.matrixWorld).invert(); _v.applyQuaternion(_q);
  const tilt = Math.asin(clamp(_v.x, -1, 1)), pitch = Math.atan2(-_v.z, -_v.y); up.quaternion.setFromAxisAngle(X, pitch).multiply(_q2.setFromAxisAngle(Z, tilt)); ext.position.set(0, -L, 0); arm.mid.position.set(0, arm.mid0 + (min - L) * 0.5, 0); // the middle stage follows at half speed
}

/** Left arm: shoulder, ram, elbow, forearm and a five-finger hydraulic grab. */
export class GrabArm {
  constructor(rig) { this.rig = rig; this.S = new Vector3(); this.E = new Vector3(); this.cur = { W: new Vector3(), axis: new Vector3(0, -1, 0), pole: new Vector3(0, 1, 0), open: 0.5, spin: 0 }; this.want = { W: new Vector3(), axis: new Vector3(0, -1, 0), pole: new Vector3(0, 1, 0), open: 0.5, spin: 0 }; this.from = { W: new Vector3(), axis: new Vector3(), pole: new Vector3(), open: 0, spin: 0 }; this.k = 1; this.T = 0; this.ease = ease.inOutCubic; this.up = 9; this.fingers = [0, 1, 2, 3, 4].map((i) => { const p = RIG.joints[`finger_${i}`].at, g = RIG.joints.grab.at, r = new Vector3(p[0] - g[0], 0, p[2] - g[2]).normalize(); return { node: null, axis: new Vector3().crossVectors(Y, r).negate() }; }); }
  reset() { this.mid = this.rig.get('mid_l'); this.mid0 = -6.2; this.fn = this.idle; this.k = 1; this.up = 9; this.fingers.forEach((f, i) => (f.node = this.rig.get(`finger_${i}`))); }
  /** fn(out) writes W (wrist), axis (where the grab points), pole (elbow side), open 0..1 and spin, in world space. */
  to(fn, T = 1, e = ease.inOutCubic) { const M = _m.copy(this.rig.root.matrixWorld).invert(), f = this.from, c = this.cur; f.W.copy(c.W).applyMatrix4(M); f.axis.copy(c.axis).transformDirection(M); f.pole.copy(c.pole).transformDirection(M); f.open = c.open; f.spin = c.spin; this.fn = fn; this.T = T; this.k = T > 0 ? 0 : 1; this.ease = e; }
  get settled() { return this.k >= 1; }
  body(out, w, axis, pole, open = 0.5, spin = 0) { const M = this.rig.get('torso').matrixWorld; out.W.set(w[0] - PIV[0], w[1] - PIV[1], w[2] - PIV[2]).applyMatrix4(M); out.axis.set(...axis).transformDirection(M); out.pole.set(...pole).transformDirection(M); out.open = open; out.spin = spin; }
  idle = (o) => { const t = this.rig.t; this.body(o, [-12.2 + noise1(t * 0.3, 41) * 0.5, 13.4 + noise1(t * 0.35, 42) * 0.7, -7.2 + noise1(t * 0.28, 43) * 0.6], [-0.12, -0.9, -0.42], [-0.8, 0.2, 0.5], 0.45 + noise1(t * 0.45, 44) * 0.35, noise1(t * 0.2, 45) * 0.8); };
  raise = (o) => { this.body(o, [-9.4, 25.5, -7.5], [0, -0.45, -0.9], [-0.9, 0.1, 0.5], 0.15, 0); };
  update(dt) {
    const rig = this.rig, T = rig.get('torso'), up = rig.get('up_l'), ext = rig.get('ext_l'), w = this.want, c = this.cur; this.S.copy(up.position).applyMatrix4(T.matrixWorld); this.fn?.(w);
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.T); const k = this.ease(this.k), M = rig.root.matrixWorld, f = this.from; c.W.copy(f.W).applyMatrix4(M).lerp(w.W, k); c.axis.copy(f.axis).transformDirection(M).lerp(_w.copy(w.axis).normalize(), k).normalize(); c.pole.copy(f.pole).transformDirection(M).lerp(w.pole, k); c.open = f.open + (w.open - f.open) * k; c.spin = f.spin + (w.spin - f.spin) * k; } else { c.W.copy(w.W); c.axis.copy(w.axis).normalize(); c.pole.copy(w.pole); c.open = w.open; c.spin = w.spin; }
    const d = this.S.distanceTo(c.W), a = boneFor(d, B.fore, this.up, B.min, B.max); if (d > a + B.fore - 0.02) c.W.sub(this.S).multiplyScalar((a + B.fore - 0.02) / d).add(this.S); twoBone(this.S, c.W, a, B.fore, c.pole, this.E); solveShoulder(rig, up, ext, this.S, this.E, B.min, B.max, this);
    const fore = rig.get('fore_l'), grab = rig.get('grab'); _u.copy(c.pole); aimQuat(_v.subVectors(c.W, this.E), UP, _q); const fw = _fw.copy(_q); _tq.setFromRotationMatrix(T.matrixWorld).multiply(up.quaternion); fore.quaternion.copy(_tq.invert()).multiply(fw);
    _q.setFromUnitVectors(DOWN, c.axis).multiply(_q2.setFromAxisAngle(Y, c.spin)); grab.quaternion.copy(fw.invert()).multiply(_q); const open = -0.35 + clamp(c.open, 0, 1.1) * 1.15; for (const f of this.fingers) f.node.quaternion.setFromAxisAngle(f.axis, open);
  }
}
const _fw = new Quaternion();
