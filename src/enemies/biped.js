// Two-legged walking and torso posing, used by the drudge and the bulwark.
//
// Feet live in platform space. A foot that carries weight does not move at all; the body travels over it and the leg is solved
// with IK. Swings aim for where the hip will be when the foot comes down, so stride and speed always agree. The torso rides on
// springs that react to acceleration, footfalls and hits, which is where most of the weight comes from.
// Root space: origin under the body at floor height, -Z is where the body faces.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, lerp, noise1, smoothstep, wrapPi, TAU } from '../core/math.js';
import { Bone, twoBone, toLocal, pyr } from './ik.js';

const FWD = new Vector3(0, 0, -1), _a = new Vector3(), _b = new Vector3(), _k = new Vector3(), _t = new Vector3(), _p = new Vector3(), _pole = new Vector3();
const _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion(), _q4 = new Quaternion(), _toe = new Quaternion();

class Leg {
  constructor(rig, s, side) {
    this.side = side; this.digi = !!rig.node(`toe_${s}`); const at = (n) => rig.rest(`${n}_${s}`), H = at('thigh'), K = at('shin'), A = at('foot'), T = this.digi ? at('toe') : null, v = (a, b) => new Vector3().subVectors(b, a);
    this.thigh = rig.node(`thigh_${s}`); this.shin = rig.node(`shin_${s}`); this.foot = rig.node(`foot_${s}`); this.toe = this.digi ? rig.node(`toe_${s}`) : null; this.hip = v(rig.rest('pelvis'), H); this.bT = new Bone(v(H, K), FWD); this.bS = new Bone(v(K, A), FWD); this.l1 = this.bT.len; this.l2 = this.bS.len;
    if (this.digi) { this.bF = new Bone(v(A, T), FWD); this.l3 = this.bF.len; this.a0 = Math.atan2(A.z - T.z, A.y - T.y); this.h = T.y; this.home = T.clone(); } else { this.l3 = 0; this.h = A.y; this.home = A.clone(); }
    this.reach = (this.l1 + this.l2) * 0.985 + this.l3 * 0.93; this.pos = new Vector3(); this.from = new Vector3(); this.to = new Vector3(); this.reset();
  }
  reset() { this.yaw = this.fromYaw = this.toYaw = 0; this.planted = true; this.t = 0; this.lift = 0; this.pitch = 0; this.alpha = this.a0 ?? 0; this.gone = false; this.late = 0; }
}

export class Biped {
  /**
   * c: { hip (pelvis height standing), crouchDrop, stride(v), duty:[walk, run], lift, bob, sway, twist, weight (0..1), walk, run (speeds), kick, stepWidth, lean }
   * onStep(leg, strength) fires on every footfall.
   */
  constructor(rig, c, onStep) {
    this.rig = rig; this.c = c; this.onStep = onStep; this.legs = [new Leg(rig, 'l', -1), new Leg(rig, 'r', 1)]; const n = (x) => rig.node(x), o = (a, b) => new Vector3().subVectors(rig.rest(b), rig.rest(a));
    this.n = { pelvis: n('pelvis'), spine: n('spine'), chest: n('chest'), neck: n('neck'), head: n('head') }; this.oSpine = o('pelvis', 'spine'); this.oChest = o('spine', 'chest'); this.oNeck = o('chest', 'neck'); this.oHead = o('neck', 'head'); this.arms = {};
    for (const [s, side] of [['l', -1], ['r', 1]]) { const S = rig.rest(`upperarm_${s}`), E = rig.rest(`forearm_${s}`), W = rig.rest(`hand_${s}`); const pole = new Vector3(0, 0, 1); this.arms[s] = { side, off: o('chest', `upperarm_${s}`), upper: n(`upperarm_${s}`), fore: n(`forearm_${s}`), hand: n(`hand_${s}`), pad: n(`pauldron_${s}`), bU: new Bone(new Vector3().subVectors(E, S), pole), bF: new Bone(new Vector3().subVectors(W, E), pole), S: new Vector3(), H: new Vector3(), Q: new Quaternion(), gone: false }; }
    this.P = new Vector3(); this.Q = new Quaternion(); this.SP = new Vector3(); this.SQ = new Quaternion(); this.CP = new Vector3(); this.CQ = new Quaternion(); this.HQ = new Quaternion();
    this.hs = new Spring(c.springK ?? 210, c.springC ?? 17); this.leanP = new Spring(52, 9.5); this.leanR = new Spring(52, 9.5); this.fl = new SpringV(150, 11); this.hf = new SpringV(210, 12); this.shove = new SpringV(90, 12);
    /** Additive pose written by the robot each tick, in radians and metres. */ this.pose = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, sPitch: 0, cPitch: 0, cYaw: 0, cRoll: 0, hPitch: 0, hYaw: 0, hRoll: 0 }; this.seed = Math.random() * 1000; this.reset(0, 0, 0, 0);
  }
  reset(x, y, z, yaw) {
    this.y = y; this.phase = Math.random(); this.moving = false; this.pvx = this.pvz = 0; this.af = this.ar = 0; this.t = 0; this.drag = { l: 0, r: 0 }; this.hobble = 0; this.drop = 0; this.crouch = 0; this.speed = 0; /** 0 walking .. 1 running. Robots read it before the first torso(). */ this.run = 0; this.air = 0; this.px = x; this.pz = z; for (const s of [this.hs, this.leanP, this.leanR, this.fl, this.hf, this.shove]) s.reset(0);
    const cy = Math.cos(yaw), sy = Math.sin(yaw); for (const l of this.legs) { l.reset(); l.pos.set(x + l.home.x * cy + l.home.z * sy, y, z - l.home.x * sy + l.home.z * cy); l.yaw = l.fromYaw = l.toYaw = yaw; } for (const s of 'lr') this.arms[s].gone = false; this.clearPose();
  }
  clearPose() { const p = this.pose; for (const k in p) p[k] = 0; }
  /** A blow: dir in root space, strength about 1 for a rifle hit. at: 'head' snaps the head more. side: how far right of the middle it struck, metres; off-centre hits twist the torso. */
  hit(dir, k, at, side = 0) { const z = dir.z, x = dir.x, r = Math.random() - 0.5; this.fl.kick(z * 5 * k, (-side * z * 34 + r * 2) * k, -x * 4.6 * k); this.hf.kick(z * (at === 'head' ? 15 : 5) * k, (r * 5 - side * z * 10) * k, -x * (at === 'head' ? 12 : 5) * k); this.shove.kick(x * 0.9 * k, -0.4 * k, z * 0.9 * k); }

  /** Leg s ('l' or 'r') is damaged: the body dips over it from now on. k adds up to 1. */
  limp(s, k) { if (s in this.drag) this.drag[s] = Math.min(1, this.drag[s] + k); }
  _plan(l, b, tr, S) { // where this foot should come down
    const c = this.c, run = this.run, duty = lerp(c.duty[0], c.duty[1], run), T = S / Math.max(this.speed, 0.2), lead = this.moving ? duty * T * 0.5 : 0; const yaw = b.yaw + (b.yawRate ?? 0) * tr * 0.7, cy = Math.cos(yaw), sy = Math.sin(yaw), hx = l.home.x * (c.stepWidth ?? 1) * (1 - 0.45 * run), hz = l.home.z; let x = b.x + b.vx * (tr + lead) + hx * cy + hz * sy, z = b.z + b.vz * (tr + lead) - hx * sy + hz * cy; const ox = b.x + hx * cy, oz = b.z - hx * sy; let y = NaN;
    for (let i = 0; i < 4; i++) { y = b.nav ? b.nav.floor(x, z, b.y, 0.5, 0.75) : b.y; if (y === y) break; x = lerp(x, ox, 0.45); z = lerp(z, oz, 0.45); } l.to.set(x, y === y ? y : b.y, z); l.toYaw = yaw - l.side * (c.toeOut ?? 0.1);
  }
  _liftOff(l) { l.planted = false; l.t = 0; l.from.copy(l.pos); l.fromYaw = l.yaw; }
  _touchDown(l, k) { l.planted = true; l.pos.copy(l.to); l.yaw = l.toYaw; l.t = 0; l.lift = 0; l.late = 0; this.hs.kick(-this.c.kick * k); this.onStep?.(l, k); }

  /** b: {x, y, z, yaw, yawRate, vx, vz, crouch, air (0/1), tuck, aimYaw, aimPitch, aimW, look: {yaw, pitch, w}, nav} in platform space. */
  torso(dt, b) {
    const c = this.c, p = this.pose; this.t += dt; const sp = Math.hypot(b.vx, b.vz); this.speed = sp; const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw); const run = (this.run = smoothstep(c.walk * 1.15, c.run * 0.85, sp));
    // Floor height under the body is followed smoothly so stairs do not rattle the torso.
    this.y = Math.abs(this.y - b.y) > 0.9 || b.air ? b.y : damp(this.y, b.y, 13, dt);
    if (dt > 1e-5) { const ax = (b.vx - this.pvx) / dt, az = (b.vz - this.pvz) / dt; this.af = damp(this.af, clamp(-ax * sy - az * cy, -30, 30), 14, dt); this.ar = damp(this.ar, clamp(ax * cy - az * sy, -30, 30), 14, dt); this.pvx = b.vx; this.pvz = b.vz; }
    const vf = -b.vx * sy - b.vz * cy, vr = b.vx * cy - b.vz * sy; this.crouch = damp(this.crouch, b.crouch ?? 0, c.crouchRate ?? 9, dt); const cr = this.crouch;
    // Gait clock.
    const S = c.stride(sp), duty = lerp(c.duty[0], c.duty[1], run), was = this.moving; this.moving = !b.air && sp > (was ? 0.18 : 0.32);
    if (this.moving) { if (!was) { let best = 0, bd = 9; for (let i = 0; i < 2; i++) { const l = this.legs[i], d = (l.pos.x - b.x) * b.vx + (l.pos.z - b.z) * b.vz; if (d < bd && !l.gone) { bd = d; best = i; } } this.phase = duty - best * 0.5 + 1; } this.phase += (sp / S) * dt; }
    if (b.air) { for (const l of this.legs) { l.planted = false; l.t = 1; } }
    else if (this.moving) for (let i = 0; i < 2; i++) { const l = this.legs[i], f = (this.phase + i * 0.5) % 1; if (f >= duty) { if (l.planted) this._liftOff(l); l.t = (f - duty) / (1 - duty); if (l.t < 0.75) this._plan(l, b, ((1 - f) * S) / Math.max(sp, 0.2), S); } else if (!l.planted) { this._plan(l, b, 0, S); this._touchDown(l, 0.35 + 0.65 * run); } }
    else { let busy = false; for (const l of this.legs) if (!l.planted) { busy = true; l.t += dt / (c.stepTime ?? 0.34); if (l.t < 0.8) this._plan(l, b, 0, S); if (l.t >= 1) this._touchDown(l, 0.35); } if (!busy) { let worst = null, we = 1; for (const l of this.legs) { const hx = l.home.x * cy + l.home.z * sy, hz = -l.home.x * sy + l.home.z * cy, e = Math.hypot(l.pos.x - b.x - hx, l.pos.z - b.z - hz) / 0.17 + Math.abs(wrapPi(l.yaw - b.yaw + l.side * (c.toeOut ?? 0.1))) / 0.5; if (e > we) { we = e; worst = l; } } if (worst) { this._liftOff(worst); this._plan(worst, b, 0, S); } } }
    // Pelvis: height, bob (low at mid-stance when running, high when walking), sway onto the standing foot.
    const mv = b.air ? 0 : smoothstep(0.15, 1.1, sp), ph = this.phase - duty / 2, bob = Math.cos(2 * TAU * ph) * lerp(c.bob, -c.bob * 1.7, run) * mv, sway = -Math.cos(TAU * ph) * c.sway * mv * (1 - 0.5 * run), idle = 1 - mv, br = this.t * 0.9 + this.seed; const tw = -Math.cos(TAU * this.phase) * c.twist * mv * (0.6 + 0.6 * run);
    this.hs.update(dt); this.leanP.target = clamp(-(vf * 0.022 + this.af * 0.016) * (c.lean ?? 1), -0.42, 0.34); this.leanR.target = clamp(-(vr * 0.026 + this.ar * 0.013) * (c.lean ?? 1), -0.3, 0.3); const lp = this.leanP.update(dt), lr = this.leanR.update(dt), fl = this.fl.update(dt), hf = this.hf.update(dt), sh = this.shove.update(dt);
    if (this.drag.l + this.drag.r > 0.05) { const L = this.legs[0], R = this.legs[1], on = this.moving ? (L.planted && !R.planted ? this.drag.l : 0) - (R.planted && !L.planted ? this.drag.r : 0) : (this.drag.l - this.drag.r) * 0.35; this.hobble = damp(this.hobble, on, 13, dt); const q = Math.abs(this.hobble); p.y -= 0.075 * q * c.hip; p.roll += this.hobble * 0.13; p.cRoll -= this.hobble * 0.05; p.sPitch -= 0.1 * q; }
    let H = c.hip - cr * c.crouchDrop - run * (c.runDrop ?? 0.04) + bob + this.hs.x + p.y + sh.y * 0.1; this.P.set(sway + p.x + sh.x * 0.1 + noise1(br * 0.4, 3) * 0.012 * idle, 0, p.z + sh.z * 0.1 + cr * 0.05 - lp * 0.12);
    pyr(lp * 0.35 + p.pitch - cr * 0.12 - 0.04 * run, tw + p.yaw, lr * 0.4 + p.roll + Math.cos(TAU * ph) * 0.035 * mv, this.Q);
    // Never sit higher than the standing legs can reach.
    let lim = 9; if (!b.air) for (const l of this.legs) { if (l.gone || !l.planted) continue; const dx = l.pos.x - b.x, dz = l.pos.z - b.z, x = dx * cy - dz * sy, z = dx * sy + dz * cy; _a.copy(l.hip).applyQuaternion(this.Q); const hx = x - this.P.x - _a.x, hz = z - this.P.z - _a.z, d2 = hx * hx + hz * hz, R = l.reach; lim = Math.min(lim, l.pos.y - this.y + l.h + Math.sqrt(Math.max(0.05, R * R - d2)) - _a.y); }
    this.drop = damp(this.drop, Math.max(0, H - lim), H - lim > this.drop ? 40 : 10, dt); H -= this.drop; this.P.y = Math.max(0.12, H);
    // Spine, chest and head share the aim; hits and breathing are added on top.
    const w = b.aimW ?? 0, ay = clamp(b.aimYaw ?? 0, -1.45, 1.45) * w, ap = clamp(b.aimPitch ?? 0, -0.9, 0.9) * w, hun = (c.hunch ?? 0.1) + cr * (c.crouchHunch ?? 0.5), servo = noise1(br * 1.7, 5) * 0.012 * idle;
    pyr(lp * 0.35 - hun * 0.45 + ap * 0.2 + p.sPitch + fl.x * 0.4, ay * 0.38 - tw * 0.9, lr * 0.3 + fl.z * 0.4, _q); this.SP.copy(this.oSpine).applyQuaternion(this.Q).add(this.P); this.SQ.copy(this.Q).multiply(_q); this.n.spine.quaternion.copy(_q);
    pyr(lp * 0.3 - hun * 0.55 + ap * 0.45 + p.cPitch + fl.x * 0.7 + servo + Math.sin(br * 2.1) * 0.008 * idle, ay * 0.5 - tw * 0.7 + p.cYaw + fl.y * 0.6, lr * 0.3 + p.cRoll + fl.z * 0.7, _q); this.CP.copy(this.oChest).applyQuaternion(this.SQ).add(this.SP); this.CQ.copy(this.SQ).multiply(_q); this.n.chest.quaternion.copy(_q);
    const L = b.look, lw = L ? L.w : 0; pyr((L ? L.pitch : 0) + p.hPitch + hf.x, (L ? L.yaw : 0) + p.hYaw + hf.y, p.hRoll + hf.z, _q); toLocal(this.CQ, _q, _q2); _q3.identity().slerp(_q2, lw); const ang = 2 * Math.acos(Math.min(1, Math.abs(_q3.w))), max = c.headMax ?? 1.25; if (ang > max) _q3.slerpQuaternions(_q4.identity(), _q3, max / ang); if (lw < 1) { pyr((p.hPitch + hf.x) * (1 - lw), (p.hYaw + hf.y) * (1 - lw), (p.hRoll + hf.z) * (1 - lw), _q4); _q3.multiply(_q4); }
    this.n.neck.quaternion.slerpQuaternions(_q4.identity(), _q3, 0.4); toLocal(this.n.neck.quaternion, _q3, this.n.head.quaternion); this.n.pelvis.position.copy(this.P); this.n.pelvis.quaternion.copy(this.Q); for (const s of 'lr') { const m = this.arms[s]; m.S.copy(m.off).applyQuaternion(this.CQ).add(this.CP); }
  }

  /** Put a hand somewhere. pos and quat in root space (pos is pulled in when out of reach), pole: where the elbow points. */
  arm(s, pos, quat, pole) {
    const m = this.arms[s]; if (m.gone) return; m.H.copy(pos); twoBone(m.S, m.H, pole, m.bU.len, m.bF.len, _k); m.bU.aim(_a.subVectors(_k, m.S), pole, _q); m.bF.aim(_b.subVectors(m.H, _k), pole, _q2);
    toLocal(this.CQ, _q, m.upper.quaternion); toLocal(_q, _q2, m.fore.quaternion); toLocal(_q2, quat, m.hand.quaternion); m.Q.copy(quat); if (m.pad) m.pad.quaternion.slerpQuaternions(_q3.identity(), m.upper.quaternion, 0.42);
  }
  /** Solve the legs and place the root. Call after torso() and arm(). */
  finish(b) {
    const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), r = this.rig.root; r.position.set(b.x, this.y, b.z); r.quaternion.set(0, Math.sin(b.yaw / 2), 0, Math.cos(b.yaw / 2)); const c = this.c;
    for (const l of this.legs) {
      if (l.gone) continue; _a.copy(l.hip).applyQuaternion(this.Q).add(this.P); let yaw, toeP = 0, a = (l.a0 ?? 0) + this.crouch * 0.3;
      if (b.air) { // dangling: feet hang below the hips, or are pulled up in a tuck
        const tk = b.tuck ?? 0; _t.set(l.home.x * 1.15, _a.y - lerp(l.reach * 0.9, l.reach * 0.55, tk) - l.h * 0 + (l.side > 0 ? 0.05 : 0), l.home.z + lerp(0.1, -0.14, tk) + (l.side > 0 ? 0.1 : -0.08)); yaw = 0; toeP = -0.5 * (1 - tk); a += 0.25; l.pos.set(b.x + _t.x * cy + _t.z * sy, this.y + _t.y - l.h, b.z - _t.x * sy + _t.z * cy); l.yaw = b.yaw; l.from.copy(l.pos); l.to.copy(l.pos); }
      else {
        if (!l.planted) { const t = clamp01(l.t), e = t * t * (3 - 2 * t), ez = lerp(e, 1 - (1 - t) ** 2, 0.25); l.pos.lerpVectors(l.from, l.to, ez); const up = Math.sin(Math.PI * Math.pow(t, 0.82)); l.pos.y = lerp(l.from.y, l.to.y, smoothstep(0.05, 0.6, t)) + up * (c.lift * (0.45 + 0.75 * this.run) + Math.max(0, l.to.y - l.from.y) * 0.25); l.yaw = l.fromYaw + wrapPi(l.toYaw - l.fromYaw) * e; toeP = (-0.75 * Math.sin(Math.PI * Math.min(1, t * 1.35)) + 0.22 * smoothstep(0.6, 0.95, t)) * (0.4 + 0.6 * this.run); a += 0.55 * Math.sin(Math.PI * t) * (0.35 + 0.65 * this.run); }
        const dx = l.pos.x - b.x, dz = l.pos.z - b.z; _t.set(dx * cy - dz * sy, l.pos.y - this.y + l.h, dx * sy + dz * cy); yaw = wrapPi(l.yaw - b.yaw); }
      _pole.set(-Math.sin(yaw * 0.6 - l.side * 0.05), 0.12, -Math.cos(yaw * 0.6)).normalize(); const fx = -Math.sin(yaw), fz = -Math.cos(yaw), L = (l.l1 + l.l2) * 0.985;
      if (l.digi) { // the hock rises when the leg trails behind, as on a bird
        l.alpha = a; for (let i = 0; i < 7; i++) { _b.set(_t.x - fx * Math.sin(a) * l.l3, _t.y + Math.cos(a) * l.l3, _t.z - fz * Math.sin(a) * l.l3); if (_b.distanceTo(_a) <= L || a < -0.5) break; a -= 0.16; } l.alpha = a; }
      else { const over = _p.subVectors(_t, _a).length() - L; let heel = l.planted ? 0 : -toeP; if (over > 0) heel = Math.max(heel, Math.min(0.9, over / 0.2)); const hx = 0.24; _b.set(_t.x + fx * hx * (1 - Math.cos(heel)), _t.y + Math.sin(heel) * hx, _t.z + fz * hx * (1 - Math.cos(heel))); toeP = -heel; }
      twoBone(_a, _b, _pole, l.l1, l.l2, _k); l.bT.aim(_p.subVectors(_k, _a), _pole, _q); l.bS.aim(_p.subVectors(_b, _k), _pole, _q2); toLocal(this.Q, _q, l.thigh.quaternion); toLocal(_q, _q2, l.shin.quaternion); pyr(toeP, yaw, 0, _toe);
      if (l.digi) { l.bF.aim(_p.subVectors(_t, _b), _pole.set(fx, 0, fz), _q3); toLocal(_q2, _q3, l.foot.quaternion); toLocal(_q3, _toe, l.toe.quaternion); } else toLocal(_q2, _toe, l.foot.quaternion);
    }
  }
  /** What it stands on has moved by this much: the feet and the smoothed height go along. on: only feet that rest on this shape, whose top is now at y. */
  carry(dx, dy, dz, on = null, y = 0) { for (const l of this.legs) if (!on || (on.over(l.pos.x, l.pos.z) && Math.abs(l.pos.y + dy - y) < 0.7)) { l.pos.x += dx; l.pos.y += dy; l.pos.z += dz; l.from.x += dx; l.from.y += dy; l.from.z += dz; l.to.x += dx; l.to.y += dy; l.to.z += dz; } this.y += dy; }
  /** After a fall or leap: both feet come down here and now. */
  land(b, strength = 1) { const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw); for (const l of this.legs) { const hx = l.home.x * 1.25, hz = l.home.z + l.side * 0.08; l.to.set(b.x + hx * cy + hz * sy, b.y, b.z - hx * sy + hz * cy); const f = b.nav?.floor(l.to.x, l.to.z, b.y, 0.5, 0.6); if (f === f && f !== undefined) l.to.y = f; l.toYaw = b.yaw - l.side * 0.12; l.planted = true; l.pos.copy(l.to); l.yaw = l.toYaw; l.t = 0; } this.y = b.y; this.hs.kick(-this.c.kick * 3.4 * strength); this.leanP.kick(-1.6 * strength); this.onStep?.(this.legs[0], 0.5 + 0.5 * strength); }
}
