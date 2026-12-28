// The Chairman's body: the Chair on its dais, the two hands on their ceiling rails, the governors in the pits. Owns every joint and turns a few inputs (where a hand wants its tool, what the head looks at) into joint transforms.
// The skeleton is rig.json; the art is chairman/chairman.glb or a box stand-in. The root is a child of the hall `boardroom`: floor at y 0.4, it looks towards +Z.
import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, dampAngle, noise1 } from '../core/math.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const HOISTS = ['g', 'h', 'j'], SLATS = [1, 2, 3, 4, 5], /** Joints of the hands that can be shot: the pen is the left one (x < 0), the press the right one. */ HOUSINGS = ['wrist_l', 'elbow_l', 'wrist_r', 'elbow_r'];
/** The hands: which side of the room their rail is on, and where the working end is from the wrist. */ export const HANDS = { pen: { s: 'l', x: -8.2, tip: new Vector3(0, -2.1, 0.55) }, press: { s: 'r', x: 8.2, tip: new Vector3(0, -1.9, 0) } };
/** Shoulder height, upper arm, forearm pushed together, forearm run out. */ const SHOULDER = 12.2, L1 = 6.5, L2 = 5.5, MAX = 14.5;
/** How far a hand reaches sideways from its rail to a surface at y (its tool on the ground). */ export const reachAt = (k, y) => Math.sqrt(Math.max(0, (L1 + MAX - 1.2) ** 2 - (SHOULDER - y - 2) ** 2));
/** Where the carriages may stand, z. */ export const RAIL = [-23, 25.5];
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _e = new Vector3(), _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _pole = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), _qh = new Quaternion(), _qu = new Quaternion(), _qf = new Quaternion(), _rx = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
export const jointAt = (n) => RIG.joints[n].at;

/** One hand. p: where the working end is (frame of the hall); it runs after `goal` unless a script holds it (`own`). */
class Hand {
  constructor(name) { this.name = name; Object.assign(this, HANDS[name]); this.p = new Vector3(); this.goal = new Vector3(); this.vel = new Vector3(); this.reset(); }
  reset() { this.z = this.name === 'pen' ? -13 : -17; this.home(); this.p.copy(this.goal); this.vel.set(0, 0, 0); this.yaw = this.yawT = 0; this.tilt = this.tiltT = 0; this.max = 9; this.own = false; this.limp = 0; this.dead = false; this.speed = 0; this.shake = 0; }
  home() { this.goal.set(this.x * 0.62, 5.6, this.name === 'pen' ? -14.5 : -18); this.yawT = 0; this.tiltT = 0; this.max = 9; }
}

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.P = ctx.convoy.get('boardroom'); this.root = new Group(); this.root.name = 'chairman'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0;
    /** The back tips (radians), sways and is knocked about. */ this.recline = new Spring(26, 5); this.sway = new Spring(30, 4); this.heave = new Spring(90, 9); /** 0 folded back, 1 forward like blinkers. */ this.wings = new Spring(40, 7); /** The leather leaves over the seal: 0 shut, 1 open. */ this.leaves = new Spring(22, 6.5); /** Shutters: 0 up, 1 down in the seat. */ this.slats = new Spring(9, 5);
    this.armrest = { l: new Spring(120, 8), r: new Spring(120, 8) }; this.bell = new Spring(34, 1.6); this.head = { yaw: 0, pitch: 0.1, target: null, speed: 4 }; /** Speeds of the clockwork and of the seal, rad/s. */ this.clockwork = 0; this.clockworkT = 0; this.sealV = 0; this.sealT = 0; this.angle = 0; this.sealA = 0;
    this.hands = { pen: new Hand('pen'), press: new Hand('press') }; /** Housing covers: 0 shut, 1 open. */ this.cover = Object.fromEntries(HOUSINGS.map((k) => [k, new Spring(80, 11)]));
    this.gov = Object.fromEntries(HOISTS.map((h) => [h, { glass: new Spring(60, 11), v: 0, vT: 0, a: 0, out: 0, broken: false }]));
  }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); this.skinned = this.ctx.headless ? [] : toSkinned(this.root).skinned; this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('chairman', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) { const o = this.nodes.get(name); this.rest.set(name, o.position.clone()); }
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator or joint. */
  at(name, out = new Vector3()) { return out.setFromMatrixPosition((this.loc[name] ?? this.nodes.get(name)).matrixWorld); }
  /** The same in the frame of the hall. */
  here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'chairman') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    for (const s of [this.recline, this.sway, this.heave, this.wings, this.leaves, this.slats, this.bell, this.armrest.l, this.armrest.r, ...Object.values(this.cover)]) s.reset(); Object.assign(this.head, { yaw: 0, pitch: 0.35, target: null, speed: 4 }); this.clockwork = this.clockworkT = this.sealV = this.sealT = 0;
    for (const h of Object.values(this.hands)) h.reset(); for (const g of Object.values(this.gov)) { g.glass.reset(); g.v = g.vT = g.out = 0; g.broken = false; } this.update(1e-4);
  }
  /** The hall brings governors of its own (governor_<id>, in it _spin, _arm_1..3, _glass, _core): then those are moved and ours stay out of sight. */
  _adopt() { if (this.art) return; const A = this.ctx.convoyArt, find = (n) => A?.node?.('boardroom', n) ?? null; this.art = {}; for (const h of HOISTS) { const n = `governor_${h}`, spin = find(`${n}_spin`), glass = find(`${n}_glass`); if (!spin || !glass) continue; this.art[h] = { spin, glass, core: find(`${n}_core`), arms: [1, 2, 3].map((i) => find(`${n}_arm_${i}`)).filter(Boolean), y: glass.position.y, sy: spin.position.y }; } }
  _artGovernor(h, g) {
    const a = this.art?.[h]; if (!a) return; this.get(`gov_${h}`).scale.setScalar(1e-3); a.glass.scale.setScalar(g.broken ? 1e-3 : 1); /* skinned: `visible` does nothing here */ a.core?.scale.setScalar(g.broken ? 1e-3 : 1); if (g.broken) { a.spin.rotation.set(0.07, 0.7, 0.1); a.spin.position.y = a.sy - 0.66; return; }
    a.spin.position.y = a.sy; a.spin.rotation.set(0, g.a, 0); a.glass.position.y = a.y + g.glass.x * 0.95; a.arms.forEach((o, i) => { const t = (i * Math.PI * 2) / 3; o.quaternion.setFromAxisAngle(_v.set(-Math.cos(t), 0, Math.sin(t)), g.out * 0.7); });
  }
  /** A governor is scrap: bent over, its glass gone. */
  smash(h) { const g = this.gov[h]; g.broken = true; g.vT = g.v = 0; this._artGovernor(h, g); this.get(`glass_${h}`).scale.setScalar(1e-3); const s = this.get(`gspin_${h}`); s.rotation.set(0.5, 0.7, 0.9); s.position.y = this.rest.get(`gspin_${h}`).y - 0.55; }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); }
  _move(dt) {
    this.t += dt; const { t } = this, n = (f, k) => noise1(t * f, k), rot = (name, ax, v) => { this.get(name).rotation[ax] = v; };
    for (const s of [this.recline, this.sway, this.heave, this.wings, this.leaves, this.slats, this.bell, this.armrest.l, this.armrest.r]) s.update(dt); for (const k in this.cover) this.cover[k].update(dt); this.clockwork = damp(this.clockwork, this.clockworkT, 2, dt); this.sealV = damp(this.sealV, this.sealT, 1.6, dt); this.angle += this.clockwork * dt; this.sealA += this.sealV * dt; const run = Math.min(1, Math.abs(this.clockwork));
    // The Chair: it breathes with its clockwork, tips its back and works its armrests like somebody losing patience.
    this.get('back').rotation.set(this.recline.x + n(0.35, 5) * 0.006 * run, 0, this.sway.x + n(0.3, 6) * 0.004 * run); this.get('chair').position.y = this.rest.get('chair').y + this.heave.x * 0.1; for (const s of ['l', 'r']) rot(`arm_${s}`, 'x', this.armrest[s].x); rot('bell', 'z', this.bell.x); rot('wing_l', 'y', this.wings.x * 0.75); rot('wing_r', 'y', -this.wings.x * 0.75);
    rot('leaf_l', 'y', -this.leaves.x * 1.95); rot('leaf_r', 'y', this.leaves.x * 1.95); for (const i of SLATS) { const o = this.get(`slat_${i}`), y0 = this.rest.get(`slat_${i}`).y; o.position.y = y0 - Math.min(this.slats.x * 2.75, (i - 1) * 0.52 + 0.62); }
    rot('gear_1', 'x', this.angle); rot('gear_2', 'x', -this.angle * 1.6 + 0.2); rot('gear_3', 'x', this.angle); rot('gear_4', 'x', -this.angle * 1.6 + 0.2); rot('seal', 'z', this.sealA);
    for (const h of HOISTS) {
      const g = this.gov[h]; g.glass.update(dt); if (g.broken) continue; g.v = damp(g.v, g.vT, 1.2, dt); g.a += g.v * dt; g.out = damp(g.out, clamp(g.v / 9, 0, 1), 3, dt); rot(`gspin_${h}`, 'y', g.a); rot(`gball_${h}_a`, 'z', -0.35 - g.out * 0.75); rot(`gball_${h}_b`, 'z', 0.35 + g.out * 0.75); this.get(`glass_${h}`).position.y = this.rest.get(`glass_${h}`).y + g.glass.x * 1.55; this._artGovernor(h, g);
    }
    // The head, a ring in a gimbal, looks at things.
    this.root.updateWorldMatrix(true, true); const H = this.head; let hy = n(0.3, 7) * 0.25, hp = 0.12; if (H.target) { _v.copy(typeof H.target === 'function' ? H.target(_w) ?? _w : H.target).applyMatrix4(_m.copy(this.root.matrixWorld).invert()); _v.x -= 0; _v.y -= 9.05; _v.z += 33; hy = clamp(Math.atan2(_v.x, _v.z), -0.62, 0.62); hp = clamp(Math.atan2(-_v.y, Math.hypot(_v.x, _v.z)), -0.3, 0.5); } H.yaw = dampAngle(H.yaw, hy, H.speed, dt); H.pitch = damp(H.pitch, hp, H.speed, dt); this.get('head').rotation.set(H.pitch, H.yaw, n(0.3, 10) * 0.03, 'YXZ');
    for (const k in this.hands) this._arm(this.hands[k], dt);
    for (const S of ['l', 'r']) { const e = this.cover[`elbow_${S}`].x * 1.5, w = this.cover[`wrist_${S}`].x * 1.5; rot(`ecov_${S}_a`, 'z', -e); rot(`ecov_${S}_b`, 'z', e); rot(`wcov_${S}_a`, 'z', -w); rot(`wcov_${S}_b`, 'z', w); }
  }
  /** A hand: the tool goes to its goal, the wrist follows from that, and the arm from the wrist and the carriage. */
  _arm(h, dt) {
    const px = h.p.x, py = h.p.y, pz = h.p.z; if (h.limp > 0) { h.goal.set(h.x + noise1(this.t * 0.22, h.x) * 0.5, 3.1, h.z + noise1(this.t * 0.2, h.x + 3) * 0.5); h.tiltT = noise1(this.t * 0.3, h.x + 7) * 0.12; h.max = 6; }
    if (!h.own) { _v.subVectors(h.goal, h.p); const d = _v.length(), want = Math.min(h.max, d * 5); if (d > 1e-4) _v.multiplyScalar(want / d); h.vel.lerp(_v, 1 - Math.exp(-9 * dt)); h.p.addScaledVector(h.vel, dt); } else h.vel.set(0, 0, 0);
    h.speed = damp(h.speed, Math.hypot(h.p.x - px, h.p.y - py, h.p.z - pz) / dt, 10, dt); h.yaw = dampAngle(h.yaw, h.yawT, 8, dt); h.tilt = damp(h.tilt, h.tiltT, 8, dt); h.shake = damp(h.shake, 0, 5, dt); const j = Math.sin(this.t * 61) * 0.03 * h.shake;
    _qh.setFromAxisAngle(Y, h.yaw); _qh.multiply(_rx.setFromAxisAngle(X, h.tilt + j)); const W = _w.copy(h.tip).applyQuaternion(_qh).negate().add(h.p); W.y += j; if (!(h.limp > 0)) h.z = damp(h.z, clamp(W.z - 1.6, RAIL[0], RAIL[1]), 5, dt);
    _d.set(W.x - h.x, W.y - SHOULDER, W.z - h.z); let D = _d.length(); const b = clamp(D - L1 + 0.9, L2, MAX); if (D > L1 + b - 0.02) { _d.multiplyScalar((L1 + b - 0.02) / D); D = L1 + b - 0.02; } _d.divideScalar(D);
    const c = clamp((L1 * L1 + D * D - b * b) / (2 * D * L1), -1, 1), s = Math.sqrt(1 - c * c); _pole.set(-Math.sign(h.x) * 0.25, 0.2, -1); _pole.addScaledVector(_d, -_pole.dot(_d)).normalize(); _e.copy(_d).multiplyScalar(c * L1).addScaledVector(_pole, s * L1); // elbow, from the shoulder
    this._basis(_y.copy(_e).normalize(), _qu); this._basis(_y.copy(_d).multiplyScalar(D).sub(_e).normalize(), _qf);
    const S = h.s; this.get(`car_${S}`).position.set(h.x, this.rest.get(`car_${S}`).y, h.z); this.get(`turn_${S}`).rotation.y = Math.atan2(_d.x, _d.z); this.get(`upper_${S}`).quaternion.copy(_qu); this.get(`fore_${S}`).quaternion.copy(_q.copy(_qu).invert().multiply(_qf)); const out = b - L2; for (const i of [2, 3, 4]) this.get(`f${i}_${S}`).position.y = (-out * (i - 1)) / 3; this.get(`hand_${S}`).quaternion.copy(_q.copy(_qf).invert().multiply(_qh));
  }
  /** Rotation that takes "down" to _y, with the hinge across the plane of the arm. */
  _basis(u, out) { _x.crossVectors(u, _pole).normalize(); if (_x.x < 0 && Math.abs(_x.x) > 0.6) _x.negate(); _y.copy(u).negate(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
}
