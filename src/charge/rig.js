// The Charge's body: a steel frame three storeys high with two hundred glass jars in it, a switchboard with a meter on either face, the main fuse behind it, crystal over the three tiers, four strings of porcelain on top, four collector chains underneath, and the bogie on the rail that it all hangs from.
// drive.js says where it is and how high; scripts say what is open and how it leans; this turns that into joints. The skeleton is rig.json (its own frame: y 0 is its underside, it lies along x, its face to +z); the art is charge/charge.glb or a box stand-in. Root: a still child of the section `beds`.
import { Group, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, noise1 } from '../core/math.js';
import { FLOOR } from './arena.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const jointAt = (n) => RIG.joints[n].at;
export const STRINGS = ['string_1', 'string_2', 'string_3', 'string_4'], TIERS = ['tier_1', 'tier_2', 'tier_3'];
/** Pieces of a chain, how long one is, where a tip hangs over the floor when it is let down. */ export const LINKS = 5, LINK = 1.8, TIP = 0.15; /** Where the string hangs from its cable: over the underside. */ const EYE = 7.85;
/** Other names for it. */ const ALIAS = { charge_eye: 'eyes', charge_lamp: 'lamp', meter: 'eyes', fuse: 'fuse_c', charge_home: 'keel_c', FACE: 'eyes' };
const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion(), DOWN = new Vector3(0, -1, 0);

export class Rig {
  constructor(ctx, drive) {
    this.ctx = ctx; this.D = drive; this.P = ctx.convoy.get('beds'); this.root = new Group(); this.root.name = 'charge_root'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0;
    this.roll = new Spring(16, 2.6); this.pitch = new Spring(14, 2.4); this.jolt = new Spring(150, 9); this.doors = [new Spring(34, 8.5), new Spring(34, 8.5)]; /** The fuse on its slide: 0 in, 1 out. */ this.slide = new Spring(46, 10); this.needle = new Spring(60, 6);
    /** Crystal on the tiers, 1 thick .. 0 none, and how much there is now. */ this.coat = [0, 0, 0]; this.grown = [0, 0, 0]; /** Each chain, 1 let down .. 0 drawn up, and what it is to be. */ this.down = [1, 1, 1, 1]; this.want = [1, 1, 1, 1]; this.off = [false, false, false, false]; /** The face that is turned to the player: 1 or -1. */ this.face = 1; this.live = 1; /** The bogie stays on the rail where it let go of it: [x, z, yaw], or null while it carries the load. */ this.left = null; this.swing = [0, 0]; this.last = [0, 0];
  }
  build(scene) {
    if (scene) { for (const [k, n] of [['wall', 'WALL'], ['guard', 'GUARD']]) { const w = scene.getObjectByName(n); if (!w) continue; w.removeFromParent(); w.updateMatrixWorld(true); w.traverse((o) => { if (o.isMesh && !this[k]) this[k] = o; }); } for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); if (!this.ctx.headless) { const S = toSkinned(this.root), mk = () => this.ctx.render?.crystal?.material?.({ own: true }); /** The crystal on it, and what stands about: each with a light of its own (userData.uLive). */ this.crust = mk(); this.grain = mk(); for (const m of S.skinned) if (m.material.name === 'M_ch_crystal') { if (this.crust) m.material = this.crust; this.crust ??= m.material; } this.grain ??= this.crust; } this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('world', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) this.rest.set(name, this.nodes.get(name).position.clone());
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    for (let i = 1; i <= 4; i++) { const o = new Object3D(); o.name = `loc_chain_${i}`; this.nodes.get(`chain_${i}`).add(o); this.loc[`chain_${i}`] = o; }
    this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator, a joint or a marker of the beds; null for a name that is none of these. A chain answers with its tip. */
  at(name, out = new Vector3()) { const o = this.loc[ALIAS[name] ?? name] ?? this.nodes.get(name); if (o) return out.setFromMatrixPosition(o.matrixWorld); return this.P.markers.has(name) ? this.P.markerWorld(name, out) : null; }
  /** The same in the frame of the beds. */ here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }
  get springs() { return [this.roll, this.pitch, this.jolt, this.slide, this.needle, ...this.doors]; }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'world') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    for (const s of this.springs) s.reset(); this.coat.fill(0); this.grown.fill(0); this.down.fill(1); this.want.fill(1); this.off.fill(false); this.left = null; this.live = 1; this.swing.fill(0); this.turn(1); this.last = [this.D.x, this.D.z]; this.update(1e-4);
  }
  /** Which face the lamp looks out of and the fuse comes out at. */ turn(s) { this.face = s; for (const k of ['eyes', 'lamp', 'horn', 'fuse_c']) this.loc[k].position.z = RIG.locators[k].at[2] * s; }
  /** A string has gone: that corner sags. A tier has gone: no more crystal on it. */ lose(k) { const i = +k.slice(-1) - 1; if (k.startsWith('string')) { this.get(k).scale.setScalar(1e-3); this.off[i] = true; this.sag(); } else if (k.startsWith('tier')) this.coat[i] = this.grown[i] = 0; }
  sag() { let r = 0, p = 0; this.off.forEach((o, i) => { if (!o) return; const [x, , z] = jointAt(STRINGS[i]); r += -Math.sign(x) * 0.02; p += Math.sign(z) * 0.028; }); this.roll.target = r; this.pitch.target = p; }
  /** It carries itself now: the bogie stays where it is with its cables drawn up. */ leave() { const [x, z, yaw] = this.D.along(this.D.s); this.left = [x, z, yaw]; this.want.fill(0); this.roll.target = this.pitch.target = 0; }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); if (dt > 0) this._cables(); }
  _move(dt) {
    this.t += dt; const { D, t, live } = this; for (const s of this.springs) s.update(dt); const T = this.get('charge'); T.position.set(D.x, FLOOR + D.keel, D.z); T.rotation.y = D.yaw;
    // It hangs, so it lags behind the rail and swings out in the bends; once it stands it only shivers.
    const vx = (D.x - this.last[0]) / dt, vz = (D.z - this.last[1]) / dt; this.last = [D.x, D.z]; const hung = this.left ? 0 : 1, c = Math.cos(D.yaw), s = Math.sin(D.yaw), along = clamp(vx * c - vz * s, -16, 16), F = this.get('frame'); this.swing[0] = damp(this.swing[0], along * 0.0035, 1.4, dt); this.swing[1] = damp(this.swing[1], clamp(D.v * D.w, -5, 5) * -0.008, 1.4, dt);
    F.rotation.z = this.roll.x + (this.swing[0] + noise1(t * 0.5, 3) * 0.008) * hung + this.jolt.x * 0.004; F.rotation.x = this.pitch.x + (this.swing[1] + noise1(t * 0.45, 7) * 0.008) * hung; F.position.y = this.jolt.x * 0.02 + Math.sin(t * 50) * 0.0015 * live;
    this.get('door_f').rotation.y = -2.05 * clamp(this.doors[0].x, -0.02, 1.08); this.get('door_b').rotation.y = -2.05 * clamp(this.doors[1].x, -0.02, 1.08); this.get('fuse').position.z = this.rest.get('fuse').z + 0.55 * clamp(this.slide.x, 0, 1.1) * this.face;
    const n = clamp(this.needle.x, -0.03, 1.05), a = 0.95 - 1.9 * n; this.get('needle_f').rotation.z = a; this.get('needle_b').rotation.z = -a;
    for (let i = 0; i < 3; i++) { this.grown[i] = damp(this.grown[i], this.coat[i], this.coat[i] < this.grown[i] ? 10 : 1.8, dt); const g = this.grown[i], o = this.get(`crust_${i + 1}`); o.scale.set(g < 0.02 ? 1e-3 : 0.94 + 0.06 * g, Math.max(1e-3, g), g < 0.02 ? 1e-3 : 0.9 + 0.1 * g); }
    for (let i = 0; i < 4; i++) {
      this.down[i] = clamp(this.down[i] + clamp(this.want[i] - this.down[i], -2.4 * dt, 2.4 * dt), 0, 1); const L = Math.max(0.5, (D.keel + 0.3 - TIP) * (0.25 + 0.75 * this.down[i])) * (this.left ? Math.max(0.1, this.down[i]) : 1), o = this.get(`chain_${i + 1}`);
      o.rotation.set(-this.swing[1] * 1.6 + noise1(t * 0.8, i * 5) * 0.02 * hung, 0, -this.swing[0] * 3 + noise1(t * 0.7, i * 9) * 0.02 * hung); for (let k = 1; k <= LINKS; k++) this.get(`chain_${i + 1}_${k}`).position.y = Math.max(-(k - 1) * LINK, LINK - Math.max(L, LINK * 0.4)); this.loc[`chain_${i + 1}`].position.y = -L;
    }
    const B = this.get('carriage'), [x, z, yaw] = this.left ?? [D.x, D.z, D.yaw]; B.position.x = x; B.position.z = z; B.rotation.y = yaw;
  }
  /** From the bogie to the strings, wherever they are. */
  _cables() {
    const B = this.get('carriage'); B.getWorldQuaternion(_q).invert(); for (let i = 0; i < 4; i++) {
      const o = this.get(`cable_${i + 1}`), r = this.rest.get(`cable_${i + 1}`); if (this.left || this.off[i]) { o.scale.set(1, 1.1, 1); o.rotation.set(Math.sin(this.t * 2.2 + i) * 0.12, 0, Math.cos(this.t * 1.9 + i) * 0.12); continue; }
      const [x, , z] = jointAt(STRINGS[i]); _v.set(x, EYE, z).applyMatrix4(this.get('frame').matrixWorld); _w.copy(r).applyMatrix4(B.matrixWorld); _v.sub(_w); const len = _v.length(); _v.divideScalar(len || 1).applyQuaternion(_q); o.quaternion.setFromUnitVectors(DOWN, _v); o.scale.set(1, Math.max(0.1, len), 1);
    } B.updateWorldMatrix(false, true);
  }
}
