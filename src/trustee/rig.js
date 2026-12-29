// The Trustee's body: a brine tank on a frame, four sprung runners, a spiked wheel between them, the share in front on two beams that run out, the spray bar behind, three coils on its back under rime, the seal press where a driver would sit, and in the tail the charge drum behind two shutters.
// drive.js says where it stands; scripts say how it leans and what is open; this turns that into joints. The skeleton is rig.json (its own frame: y 0 is the ice, it looks to -z); the art is trustee/trustee.glb or a box stand-in. Root: a still child of the section `pond`; the node `trustee` in it is the machine, the seals lie beside it.
import { Group, Object3D, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, noise1, wrapPi } from '../core/math.js';
import { ICE_Y } from './arena.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const jointAt = (n) => RIG.joints[n].at;
export const RUNNERS = ['runner_1', 'runner_2', 'runner_3', 'runner_4'], COILS = ['coil_1', 'coil_2', 'coil_3'], /** Seals that lie about at most. */ SEALS = 8;
/** Metres the beams of the share run out; how far down the header goes; how far it goes down with the pond; the angle it heels to when one side comes up. */ export const BOOM = 7.6, HEADER = 3.1, SUNK = 3.05, HEEL = 0.2;
/** Other names for it. */ const ALIAS = { trustee_eye: 'eyes', trustee_lamp: 'eyes', PRESS: 'eyes', press: 'press_c', plough: 'share', spray: 'nozzle', drum: 'drum_c' };
const _v = new Vector3();

export class Rig {
  constructor(ctx, drive) {
    this.ctx = ctx; this.D = drive; this.P = ctx.convoy.get('pond'); this.root = new Group(); this.root.name = 'trustee_root'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0;
    this.heel = new Spring(42, 6.5); this.pitch = new Spring(60, 8); this.jolt = new Spring(140, 9); /** Each runner off the ice (1) or in a hole (-1). */ this.lift = RUNNERS.map(() => new Spring(60, 9)); /** The lids of the axle boxes; the shutters of the drum. */ this.lid = RUNNERS.map(() => new Spring(90, 11)); this.shut = new Spring(60, 11);
    /** The share: 0 down on the ice, 1 lifted clear, and metres run out. */ this.share = new Spring(70, 13); this.boom = new Spring(26, 9.5); this.header = new Spring(9, 5.5); this.spray = new Spring(60, 11); this.screw = new Spring(420, 26); /** Rime on the coils, 1 thick .. 0 none. */ this.coat = [1, 1, 1]; this.grown = [1, 1, 1];
    /** Where the press looks (its own frame) and where it should. */ this.head = { yaw: 0, look: 0 }; this.sink = 0; this.roll = 0; this.live = 1; /** Extra height of the beam of the share over the ice. */ this.high = new Spring(70, 14);
  }
  build(scene) {
    if (scene) { this.model = true; const w = scene.getObjectByName('WALL'); if (w) { w.removeFromParent(); w.updateMatrixWorld(true); w.traverse((o) => { if (o.isMesh && !this.wall) this.wall = o; }); } for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); if (!this.ctx.headless) toSkinned(this.root); this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('world', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) this.rest.set(name, this.nodes.get(name).position.clone());
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator, a joint or a marker of the pond; null for a name that is none of these. */
  at(name, out = new Vector3()) { const o = this.loc[ALIAS[name] ?? name] ?? this.nodes.get(name); if (o) return out.setFromMatrixPosition(o.matrixWorld); return this.P.markers.has(name) ? this.P.markerWorld(name, out) : null; }
  /** The same in the frame of the pond. */ here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'world') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    for (const s of [this.heel, this.pitch, this.jolt, this.shut, this.share, this.boom, this.header, this.spray, this.screw, this.high, ...this.lift, ...this.lid]) s.reset(); this.coat.fill(1); this.grown.fill(1); Object.assign(this.head, { yaw: 0, look: 0 }); this.sink = this.roll = 0; this.live = 1; for (let i = 1; i <= SEALS; i++) this.seal(i, false); this.update(1e-4);
  }
  /** A seal lies at a place, or is gone. */ seal(i, on, x = 0, y = 0, z = 0, turn = 0) { const o = this.get(`seal_${i}`); o.visible = on; o.scale.setScalar(on ? 1 : 1e-3); if (on) { o.position.set(x, y, z); o.rotation.set(0, turn, 0); } else o.position.copy(this.rest.get(`seal_${i}`)); }
  /** A box or a coil has come off. */ lose(k) { const i = +k.slice(-1); if (k.startsWith('runner')) this.get(`lid_${i}`).scale.setScalar(1e-3); else { this.get(k).scale.set(1, 0.3, 1); this.grown[i - 1] = this.coat[i - 1] = 0; } }
  /** Lean: the runners of one side (-1 left, 1 right) come up off the ice, or, sunk, are in a hole. */
  lean(side, k = 1) { this.heel.target = side * HEEL * k; RUNNERS.forEach((_, i) => (this.lift[i].target = side && Math.sign(jointAt(RUNNERS[i])[0]) === side ? k : 0)); }
  level() { this.lean(0); this.pitch.target = 0; }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); }
  _move(dt) {
    this.t += dt; const { D, t, live } = this, run = clamp(D.speed / 12, 0, 1.6); for (const s of [this.heel, this.pitch, this.jolt, this.shut, this.share, this.boom, this.header, this.spray, this.screw, this.high, ...this.lift, ...this.lid]) s.update(dt);
    const T = this.get('trustee'); T.position.set(D.x, ICE_Y - this.sink, D.z); T.rotation.y = D.yaw; const [, ahead] = D.from(D.x + D.vx, D.z + D.vz);
    // Into the bend like a sledge, and it shivers with the ice under it.
    const C = this.get('chassis'), bend = clamp(D.w * D.speed * 0.006, -0.09, 0.09); C.rotation.z = this.heel.x - bend + this.jolt.x * 0.006 + noise1(t * 7, 2) * 0.006 * run * live; C.rotation.x = this.pitch.x + noise1(t * 9, 5) * 0.004 * run * live; C.position.y = this.rest.get('chassis').y + Math.abs(this.heel.x) * 1.5 + noise1(t * 11, 9) * 0.02 * run * live + Math.sin(t * 6.3) * 0.004 * live;
    RUNNERS.forEach((k, i) => { const o = this.get(k), r = this.rest.get(k), up = this.lift[i].x; o.position.set(r.x, r.y + up * (up > 0 ? 0.72 : 0.5) + Math.max(0, noise1(t * 13, i * 3)) * 0.03 * run * live, r.z); o.rotation.set(up < 0 ? up * -0.12 : 0, i < 2 ? clamp(D.w * 0.13, -0.24, 0.24) : clamp(D.w * -0.07, -0.13, 0.13), this.heel.x * 0.7); this.get(`lid_${i + 1}`).rotation.z = Math.sign(r.x) * -2.2 * clamp(this.lid[i].x, -0.05, 1.1); });
    this.roll += (ahead / 0.85) * dt; this.get('wheel').rotation.x = -this.roll; const s = this.get('plough'), sr = this.rest.get('plough'); s.position.set(sr.x, sr.y + 0.55 * this.share.x + this.high.x, sr.z - this.boom.x); s.rotation.x = 0.16 * this.share.x;
    this.get('spray').rotation.x = -0.5 * this.spray.x; this.get('header').position.y = this.rest.get('header').y - HEADER * this.header.x; this.get('drum').rotation.z += (0.3 + 5 * this.shut.x) * live * dt; const o = clamp(this.shut.x, -0.03, 1.08) * 2; this.get('shut_l').rotation.y = -o; this.get('shut_r').rotation.y = o;
    this.head.yaw += wrapPi(this.head.look - this.head.yaw) * (1 - Math.exp(-5 * dt)); this.get('press').rotation.y = this.head.yaw; this.get('screw').position.y = this.rest.get('screw').y - this.screw.x; this.get('screw').rotation.y = this.screw.x * 9;
    COILS.forEach((k, i) => { this.grown[i] = damp(this.grown[i], this.coat[i], this.coat[i] < this.grown[i] ? 9 : 2.2, dt); const g = Math.max(1e-3, this.grown[i]), r = this.get(`rime_${i + 1}`); r.scale.set(0.8 + 0.2 * g, g, 0.8 + 0.2 * g); });
  }
}
