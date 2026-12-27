// Dispatch's body: the tower with its telescoping mast and cabin, the yard crane on its runway, the feeders on the masts, the vents of the relays.
// Owns every joint and turns a few inputs (how far the cabin is down, where the crane is, what the head looks at) into joint transforms.
// The skeleton is rig.json; the art is boss/dispatch.glb or a box stand-in. The root is a child of the section `tower`: floor at y 0.6, it looks towards +Z.
import { Group, Matrix4, Object3D, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, approach, clamp, damp, dampAngle, ease, noise1 } from '../core/math.js';
import { CableSet } from '../boss/cables.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const FEEDERS = ['l2', 'r2', 'l4', 'r4'], RELAYS = [1, 2, 3], SHUTTERS = [1, 2, 3, 4, 5];
/** Underside of the cabin at rest, and how far it comes down: fighting (phase 3) and dead. */ export const REST = 13, DOWN = 8.2, FALLEN = 9.55;
/** How far the crane runs along the arena and the trolley across it. */ export const CRANE = { z0: -19.5, z1: 32.5, x: 14.4 };
/** The grab: y of its joint at rest, and its hoist, metres from there (up into the bridge, down to the floor). */ export const GRAB = 9.6, HOIST_UP = -3.4;
const STAGE = 2.8, G = 12, _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _m = new Matrix4();
export const jointAt = (n) => RIG.joints[n].at;

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.P = ctx.convoy.get('tower'); this.root = new Group(); this.root.name = 'dispatch'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.detached = new Set(); this.t = 0;
    /** The crane along the arena, the trolley across it, the grab below it (d: metres lowered). */ this.crane = { x: 0, v: 0, a: 0, goal: 0, max: 5, acc: 6 }; this.trolley = { x: 0, v: 0, a: 0, goal: 0, max: 5, acc: 9 }; this.grab = { d: 0, goal: 0, rate: 5 };
    /** 0 closed on a load, 1 open. */ this.claws = new Spring(90, 12); this.swing = { z: 0, wz: 0, x: 0, wx: 0 }; /** 0 stands, 1 hangs off its rail. */ this.craneSag = new Spring(14, 3);
    /** How far the cabin is down, m, and its lean. */ this.cabin = { d: 0, v: 0, goal: 0, max: 2.6, acc: 3 }; this.lean = new Spring(30, 4); this.nod = new Spring(40, 5); this.heave = new Spring(90, 9);
    this.head = { yaw: 0, pitch: 0.35, target: null, speed: 5 }; /** Brow arms: raised 0..1, and temper: -1 surprised, 1 angry. */ this.brow = new Spring(70, 9); this.mood = 0; this.moodT = 0; /** Roof signals: 0 at danger (level), 1 clear (raised). */ this.sema = { l: new Spring(45, 5), r: new Spring(45, 5) };
    /** Shutters: 0 shut, 1 hanging loose. */ this.slack = Object.fromEntries(SHUTTERS.map((i) => [i, new Spring(26, 2.4)])); this.clam = Object.fromEntries(FEEDERS.map((k) => [k, new Spring(80, 11)])); this.flap = Object.fromEntries(RELAYS.map((i) => [i, new Spring(110, 12)])); this.fallen = {};
  }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); this.root.traverse((o) => { if (/^(CONTAINER|RELAY_WRECK)$/.test(o.name)) (this.spare ??= {})[o.name] = o; }); for (const k in this.spare) this.spare[k].removeFromParent(); this.skinned = this.ctx.headless ? [] : toSkinned(this.root).skinned;
    this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('dispatch', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) { const o = this.nodes.get(name); this.rest.set(name, { parent: o.parent, pos: o.position.clone() }); }
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.anchors = RIG.cables.map((c) => { const mk = ([joint, at]) => { const o = new Object3D(), p = jointAt(joint); o.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); this.get(joint).add(o); return o; }; return { ...c, a: mk(c.a), b: mk(c.b) }; });
    this.cables = this.ctx.headless ? null : new CableSet(this.ctx.scene, { max: this.anchors.length, segs: 12, sides: 5, material: 'M_steel_dark', name: 'dispatch_cables' }); this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator or joint. */
  at(name, out = new Vector3()) { return out.setFromMatrixPosition((this.loc[name] ?? this.nodes.get(name)).matrixWorld); }
  /** The same in the frame of the section. */
  here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; this.cables?.show(on); }

  /** Send the crane to z (along the arena) and x (across). */
  drive({ z, x, max = 5, acc = 6 } = {}) { const { crane: c, trolley: t } = this; if (z !== undefined) c.goal = clamp(z, CRANE.z0, CRANE.z1); if (x !== undefined) t.goal = clamp(x, -CRANE.x, CRANE.x); c.max = max; c.acc = acc; t.max = max * 0.8; t.acc = acc * 1.2; }
  place(z, x = 0) { const { crane: c, trolley: t } = this; c.x = c.goal = clamp(z, CRANE.z0, CRANE.z1); t.x = t.goal = clamp(x, -CRANE.x, CRANE.x); c.v = t.v = c.a = t.a = 0; }
  lower(d) { this.cabin.d = this.cabin.goal = d; this.cabin.v = 0; }

  /** Take a joint and everything on it out of the skeleton, keeping its place in the world. */
  detach(name, into) { const o = this.get(name); if (this.detached.has(name)) return o; o.updateWorldMatrix(true, true); into.attach(o); this.detached.add(name); return o; }
  isDetached(name) { return this.detached.has(name); }
  /** The contact wire at a feeder comes down: its end drops to the floor. */
  dropWire(k, now = false) { if (this.fallen[k]) return; this.fallen[k] = { t: now ? 9 : 0 }; const side = k[0], i = +k[1], e = this.live.get(`wire_${side}${i - 1}`), d = this.live.get(`drop_${side}${i}`); if (d) d.on = false; if (!e) return; const from = e.b, F = this.fallen[k], s = side === 'l' ? 1 : -1; e.b = (o) => { o.setFromMatrixPosition(from.matrixWorld); const u = ease.inQuad(Math.min(1, F.t / 0.75)); o.y += (0.66 - o.y) * u; o.x += s * 1.2 * u; o.z += 2.6 * u; return o; }; e.sag = () => 0.35 + 1.6 * Math.min(1, F.t / 0.75); }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'dispatch') continue; const o = this.get(name); if (o.parent !== r.parent) r.parent.add(o); o.position.copy(r.pos); o.quaternion.identity(); o.scale.set(1, 1, 1); } this.detached.clear(); this.fallen = {};
    this.live = new Map(); this.cables?.clear(); if (this.cables) for (const c of this.anchors) this.live.set(c.id, this.cables.add({ a: c.a, b: c.b, sag: c.sag, r: c.r }));
    for (const s of [this.claws, this.craneSag, this.lean, this.nod, this.heave, this.brow, this.sema.l, this.sema.r, ...Object.values(this.slack), ...Object.values(this.clam), ...Object.values(this.flap)]) s.reset();
    Object.assign(this.swing, { z: 0, wz: 0, x: 0, wx: 0 }); Object.assign(this.head, { yaw: 0, pitch: 0.35, target: null, speed: 5 }); Object.assign(this.cabin, { max: 2.6, acc: 3 }); Object.assign(this.grab, { d: 0, goal: 0, rate: 5 }); this.mood = this.moodT = 0; this.lower(0); this.place(24, 9); this.update(1e-4);
  }

  update(dt) { if (dt > 0) this._move(dt); this.finish(); }
  _run(m, dt) { const d = m.goal - m.x, dec = m.acc * 1.25, want = Math.sign(d) * Math.min(m.max, Math.sqrt(2 * dec * Math.max(0, Math.abs(d) - 0.01))), v0 = m.v, slow = Math.abs(want) < Math.abs(m.v) || want * m.v < 0; m.v = approach(m.v, want, (slow ? dec * 1.4 : m.acc) * dt); m.x += m.v * dt; if (Math.abs(d) < 0.03 && Math.abs(m.v) < 0.3) m.v = 0; m.a = damp(m.a, (m.v - v0) / dt, 12, dt); }
  _move(dt) {
    this.t += dt; const { t, crane, trolley, cabin, grab, swing: s } = this, n = (f, k) => noise1(t * f, k), put = (name, i, val) => { if (!this.isDetached(name)) this.get(name).position.setComponent(i, val); };
    this._run(crane, dt); this._run(trolley, dt); { const d0 = cabin.d, m = { goal: cabin.goal, x: cabin.d, v: cabin.v, a: 0, max: cabin.max, acc: cabin.acc }; this._run(m, dt); cabin.d = m.x; cabin.v = m.v; for (let i = 1; i <= 4; i++) this.get(`pin_${i}`).rotation.z += ((cabin.d - d0) / 0.3) * (i % 2 ? 1 : -1); }
    grab.d = approach(grab.d, grab.goal, grab.rate * dt); for (const q of [this.claws, this.craneSag, this.lean, this.nod, this.heave, this.brow, this.sema.l, this.sema.r]) q.update(dt); for (const o of [this.slack, this.clam, this.flap]) for (const k in o) o[k].update(dt); for (const k in this.fallen) this.fallen[k].t += dt;
    // The load lags behind the crane; the winch damps it well, so that it is where the marks on the floor say.
    const L = 3.5 + Math.max(0, grab.d), sag = this.craneSag.x; s.wz += (-(G / L) * Math.sin(s.z) - (crane.a / L) * Math.cos(s.z) - 1.9 * s.wz + n(0.7, 4) * 0.03) * dt; s.z = clamp(s.z + s.wz * dt, -0.22, 0.22); s.wx += (-(G / L) * Math.sin(s.x) + (trolley.a / L) * Math.cos(s.x) - 1.9 * s.wx + n(0.6, 9) * 0.03) * dt; s.x = clamp(s.x + s.wx * dt, -0.22, 0.22);
    const B = this.get('bridge'); B.position.z = crane.x; B.position.y = 11.1 - sag * 0.35; B.rotation.set(0, sag * 0.035, -sag * 0.03 + n(9, 3) * 0.0004 * Math.min(6, Math.abs(crane.v))); for (const w of ['fl', 'bl', 'fr', 'br']) this.get(`wheel_${w}`).rotation.x += (crane.v * dt) / 0.28;
    put('trolley', 0, trolley.x); this.get('sling').rotation.set(-s.z, 0, s.x + sag * 0.03); if (!this.isDetached('grab')) { const g = this.get('grab'); g.position.y = GRAB - 13.3 - grab.d; g.rotation.set(sag * 0.12, 0, sag * 0.3); } for (let i = 1; i <= 4; i++) this.get(`claw_${i}`).rotation.z = (i % 2 ? -1 : 1) * this.claws.x * 0.62;

    // The cabin on its mast. Working machinery: it hums, and settles when something hits it.
    const U = REST - cabin.d, C = this.get('cabin'), run = Math.min(1, Math.abs(cabin.v) / 2); C.position.y = U + this.heave.x + n(13, 2) * 0.008 * run; C.rotation.set(this.nod.x + n(0.5, 5) * 0.0012, n(0.4, 7) * 0.001, this.lean.x + n(0.45, 6) * 0.0012); for (let i = 1; i <= 4; i++) this.get(`col_${i}`).position.y = 0.6 + ((U - 0.6 - STAGE) * i) / 4;
    for (const i of SHUTTERS) { if (this.isDetached(`shut_${i}`)) continue; const o = this.get(`shut_${i}`), k = this.slack[i].x; if (i === 2) o.rotation.z = k * 0.5; else if (i < 4) o.rotation.set(-k * 0.12, 0, k * (i === 1 ? 0.24 : -0.24)); else o.rotation.set(0, 0, k * (i === 4 ? -0.1 : 0.1)); }
    for (const k of FEEDERS) { const a = this.clam[k].x * 1.75, q = k[0] === 'l' ? 1 : -1; this.get(`clam_${k}_a`).rotation.y = q * a; this.get(`clam_${k}_b`).rotation.y = -q * a; } for (const i of RELAYS) this.get(`flap_${i}`).rotation.z = this.flap[i].x * 1.95 * (i === 2 ? 1 : -1);

    // The head looks at things; the arms over it are its brows.
    this.root.updateWorldMatrix(true, true); const H = this.head; let hy = H.yaw + n(0.4, 7) * 0.3 * dt, hp = 0.3; if (H.target) { _v.copy(typeof H.target === 'function' ? H.target(_w) ?? _w : H.target).applyMatrix4(_m.copy(C.matrixWorld).invert()).sub(_u.set(0, 2.6, 6.5)); hy = clamp(Math.atan2(_v.x, _v.z), -1.4, 1.4); if (_v.z < 0 && Math.abs(_v.x) < 3) hy = clamp(H.yaw, -0.6, 0.6); hp = clamp(Math.atan2(-_v.y, Math.hypot(_v.x, _v.z)), -0.3, 1.05); }
    H.yaw = dampAngle(H.yaw, hy, H.speed, dt); H.pitch = damp(H.pitch, hp, H.speed, dt); this.mood = damp(this.mood, this.moodT, 7, dt); this.get('yoke').rotation.y = H.yaw; this.get('head').rotation.set(H.pitch + n(7, 9) * 0.002, 0, n(0.35, 10) * 0.05 + this.lean.x * 1.5);
    const up = this.brow.x, m = this.mood; if (!this.isDetached('arm_l')) this.get('arm_l').rotation.z = up * 1.18 - m * 0.2 * (1 - up) + n(0.6, 11) * 0.02; if (!this.isDetached('arm_r')) this.get('arm_r').rotation.z = -(up * 1.18 - m * 0.2 * (1 - up)) + n(0.6, 12) * 0.02; this.get('sema_l').rotation.z = -this.sema.l.x * 0.85; this.get('sema_r').rotation.z = this.sema.r.x * 0.85;
  }
  /** Matrices, and everything that follows the joints. */
  finish() { this.root.updateWorldMatrix(true, true); this.cables?.update(this.t); }
}
