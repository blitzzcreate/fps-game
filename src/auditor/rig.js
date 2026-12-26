// The Auditor's body: a straddle crane on the car's two crane rails. Owns every joint and turns a few inputs (where to drive, where the
// trolleys are, how far things are lowered) into joint transforms. The skeleton is rig.json; the art is boss/auditor.glb or a box stand-in.
// The root is a child of the cast house, so everything here is in car coordinates and rides along with its roll and sway.
import { Euler, Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, approach, clamp, damp, dampAngle, noise1 } from '../core/math.js';
import { CableSet } from '../boss/cables.js';
import { pointAt } from '../boss/links.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const TRUCKS = ['fl', 'fr', 'bl', 'br'];
/** Farthest the crane can stand from the middle of the car. */ export const REACH = 27;
const T = RIG.travel, G = 12, _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _e = new Euler(0, 0, 0, 'YXZ'), _q = new Quaternion(), _m = new Matrix4();
export const jointAt = (n) => RIG.joints[n].at;

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.P = ctx.convoy.get('casthouse'); this.root = new Group(); this.root.name = 'auditor'; this.root.visible = false; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.detached = new Set(); this.t = 0;
    /** Travel along the car: position, speed, and where it is going. */ this.z = -22; this.v = 0; this.a = 0; this.goal = { z: -22, max: 4, acc: 5 };
    /** Trolley with crucible and core, and the hoist with hook and magnet: x across the car. */ this.trolley = { x: 0, v: 0, goal: 0, max: 3 }; this.hoist = { x: 0, v: 0, goal: 0, max: 5 };
    /** Lowered by 0..1. */ this.hook = { k: 0, goal: 0, rate: 1.6 }; this.cradle = { k: 0, goal: 0, rate: 0.6 }; this.coreDrop = { k: 0, goal: 0, rate: 0.7 }; this.burner = { k: 0, goal: 0, rate: 1.4 };
    /** Radians the crucible is tipped, positive towards +z. */ this.tilt = 0; /** Core shutters 0..1. */ this.shut = new Spring(60, 11);
    this.swing = { a: 0, w: 0 }; this.sway = { a: 0, w: 0 }; this.pitch = new Spring(40, 5); this.roll = new Spring(36, 5); this.heave = new Spring(60, 7); /** The death sag: 0 stands, 1 wrecked. */ this.sag = new Spring(16, 4.4);
    this.head = { yaw: Math.PI, pitch: -0.3, target: null, speed: 4 }; this.guns = { l: this._gun(), r: this._gun() }; this.lame = { fl: 0, fr: 0, bl: 0, br: 0 }; /** Wheel slip, m/s. */ this.slip = 0;
  }
  _gun() { return { yaw: Math.PI, pitch: -0.5, target: null, kick: 0 }; }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); this.root.traverse((o) => { if (/^(BUNDLE|SCREEN)$/.test(o.name)) (this.spare ??= {})[o.name] = o; }); for (const k in this.spare) this.spare[k].removeFromParent(); this.skinned = this.ctx.headless ? [] : toSkinned(this.root).skinned;
    this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('auditor', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) { const o = this.nodes.get(name); this.rest.set(name, { parent: o.parent, pos: o.position.clone() }); }
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.rams = Object.keys(RIG.joints).filter((n) => n.startsWith('RAM_')).map((n) => { const m = 'ROD_' + n.slice(4), d = new Vector3().fromArray(jointAt(m)).sub(_v.fromArray(jointAt(n))).normalize(); return { id: n.slice(4), a: this.get(n), b: this.get(m), da: d, db: d.clone().negate(), cut: false }; });
    this.anchors = RIG.cables.map((c) => { const mk = ([joint, at]) => { const o = new Object3D(), p = jointAt(joint); o.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); this.get(joint).add(o); return o; }; return { ...c, a: mk(c.a), b: mk(c.b) }; });
    this.cables = this.ctx.headless ? null : new CableSet(this.ctx.scene, { max: this.anchors.length, segs: 10, sides: 5, material: 'M_steel_dark', name: 'auditor_cables' }); this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator or joint. */
  at(name, out = new Vector3()) { return out.setFromMatrixPosition((this.loc[name] ?? this.nodes.get(name)).matrixWorld); }
  /** The same in car coordinates. */
  here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; this.cables?.show(on); }

  drive(z, { max = 4, acc = 5 } = {}) { this.goal.z = clamp(z, -REACH, REACH); this.goal.max = max; this.goal.acc = acc; }
  place(z) { this.z = this.goal.z = z; this.v = 0; }
  /** Impulses: rad/s and m/s. */
  jolt({ pitch = 0, roll = 0, heave = 0 } = {}) { this.pitch.kick(pitch); this.roll.kick(roll); this.heave.kick(heave); }

  /** Take a joint and everything on it out of the skeleton, keeping its place in the world. */
  detach(name, into) { const o = this.get(name); if (this.detached.has(name)) return o; o.updateWorldMatrix(true, true); const inside = (q) => { for (; q; q = q.parent) if (q === o) return true; return false; }; for (const r of this.rams) if (inside(r.a) !== inside(r.b)) r.cut = true; for (const c of this.anchors) if (inside(c.a) !== inside(c.b)) this.cut(c.id); into.attach(o); this.detached.add(name); return o; }
  isDetached(name) { return this.detached.has(name); }
  cut(id) { const e = this.live.get(id); if (e) e.on = false; }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'auditor') continue; const o = this.get(name); if (o.parent !== r.parent) r.parent.add(o); o.position.copy(r.pos); o.quaternion.identity(); o.scale.set(1, 1, 1); } this.detached.clear(); for (const r of this.rams) r.cut = false;
    this.live = new Map(); this.cables?.clear(); if (this.cables) for (const c of this.anchors) this.live.set(c.id, this.cables.add({ a: c.a, b: c.b, sag: c.sag, r: c.r }));
    for (const s of [this.shut, this.pitch, this.roll, this.heave, this.sag]) s.reset(); for (const m of [this.trolley, this.hoist]) { m.x = m.v = m.goal = 0; } this.trolley.max = 3; this.hoist.max = 5; for (const k of [this.hook, this.cradle, this.coreDrop, this.burner]) k.k = k.goal = 0;
    this.tilt = this.a = this.slip = 0; Object.assign(this.swing, { a: 0, w: 0 }); Object.assign(this.sway, { a: 0, w: 0 }); Object.assign(this.head, { yaw: Math.PI, pitch: -0.3, target: null, speed: 4 }); this.guns = { l: this._gun(), r: this._gun() }; for (const k of TRUCKS) this.lame[k] = 0; this.place(-22); this.update(1e-4); this.show(false);
  }

  _aim(parent, target, off) { _v.copy(typeof target === 'function' ? target(_w) ?? _w : target).applyMatrix4(_m.copy(parent.matrixWorld).invert()).sub(off); return _v; }
  update(dt) {
    if (dt > 0) this._move(dt); this.finish();
  }
  _move(dt) {
    const { goal, t } = this; this.t += dt;
    { const d = goal.z - this.z, dec = goal.acc * 1.25, want = Math.sign(d) * Math.min(goal.max, Math.sqrt(2 * dec * Math.max(0, Math.abs(d) - 0.01))), v0 = this.v, slow = Math.abs(want) < Math.abs(this.v) || want * this.v < 0; this.v = approach(this.v, want, (slow ? dec * 1.4 : goal.acc) * dt); this.z = clamp(this.z + this.v * dt, -28, 28); if (Math.abs(d) < 0.03 && Math.abs(this.v) < 0.3) this.v = 0; this.a = damp(this.a, (this.v - v0) / dt, 12, dt); }
    for (const m of [this.trolley, this.hoist]) { const d = m.goal - m.x; m.v = approach(m.v, clamp(d * 5, -m.max, m.max), 14 * dt); m.x += m.v * dt; } for (const k of [this.hook, this.cradle, this.coreDrop, this.burner]) k.k = approach(k.k, k.goal, k.rate * dt);
    // Everything on ropes lags behind the crane; the winches damp it well, so that the hook is where the marked lane says.
    const hang = (s, L, x) => { s.w += (-(G / L) * Math.sin(s.a) - (this.a / L) * Math.cos(s.a) - 1.7 * s.w + noise1(t * 0.9, x) * 0.05) * dt; s.a = clamp(s.a + s.w * dt, -0.55, 0.55); }; hang(this.swing, 1.4 + this.hook.k * T.hook, 4); hang(this.sway, 1 + this.coreDrop.k * T.core, 9);
    for (const s of [this.pitch, this.roll, this.heave, this.sag, this.shut]) s.update(dt); const L = this.lame, sag = this.sag.x, n = (s, k) => noise1(t * s, k), run = Math.min(1, Math.abs(this.v) / 6);

    this.root.position.set(0, 7, this.z); const spin = ((this.v + this.slip) * dt) / 0.38;
    for (const k of TRUCKS) { if (this.isDetached('truck_' + k)) continue; const o = this.get('truck_' + k), s = k[1] === 'l' ? -1 : 1; o.position.y = jointAt('truck_' + k)[1] - L[k] * 0.1 + n(9, 20 + s) * 0.012 * run; o.rotation.set(n(7, s + 30) * 0.01 * run + L[k] * 0.05, L[k] * 0.03, L[k] * s * 0.07); if (L[k] < 0.5) for (const w of ['a', 'b']) this.get(`wheel_${k}_${w}`).rotation.x += spin; }
    const low = (a, b) => (L[a] + L[b]) * 0.5; const F = this.get('frame'); F.position.y = 1.7 - (L.fl + L.fr + L.bl + L.br) * 0.03 + this.heave.x - sag * 0.75 + n(11, 3) * 0.01 * run;
    _e.set(this.pitch.x - this.a * 0.0026 + (low('bl', 'br') - low('fl', 'fr')) * 0.022 + n(0.6, 5) * 0.002, 0, this.roll.x + (low('fl', 'bl') - low('fr', 'br')) * 0.012 - sag * 0.05 + n(0.5, 6) * 0.002); F.quaternion.setFromEuler(_e);
    this.get('leg_l').rotation.set(sag * 0.05, 0, sag * 0.04); this.get('leg_r').rotation.set(-sag * 0.09, 0, -sag * 0.1); const B = this.get('bridge'); B.position.y = 4.5 - sag * 0.6; B.rotation.set(sag * 0.06, sag * 0.05, -sag * 0.08);
    if (!this.isDetached('trolley')) this.get('trolley').position.x = this.trolley.x; if (!this.isDetached('hoist')) this.get('hoist').position.x = this.hoist.x; this.get('sling').rotation.x = -this.swing.a; if (!this.isDetached('hook')) this.get('hook').position.y = -1.2 - this.hook.k * T.hook;
    this.get('burner').position.y = -0.5 - this.burner.k * T.burner; this.get('cradle').position.y = -0.7 - this.cradle.k * T.cradle; if (!this.isDetached('crucible')) this.get('crucible').rotation.x = this.tilt;
    { const c = this.get('core'), d = this.coreDrop.k * T.core, k = Math.min(1, this.coreDrop.k * 1.5); if (!this.isDetached('core')) { c.position.set(0, 0.3 - d, Math.sin(this.sway.a) * d); c.rotation.set(-this.sway.a * k, 0, 0); } const o = clamp(this.shut.x, -0.04, 1.1) * 1.75; this.get('shut_0').rotation.x = o; this.get('shut_2').rotation.x = -o; this.get('shut_1').rotation.z = o; this.get('shut_3').rotation.z = -o; }

    // The lamps and the guns look at things.
    this.root.updateWorldMatrix(true, true); const H = this.head; let hy = H.yaw + n(0.4, 7) * 0.3 * dt, hp = -0.25 - sag * 0.5; if (H.target) { const p = this._aim(B, H.target, _u.set(0, 2.5, 0)); hy = Math.atan2(-p.x, -p.z); hp = clamp(Math.atan2(p.y, Math.hypot(p.x, p.z)), -1.15, 0.35); }
    H.yaw = dampAngle(H.yaw, hy, H.speed, dt); H.pitch = damp(H.pitch, hp, H.speed, dt); this.get('head').rotation.y = H.yaw; this.get('brow').rotation.set(H.pitch + n(8, 9) * 0.003, 0, n(0.5, 10) * 0.03 + sag * 0.12);
    for (const s of ['l', 'r']) { const g = this.guns[s], pod = this.get('pod_' + s); let y = Math.sin(t * 0.5 + (s === 'l' ? 0 : 2)) * 0.6 + H.yaw, p = -0.45 - sag * 0.8; if (g.target) { const a = this._aim(pod.parent, g.target, _u.set(s === 'l' ? -5.9 : 5.9, -0.85, 0)); y = Math.atan2(-a.x, -a.z); p = clamp(Math.atan2(a.y, Math.hypot(a.x, a.z)), -1.35, 0.3); } g.yaw = dampAngle(g.yaw, y, g.target ? 16 : 3, dt); g.pitch = damp(g.pitch, p, g.target ? 16 : 3, dt); g.kick = damp(g.kick, 0, 18, dt); pod.rotation.y = g.yaw; const n_ = this.get('gun_' + s); n_.rotation.x = g.pitch; n_.position.z = g.kick * 0.12; }
  }
  /** Matrices, and everything that follows the joints. */
  finish() {
    this.root.updateWorldMatrix(true, true); for (const r of this.rams) { if (r.cut) continue; _v.setFromMatrixPosition(r.a.matrixWorld); _w.setFromMatrixPosition(r.b.matrixWorld).sub(_v); if (_w.lengthSq() < 1e-4) continue; pointAt(r.a, r.da, _w); pointAt(r.b, r.db, _w.negate()); } this.cables?.update(this.t);
  }
}
