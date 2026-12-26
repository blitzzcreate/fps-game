// Foreman's body. Owns every joint and turns a few inputs (where the base drives, where the waist faces, where each arm
// should be) into joint transforms. The skeleton is rig.json; the art is models/boss/foreman.glb or a rough stand-in.
import { Euler, Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, dampAngle, noise1, wrapPi } from '../core/math.js';
import { GrabArm, WheelArm } from './arms.js';
import { Links } from './links.js';
import { Tracks } from './tracks.js';
import { buildStandIn } from './standin.js';

export { RIG };
const _v = new Vector3(), _w = new Vector3(), _e = new Euler(0, 0, 0, 'YXZ'), _q = new Quaternion(), _q2 = new Quaternion(), UP = new Vector3(0, 1, 0);
const LEGS = ['fl', 'fr', 'bl', 'br'], DOOR = 2.75; // the doors fold back flat against the boiler
export const jointAt = (name) => RIG.joints[name].at;

/** Critically damped approach of one axis with a speed limit (same formula as the convoy uses). */
export function smoothTo(s, axis, target, smooth, maxSpeed, dt) {
  const w = 2 / smooth, x = w * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), lim = maxSpeed * smooth, p = s.pos[axis], ch = clamp(p - target, -lim, lim), tg = p - ch, tmp = (s.vel[axis] + w * ch) * dt;
  s.vel[axis] = (s.vel[axis] - w * tmp) * ex; s.pos[axis] = tg + (ch + tmp) * ex;
}

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.root = new Group(); this.root.name = 'foreman'; this.root.visible = false; ctx.scene.add(this.root); this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.detached = new Set(); this.model = false;
    this.pos = new Vector3(-52, 0, -86); this.vel = new Vector3(); this.goal = { x: -52, z: -86, smooth: 2.6, maxSpeed: 5 }; this.yaw = 0;
    /** How far the suspension squats, metres. */ this.crouch = new Spring(14, 6.4); this.heave = new Spring(34, 4.6); this.pitch = new Spring(26, 4.2); this.roll = new Spring(26, 4.2);
    /** Waist yaw relative to the base; -PI/2 faces the convoy when it drives on the left. */ this.waist = { x: 0, v: 0, target: 0, speed: 0.9, smooth: 0.9 };
    /** Lean forwards and sideways, radians. */ this.lean = new Spring(16, 6.2); this.tilt = new Spring(16, 6.2); this.recoil = new Spring(60, 7); this.twist = new Spring(60, 7);
    this.head = { yaw: 0, pitch: 0, target: null, speed: 3 }; this.wheelSpin = { x: 0, v: 0, target: 0.8 }; this.doors = new Spring(26, 7.5); this.hatch = { l: new Spring(90, 13), r: new Spring(90, 13) }; this.t = 0; this.steer = 0; this.terrain = 1;
  }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); const skin = this.ctx.headless ? null : toSkinned(this.root); this.skinned = skin?.skinned ?? [];
    this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); });
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'foreman') { this.nodes.set(name, this.root); continue; } if (!this.nodes.has(name)) { const o = new Object3D(); o.name = name; const P = this.nodes.get(j.parent), a = jointAt(j.parent); o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); P.add(o); this.nodes.set(name, o); } }
    for (const name of Object.keys(RIG.joints)) { const o = this.nodes.get(name); this.rest.set(name, { parent: o.parent, pos: o.position.clone() }); }
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.legs = LEGS.map((k, i) => { const h = jointAt(`leg_${k}`), p = jointAt(`pod_${k}`), d = new Vector3(p[0] - h[0], p[1] - h[1], p[2] - h[2]), L = d.length(), flat = new Vector3(d.x, 0, d.z).normalize(); return { k, i, leg: this.nodes.get(`leg_${k}`), pod: this.nodes.get(`pod_${k}`), hip: new Vector3(h[0] - 0, h[1] - jointAt('chassis')[1], h[2]), L, rest: Math.asin(d.y / L), axis: new Vector3().crossVectors(flat, UP), podY: p[1], h: 0, pitch: 0, on: true }; });
    this.armR = new WheelArm(this); this.armL = new GrabArm(this); this.links = new Links(this); this.tracks = new Tracks(this); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator or joint. */
  at(name, out = new Vector3()) { const o = this.loc[name] ?? this.nodes.get(name); return out.setFromMatrixPosition(o.matrixWorld); }
  show(on) { this.root.visible = on; this.tracks.show(on); this.links.show(on); }

  /** Steer the base in the convoy frame. */
  drive(x, z, { maxSpeed = 5, smooth = 2.4 } = {}) { this.goal.x = x; this.goal.z = z; this.goal.maxSpeed = maxSpeed; this.goal.smooth = smooth; }
  place(x, z, waist = this.waist.target) { this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.goal.x = x; this.goal.z = z; this.waist.x = this.waist.target = waist; this.waist.v = 0; }
  /** Point the torso at a world position (plus an offset in radians). */
  face(p, off = 0) { this.waist.target = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)) - this.yaw + off; }
  /** Shake the body: impulses in rad/s and m/s. */
  jolt({ lean = 0, tilt = 0, twist = 0, heave = 0, pitch = 0, roll = 0 } = {}) { this.recoil.kick(lean); this.tilt.kick(tilt); this.twist.kick(twist); this.heave.kick(heave); this.pitch.kick(pitch); this.roll.kick(roll); }

  /** Take a joint (and everything below it) out of the skeleton, keeping its place in the world. */
  detach(name, into) { const o = this.nodes.get(name); if (this.detached.has(name)) return o; o.updateWorldMatrix(true, true); this.links.sever(o); into.attach(o); this.detached.add(name); return o; }
  isDetached(name) { return this.detached.has(name); }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'foreman') continue; const o = this.nodes.get(name); if (o.parent !== r.parent) r.parent.add(o); o.position.copy(r.pos); o.quaternion.identity(); o.scale.set(1, 1, 1); o.visible = true; } this.detached.clear();
    for (const s of [this.crouch, this.heave, this.pitch, this.roll, this.lean, this.tilt, this.recoil, this.twist, this.doors, this.hatch.l, this.hatch.r]) s.reset(); for (const l of this.legs) l.on = true;
    this.get('cannon').rotation.set(0.3, 0.42, 0, 'YXZ'); this.place(-140, -40, 0); this.yaw = 0; this.steer = 0; this.head.yaw = this.head.pitch = 0; this.head.target = null; this.wheelSpin.x = this.wheelSpin.v = 0; this.wheelSpin.target = 0.8; this.terrain = 1; this.armR.reset(); this.armL.reset(); this.links.reset(); this.update(1e-4); this.show(false);
  }

  update(dt) {
    const { ctx, pos, vel, goal, root } = this; if (dt <= 0) { this.finish(0); return; } this.t += dt; const t = this.t, speed = ctx.convoy.speed;
    smoothTo(this, 'x', goal.x, goal.smooth, goal.maxSpeed, dt); smoothTo(this, 'z', goal.z, goal.smooth, goal.maxSpeed, dt);
    const st = clamp(-vel.x / Math.max(8, speed - vel.z), -0.3, 0.3); this.steer = damp(this.steer, st, 2.5, dt); this.yaw = damp(this.yaw, st * 0.35, 1.2, dt);
    root.position.copy(pos); root.quaternion.setFromAxisAngle(UP, this.yaw);

    // Crawlers ride the salt; the chassis hangs between them.
    this.crouch.update(dt); this.heave.update(dt); this.pitch.update(dt); this.roll.update(dt); const s = ctx.convoy.distance - pos.z; let sum = 0, px = 0, rz = 0;
    for (const l of this.legs) { const z = jointAt(`pod_${l.k}`)[2], x = jointAt(`pod_${l.k}`)[0]; if (l.on) l.h = (noise1((s - z) * 0.045, 11 + (x > 0 ? 3 : 0)) * 0.16 + noise1((s - z) * 0.16, 31 + l.i) * 0.04) * this.terrain; l.pitch = noise1((s - z) * 0.05, 51 + l.i) * 0.028 * this.terrain; sum += l.h; px += l.h * Math.sign(z); rz += l.h * Math.sign(x); }
    const ch = this.get('chassis'); ch.position.y = jointAt('chassis')[1] - this.crouch.x + sum * 0.2 + this.heave.x; _e.set(-px * 0.02 + this.pitch.x - clamp(vel.z, -12, 12) * 0.0022, 0, rz * 0.02 + this.roll.x, 'YXZ'); ch.quaternion.setFromEuler(_e);
    for (const l of this.legs) {
      if (this.isDetached(`pod_${l.k}`) || this.isDetached(`leg_${l.k}`)) continue; const hipY = _v.copy(l.hip).applyQuaternion(ch.quaternion).y + ch.position.y, a = Math.asin(clamp((l.podY + l.h - hipY) / l.L, -0.98, 0.98));
      l.leg.quaternion.setFromAxisAngle(l.axis, a - l.rest); _q.copy(ch.quaternion).multiply(l.leg.quaternion).invert(); _e.set(l.pitch, this.steer * (l.k[0] === 'f' ? 1.1 : 0.5), 0); l.pod.quaternion.copy(_q).multiply(_q2.setFromEuler(_e));
    }

    // Waist, torso, head.
    const W = this.waist; { const w = 2 / W.smooth, x = w * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), lim = W.speed * W.smooth, c0 = wrapPi(W.x - W.target), c = clamp(c0, -lim, lim), tg = W.x - c, tmp = (W.v + w * c) * dt; W.v = (W.v - w * tmp) * ex; W.x = tg + (c + tmp) * ex; }
    this.recoil.update(dt); this.twist.update(dt); this.lean.update(dt); this.tilt.update(dt); this.get('waist').quaternion.setFromAxisAngle(UP, W.x + this.twist.x);
    const T = this.get('torso'); _e.set(-(this.lean.x + this.recoil.x) + noise1(t * 0.55, 3) * 0.008, 0, this.tilt.x + noise1(t * 0.43, 4) * 0.007); T.quaternion.setFromEuler(_e); T.updateWorldMatrix(true, false);
    const H = this.head; let hy = noise1(t * 0.35, 7) * 0.25, hp = noise1(t * 0.3, 8) * 0.06; if (H.target) { const o = typeof H.target === 'function' ? H.target(_w) ?? _w : H.target; _v.copy(o).applyMatrix4(_m.copy(T.matrixWorld).invert()); const a = jointAt('head'), b = jointAt('torso'); _v.x -= a[0] - b[0]; _v.y -= a[1] - b[1]; _v.z -= a[2] - b[2]; hy = clamp(Math.atan2(-_v.x, -_v.z), -1.25, 1.25); hp = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.75, 0.4); }
    H.yaw = dampAngle(H.yaw, hy, H.speed, dt); H.pitch = damp(H.pitch, hp, H.speed, dt); _e.set(H.pitch * 0.35, H.yaw * 0.35, 0); this.get('neck').quaternion.setFromEuler(_e); _e.set(H.pitch * 0.65 + noise1(t * 7, 9) * 0.004, H.yaw * 0.65, noise1(t * 0.5, 10) * 0.03); this.get('head').quaternion.setFromEuler(_e);
    this.get('ballast').rotation.x = clamp(-vel.z * 0.004 - this.recoil.x * 0.6, -0.12, 0.12) + noise1(t * 0.7, 12) * 0.01;

    // Doors and hatches: 0 closed, 1 open.
    const d = clamp(this.doors.update(dt), -0.03, 1.08); if (!this.isDetached('door_l')) this.get('door_l').quaternion.setFromAxisAngle(UP, d * DOOR); if (!this.isDetached('door_r')) this.get('door_r').quaternion.setFromAxisAngle(UP, -d * DOOR);
    for (const k of ['l', 'r']) { const h = clamp(this.hatch[k].update(dt), 0, 1.05), o = this.nodes.get(`hatch_${k}`); if (o) o.rotation.x = h * 1.9; }

    const S = this.wheelSpin; S.v = damp(S.v, S.target, 1.6, dt); S.x += S.v * dt; if (!this.isDetached('wheel')) this.get('wheel').quaternion.setFromAxisAngle(_x, -S.x);
    this.armR.update(dt); this.armL.update(dt); this.finish(dt);
  }
  /** Everything that follows the joints: hydraulics, cables, track shoes. */
  finish(dt) { this.root.updateMatrixWorld(true); this.links.update(dt); this.tracks.update(dt); }
}
const _m = new Matrix4(), _x = new Vector3(1, 0, 0);
