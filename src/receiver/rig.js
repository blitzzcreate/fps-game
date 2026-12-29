// The Receiver's body: a pontoon on four spud legs that never moves, and on it a slewing crane. The jib runs out like a drawer and carries a fly at its end that can lie level, so the head can be anywhere from its own deck to the far wall of any quay; from the head hangs a grab on four ropes.
// Scripts say where the grab should be, or where the fly should lie; this turns that into joints. The skeleton is rig.json; the art is receiver/receiver.glb or a box stand-in. The root is a child of the section `harbour`: deck and quays at y 5.6, it looks towards +Z.
import { Group, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, noise1, wrapPi } from '../core/math.js';
import { AXIS, FLOOR } from './arena.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const jointAt = (n) => RIG.joints[n].at;
export const COCKS = ['cock_1', 'cock_2', 'cock_3', 'cock_4'], PUMPS = ['pump_1', 'pump_2', 'pump_3'], /** Crates of its own that it carries about. */ LOTS = 6;
/** The jib: where it is hinged (metres in front of the axis, height), its length drawn in and run out; the fly: its length, how far its axis lies under the end of the jib. */ export const JIB = { out: 1.6, y: 13.4, min: 17, max: 32, fly: 14, drop: 1.3 };
/** How far a cock can be hauled up its rack; how far the suction pipe goes down; underside of the shut grab to its crosshead; to the middle of a crate it holds. */ export const RACK = 1.9, PIPE = 4.5, HEAD = 1.6, HOLD = 0.45;
/** Other names for it. */ const LANTERN = new Set(['lamp', 'LANTERN', 'receiver_lamp', 'receiver_eye']);
const _v = new Vector3(), _d = new Vector3(), _e = new Vector3(), _a = new Vector3(), Y = new Vector3(0, 1, 0), LUFF = 15.5, APEX = [8, -1.6], CORNER = [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]];

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.P = ctx.convoy.get('harbour'); this.root = new Group(); this.root.name = 'receiver'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0;
    /** Head of the crane: `a` its bearing round the axis (radians, 0: towards +z), r metres from the axis, y, and phi, how the fly is tilted. goal: where a script wants it (`fixed`: exactly there, now). */ this.tip = { a: 0, r: 30, y: 19.5, phi: -0.25, v: 0, max: 2.4, goal: { a: 0, r: 30, y: 19.5, phi: -0.25 }, fixed: false };
    /** The grab. p: its underside when shut, frame of the harbour. It hangs from the head and swings unless a script `own`s it. lot: number of the crate it holds, 0 for none. */ this.grab = { p: new Vector3(0, 14, 24), vel: new Vector3(), last: new Vector3(), own: false, fresh: true, hang: 9, lot: 0, up: new Vector3(0, 1, 0), turn: 0 };
    this.jaw = new Spring(120, 13); /** Leaves of the house, 0 shut. */ this.doors = new Spring(40, 9); this.pipe = new Spring(5, 4); this.jolt = new Spring(120, 8); this.rack = Object.fromEntries(COCKS.map((k) => [k, new Spring(38, 8)])); this.valve = Object.fromEntries(PUMPS.map((k) => [k, new Spring(70, 10)]));
    /** The lantern: where it looks. */ this.head = { yaw: 0, look: 0 }; /** Rope left on the drum, 1..0, and how fast it turns by itself (rad/s). */ this.coil = 1; this.spin = 0; this.turned = 0; this.ticket = 0; /** 1 in a fight, 0 when it has come to rest. */ this.sway = 1; this.live = 1;
  }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); this.skinned = this.ctx.headless ? [] : toSkinned(this.root).skinned; this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('receiver', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) this.rest.set(name, this.nodes.get(name).position.clone());
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator, a joint or a marker of the harbour; null for a name that is none of these. */
  at(name, out = new Vector3()) { name = LANTERN.has(name) ? 'eyes' : name; const o = this.loc[name] ?? this.nodes.get(name); if (o) return out.setFromMatrixPosition(o.matrixWorld); return this.P.markers.has(name) ? this.P.markerWorld(name, out) : null; }
  /** The same in the frame of the harbour. */ here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'receiver') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    const g = { a: 0, r: 30, y: 19.5, phi: -0.25 }; Object.assign(this.tip, g, { v: 0, max: 2.4, fixed: false }); Object.assign(this.tip.goal, g); Object.assign(this.grab, { own: false, fresh: true, hang: 9, lot: 0, turn: 0 }); this.grab.vel.set(0, 0, 0); this.grab.up.set(0, 1, 0); Object.assign(this.head, { yaw: 0, look: 0 }); this.coil = this.sway = this.live = 1; this.spin = this.ticket = 0;
    for (const s of [this.jaw, this.doors, this.pipe, this.jolt, ...Object.values(this.rack), ...Object.values(this.valve)]) s.reset(); for (let i = 1; i <= LOTS; i++) this.lot(i, false); this.update(1e-4);
  }
  /** A crate stands at a place (its middle), or is gone. */
  lot(i, on, x = 0, y = 0, z = 0, turn = 0) { const o = this.get(`lot_${i}`); o.visible = on; o.scale.setScalar(on ? 1 : 1e-3); if (on) { o.position.set(x, y, z); o.rotation.set(0, turn, 0); } else o.position.copy(this.rest.get(`lot_${i}`)); }
  /** A cock or the governor of an engine is gone. */ lose(k) { this.get(k).scale.setScalar(1e-3); }
  /** Bearing and distance of a place from the axis of the crane. */ polar(x, z) { return [Math.atan2(x - AXIS[0], z - AXIS[1]), Math.hypot(x - AXIS[0], z - AXIS[1])]; }
  /** Bring the head over a place; the ropes make up for what the jib cannot. */
  over(x, z, y = 24, max = 2.6) { const [a, r] = this.polar(x, z), g = this.tip.goal; g.a = this.tip.a + wrapPi(a - this.tip.a); g.r = clamp(r, 12, 44); g.y = y; g.phi = -0.35; this.tip.max = max; this.tip.fixed = false; }
  /** Lay the fly level, its axis at height y, its end r metres out on bearing a: this instant. */
  level(a, r, y) { Object.assign(this.tip, { a, r, y, phi: 0, v: 0, fixed: true }); Object.assign(this.tip.goal, { a, r, y, phi: 0 }); }
  /** Back to hanging about. */ idle() { this.tip.fixed = false; Object.assign(this.tip.goal, { r: 30, y: 19.5, phi: -0.25 }); this.tip.max = 0.5; this.grab.own = false; this.grab.hang = 9; }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); }
  _move(dt) {
    this.t += dt; const { t, tip: T, grab: G, sway } = this; for (const s of [this.jaw, this.doors, this.pipe, this.jolt]) s.update(dt); for (const k of COCKS) this.rack[k].update(dt); for (const k of PUMPS) this.valve[k].update(dt);
    // The crane: a great deal of mass, so it takes its time both ways.
    if (!T.fixed) { const g = T.goal, want = clamp((g.a - T.a) * 3, -T.max, T.max); T.v = damp(T.v, want, 4.5, dt); T.a += T.v * dt; const k = 2.6; T.r = damp(T.r, g.r, k, dt); T.y = damp(T.y, g.y, k, dt); T.phi = damp(T.phi, g.phi, k, dt); }
    const a = T.a + noise1(t * 0.11, 5) * 0.02 * sway + this.jolt.x * 0.004, phi = T.phi, c = Math.cos(phi), s = Math.sin(phi); this.get('slew').rotation.y = a;
    // From the head back to the knuckle, from there to the foot of the jib.
    const kr = T.r - JIB.fly * c - JIB.drop * s, ky = T.y - JIB.fly * s + JIB.drop * c, len = clamp(Math.hypot(kr - JIB.out, ky - JIB.y), JIB.min, JIB.max), th = clamp(Math.atan2(ky - JIB.y, kr - JIB.out), -0.75, 1.9) + this.jolt.x * 0.003; this.get('jib').rotation.x = -th; this.get('jib_in').position.z = this.rest.get('jib_in').z + len - JIB.min; this.get('fly').rotation.x = th - phi;
    // The stays from the top of the frame to the jib.
    for (const [q, x] of [['l', -0.55], ['r', 0.55]]) this._rope(this.get(`luff_${q}`), _v.set(x, APEX[0], APEX[1]), _d.set(x, JIB.y - 12.6 + Math.sin(th) * LUFF + Math.cos(th) * 0.6, JIB.out + Math.cos(th) * LUFF - Math.sin(th) * 0.6));
    // Head of the jib in the frame of the harbour, as it is and not as it was meant to be.
    const Kr = JIB.out + Math.cos(th) * len, Ky = JIB.y + Math.sin(th) * len, er = Kr + JIB.fly * c + JIB.drop * s, ey = Ky + JIB.fly * s - JIB.drop * c; _e.set(AXIS[0] + Math.sin(a) * er, ey, AXIS[1] + Math.cos(a) * er); this._grab(dt, a);
    this.head.yaw += wrapPi(this.head.look - this.head.yaw) * (1 - Math.exp(-4 * dt)); this.get('lantern').rotation.y = this.head.yaw; this.get('ticket').scale.y = Math.max(0.02, this.ticket);
    const o = this.doors.x * 1.5; this.get('hdoor_l').rotation.y = -o; this.get('hdoor_l2').rotation.y = o * 2; this.get('hdoor_r').rotation.y = o; this.get('hdoor_r2').rotation.y = -o * 2;
    this.turned += (this.spin + G.vel.y * 0.5 * this.live) * dt; this.get('drum').rotation.x = this.turned; const q = 0.62 + 0.38 * this.coil; this.get('coil').scale.set(1, q, q); this.get('suction').position.y = this.rest.get('suction').y - PIPE * this.pipe.x + (this.pipe.x > 0.9 ? Math.sin(t * 31) * 0.012 : 0);
    for (const k of COCKS) this.get(k).position.y = this.rest.get(k).y + RACK * this.rack[k].x; for (const k of PUMPS) { const n = k.slice(5); this.get(k).position.y = this.rest.get(k).y + 0.5 * clamp(this.valve[k].x, -0.1, 1.2); this.get(`balls_${n}`).rotation.y += (1.5 + 11 * this.valve[k].x) * this.live * dt; }
  }
  /** One metre of rope, drawn from A down to B. */ _rope(o, A, B) { _a.subVectors(A, B); const len = Math.max(0.1, _a.length()); o.position.copy(A); o.quaternion.setFromUnitVectors(Y, _a.divideScalar(len)); o.scale.set(1, len, 1); }
  _grab(dt, a) {
    const G = this.grab, { p, vel } = G; if (G.fresh) { p.set(_e.x, _e.y - G.hang, _e.z); G.last.copy(p); vel.set(0, 0, 0); G.fresh = false; }
    if (G.own) { if (dt > 1e-3) vel.subVectors(p, G.last).divideScalar(dt).clampLength(0, 20); }
    else { /* left alone it is a pendulum: it comes late, and goes on when the jib has stopped */ const k = 3.4, c = 0.9; vel.x += ((_e.x - p.x) * k - vel.x * c) * dt; vel.z += ((_e.z - p.z) * k - vel.z * c) * dt; vel.y += ((_e.y - G.hang - p.y) * 16 - vel.y * 6) * dt; vel.clampLength(0, 34); p.addScaledVector(vel, dt); if (p.y < FLOOR + 6 && Math.hypot(p.x, p.z - 1) < 9) p.y = Math.max(p.y, FLOOR + 6); }
    G.last.copy(p); _d.set(_e.x - p.x, _e.y - p.y - HEAD, _e.z - p.z).normalize(); _d.set(_d.x * 0.6, Math.max(0.2, 0.4 + _d.y * 0.6), _d.z * 0.6).normalize(); G.up.lerp(_d, 1 - Math.exp(-9 * dt)).normalize(); G.turn += wrapPi(a - G.turn) * (1 - Math.exp(-3 * dt));
    const o = this.get('grab'); _q.setFromUnitVectors(Y, G.up); o.quaternion.setFromAxisAngle(Y, G.turn).premultiply(_q); o.position.copy(p).addScaledVector(G.up, HEAD); const j = clamp(this.jaw.x, -0.05, 1.7); this.get('jaw_a').rotation.x = -j * 0.95; this.get('jaw_b').rotation.x = j * 0.95;
    for (let i = 0; i < 4; i++) { const [x, z] = CORNER[i]; _v.set(_e.x + x * Math.cos(a) + z * Math.sin(a), _e.y - 0.45, _e.z - x * Math.sin(a) + z * Math.cos(a)); _d.set(x, 0.5, z).applyQuaternion(o.quaternion).add(o.position); this._rope(this.get(`rope_${i + 1}`), _v, _d); }
    if (G.lot) { const l = this.get(`lot_${G.lot}`); l.visible = true; l.scale.setScalar(1); l.position.copy(p).addScaledVector(G.up, HOLD); l.quaternion.copy(o.quaternion); }
  }
}
const _q = new Quaternion();
