// The Crown's body: iron, salt over the iron, gilt over the salt, a canopy on four ribs, a cap, skirts, four chains up into the tower, and nobody in the middle.
// drive.js says where it is and how high; scripts say what is left on it and what hangs; this turns that into joints. The skeleton is rig.json (its own frame: y 0 is under its feet, y its axis, arch_1 to +z); the art is crown/crown.glb or a stand-in of boxes. Root: a still child of the section `crossing`.
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, noise1 } from '../core/math.js';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';
import { FLOOR } from './arena.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const jointAt = (n) => RIG.joints[n].at;
export const RIBS = ['rib_1', 'rib_2', 'rib_3', 'rib_4'], ARCHES = Array.from({ length: 8 }, (_, i) => `arch_${i + 1}`);
/** Pieces of a chain and how long one is. */ export const LINKS = 10, LINK = 3.1;
/** Where the chains are when they are thrown out: which, and how high over the floor. One to jump, and opposite to it one to get under. */ export const WHIPS = [{ i: 0, y: 0.28 }, { i: 2, y: 1.72 }];
/** Other names for it. */ const ALIAS = { crown_eye: 'eyes', crown_home: 'keel_c', crown: 'center', core: 'vacancy', FACE: 'eyes' };
/** The least light, of 255, that the baked shade leaves on a material. */ const SHADE = { M_cr_iron: 175, M_cr_ermine: 160, M_cr_gilt: 105, M_cr_enamel: 130 };
const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion(), UP = new Vector3(0, 1, 0), TAU = Math.PI * 2, NONE = 1e-3;

export class Rig {
  constructor(ctx, arena, drive) {
    this.ctx = ctx; this.A = arena; this.D = drive; this.root = new Group(); this.root.name = 'crown_root'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0; this.jolt = new Spring(150, 9); this.tilt = [new Spring(18, 3), new Spring(18, 3)]; this.last = [0, 0];
    /** What is on it, each 1 (there) .. 0 (gone), and how much there is now. */ this.want = {}; this.have = {}; /** Water in the canopy, 0..1. */ this.sag = 0; this.sagT = 0; /** Chains thrown out for the coronation, 0..1. */ this.whip = 0; this.whipT = 0; /** The end: how much of its iron has gone, by arch, and how far the ring and the chair have come down. */ this.melted = new Float32Array(8); this.sunk = 0; /** The cloth of the last awnings lies over it. */ this.draped = 0; this.drape = 0; this.wheel = 0; this.live = 1; /** Where the winches are: they come along after it. */ this.winch = [0, 0];
  }
  build(scene) {
    if (scene) for (const c of [...scene.children]) this.root.add(c); else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); if (!this.ctx.headless) for (const m of toSkinned(this.root).skinned) { /* its shade was baked with everything on it: what lies bare later may not be black */ const least = SHADE[m.material.name], a = m.geometry.attributes.masks?.array; if (least && a) for (let i = 0; i < a.length; i += 4) { a[i] = Math.max(a[i], least); if (least > 150) a[i + 2] *= 0.4; } } this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('world', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) this.rest.set(name, this.nodes.get(name).position.clone());
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    for (const { i } of WHIPS) { const o = new Object3D(); o.name = `loc_whip_${i + 1}`; this.nodes.get(`chain_${i + 1}`).add(o); this.loc[`whip_${i + 1}`] = o; }
    this.A.G.object3D.add(this.root); this.reset(); return this;
  }
  /** An amber plate of the last awnings, on its post: a square one, as every plate of an awning is. Returns its node. */
  dais(name, m) {
    const o = new Object3D(); o.name = `crown_${name}`; o.position.copy(m.pos); /* it looks at the floor of the crossing, wherever the marker looks */ this.A.G.object3D.add(o); this.loc[name] = o; if (!this.ctx.headless) { this.amber ??= new MeshStandardMaterial({ name: 'M_crown_dais', color: 0x1a1008, roughness: 0.35, emissive: new Color(1, 0.42, 0.035), emissiveIntensity: 0.05 }); this.board ??= new BoxGeometry(0.62, 0.62, 0.08); this.square ??= new BoxGeometry(0.46, 0.46, 0.05); const a = new Mesh(ensureWearAttributes(this.board), getMaterial('M_cr_iron')), b = new Mesh(this.square, this.amber); a.position.z = 0.02; b.position.z = 0.07; o.add(a, b); } o.updateWorldMatrix(true, false); return o;
  }
  /** Are the plates lit? */ lights(on, dt) { if (this.amber) this.amber.emissiveIntensity = damp(this.amber.emissiveIntensity, on ? 1.6 + 0.35 * Math.sin(this.t * 5) : 0.05, 6, dt); }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator, a joint or a marker of the crossing; null for a name that is none of these. */
  at(name, out = new Vector3()) { const o = this.loc[ALIAS[name] ?? name] ?? this.nodes.get(name); if (o) return out.setFromMatrixPosition(o.matrixWorld); const G = this.A.G; return G.markers.has(name) ? G.markerWorld(name, out) : null; }
  /** The same in the frame of the crossing. */ here(name, out = new Vector3()) { return this.A.G.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }

  /** Everything on it again. */
  reset() {
    for (const [name, r] of this.rest) { if (name === 'world') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    const all = ['band', 'cap', 'orb', 'engine', 'bone', ...ARCHES.flatMap((_, i) => [`gild_${i + 1}`, `salt_${i + 1}`, `skirt_${i + 1}`]), ...RIBS]; for (const k of all) this.want[k] = this.have[k] = 1; this.jolt.reset(); for (const s of this.tilt) s.reset(); this.sag = this.sagT = this.whip = this.whipT = this.sunk = this.draped = this.drape = 0; this.melted.fill(0); this.live = 1; this.last = [this.D.vx, this.D.vz]; this.winch = [this.D.x, this.D.z]; this.update(1e-4);
  }
  /** Take something off it, at once or in its own time. */ off(k, quiet = false) { this.want[k] = 0; if (quiet) this.have[k] = 0; } on(k) { this.want[k] = 1; }
  /** The canopy, all of it; the gilt, the salt and the skirts that are left. */
  tear(quiet) { for (const k of ['cap', ...RIBS]) this.off(k, quiet); this.sagT = 0; if (quiet) this.sag = 0; }
  strip(quiet) { this.tear(quiet); this.off('band', quiet); this.off('orb', quiet); for (let i = 1; i <= 8; i++) for (const k of ['gild', 'salt', 'skirt']) this.off(`${k}_${i}`, quiet); }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); if (dt > 0) { this._chains(); } }
  _move(dt) {
    this.t += dt; const { D, t, live, have } = this; this.jolt.update(dt); const T = this.get('crown'); T.position.set(D.x, FLOOR + D.keel, D.z); T.rotation.y = D.yaw; const air = clamp(D.keel, 0, 1);
    // On its chains it lags behind and swings; on its feet it sways from side to side as it goes.
    const ax = (D.vx - this.last[0]) / dt, az = (D.vz - this.last[1]) / dt; this.last = [D.vx, D.vz]; const c = Math.cos(D.yaw), s = Math.sin(D.yaw), [rx, rz] = this.tilt; rx.target = clamp((ax * s + az * c) * -0.012, -0.09, 0.09) * air; rz.target = clamp((ax * c - az * s) * 0.012, -0.09, 0.09) * air; rx.update(dt); rz.update(dt); const F = this.get('frame'), sway = (1 - air) * Math.min(1, Math.hypot(D.vx, D.vz) / 2);
    F.rotation.set(rx.x + noise1(t * 0.4, 3) * 0.012 * air * live + Math.sin(D.gait * 1.9) * 0.014 * sway, 0, rz.x + noise1(t * 0.37, 9) * 0.012 * air * live + Math.cos(D.gait * 1.9) * 0.014 * sway); F.position.y = this.jolt.x * 0.02 + Math.abs(Math.sin(D.gait * 1.9)) * 0.05 * sway;
    for (const k in have) have[k] = this.want[k] > have[k] ? Math.min(1, have[k] + dt * 1.6) : Math.max(this.want[k], have[k] - dt * 3.5);
    const size = (o, k) => o.scale.setScalar(k < 0.02 ? NONE : k);
    this.sag = damp(this.sag, this.sagT, this.sagT > this.sag ? 3 : 7, dt); const cap = this.get('cap'), bag = this.get('bag'), g = this.sag * have.cap; this.drape = damp(this.drape, this.draped, 6, dt); const over = this.drape; if (over > 0.03) { /* its foot lies on the arches, all but over the lamp */ cap.position.y = this.rest.get('cap').y + 3.4 - 0.6 * over; cap.scale.set(0.8 + 0.12 * over, 0.42, 0.8 + 0.12 * over); } else { cap.position.y = this.rest.get('cap').y; cap.scale.set(have.cap < 0.02 ? NONE : 1, Math.max(NONE, have.cap * (1 - 0.86 * g)), have.cap < 0.02 ? NONE : 1); } bag.scale.set(g < 0.02 ? NONE : 0.9 + 0.1 * g, Math.max(NONE, g + Math.sin(t * 5) * 0.03 * g), g < 0.02 ? NONE : 0.9 + 0.1 * g);
    // The canopy droops on its ribs when it is heavy, and hangs down where a rib has gone.
    RIBS.forEach((k, i) => { const a = (i * Math.PI) / 2 + Math.PI / 8, o = this.get(k), b = this.get(`brim_${i + 1}`), lean = 0.16 * g + (1 - have[k]) * 1.25 + noise1(t * 0.9, i * 7) * 0.02; size(o, have[k]); b.quaternion.setFromAxisAngle(_v.set(Math.cos(a), 0, -Math.sin(a)), lean); size(b, have.cap); o.quaternion.setFromAxisAngle(_v, 0.1 * g); });
    // Eight arches walk four and four; in the air they hang and drift.
    const step = clamp(Math.hypot(D.vx, D.vz) / 1.5 + Math.abs(D.w), 0, 1) * (1 - air), lx = D.vx * c - D.vz * s, lz = D.vx * s + D.vz * c;
    for (let i = 0; i < 8; i++) {
      const n = i + 1, p = D.gait * 1.9 + (i & 1) * Math.PI, up = Math.max(0, Math.sin(p)) * step, go = -Math.cos(p) * step, leg = this.get(`leg_${n}`), r = this.rest.get(`leg_${n}`), a = (i * Math.PI) / 4, m = 1 - this.melted[i], fold = air * 0.1 * live + noise1(t * 0.6, i * 11) * 0.03 * air; leg.position.set(r.x + lx * go * 0.13, r.y + up * 0.42, r.z + lz * go * 0.13); leg.quaternion.setFromAxisAngle(_v.set(Math.cos(a), 0, -Math.sin(a)), fold - up * 0.12); leg.scale.set(m < 0.02 ? NONE : 1, Math.max(NONE, Math.min(1, m * 1.6)), m < 0.02 ? NONE : 1); const o = this.get(`arch_${n}`); o.scale.set(m < 0.02 ? NONE : 0.6 + 0.4 * m, Math.max(NONE, m), m < 0.02 ? NONE : 0.6 + 0.4 * m); o.position.y = this.rest.get(`arch_${n}`).y - (1 - m) * 2.4;
      size(this.get(`gild_${n}`), have[`gild_${n}`]); size(this.get(`boot_${n}`), have[`gild_${n}`]); const k = have[`salt_${n}`]; this.get(`salt_${n}`).scale.set(k < 0.02 ? NONE : k, k < 0.02 ? NONE : 0.5 + 0.5 * k, k < 0.02 ? NONE : k); const q = this.get(`skirt_${n}`), h = a + Math.PI / 8, f = have[`skirt_${n}`]; q.quaternion.setFromAxisAngle(_v.set(Math.cos(h), 0, -Math.sin(h)), -clamp((lx * Math.sin(h) + lz * Math.cos(h)) * 0.07 + D.vy * -0.04, -0.4, 0.5) + noise1(t * 0.8, i * 5) * 0.05); q.scale.set(f < 0.02 ? NONE : 1, Math.max(NONE, f), f < 0.02 ? NONE : 1);
    }
    size(this.get('band'), have.band); size(this.get('orb'), have.orb); size(this.get('engine'), have.engine); size(this.get('core'), have.engine); const b = this.get('bone'); b.scale.set(have.bone < 0.02 ? NONE : 1, Math.max(NONE, have.bone), have.bone < 0.02 ? NONE : 1); b.position.y = this.rest.get('bone').y - (1 - have.bone) * 0.6; this.get('orb').position.y = this.rest.get('orb').y - (1 - have.orb) * 1.5;
    this.wheel += dt * (0.5 + Math.abs(D.w) * 1.5) * live; this.get('wheel').rotation.y = this.wheel; const hub = this.get('hub'), chair = this.get('chair'), u = this.sunk; hub.position.y = this.rest.get('hub').y - u * 5.42; hub.position.z = u; chair.position.y = this.rest.get('chair').y + u * 1.75; /* the seat stays at the height of a seat when the ring lies on the floor round it */ chair.rotation.z = noise1(t * 0.7, 21) * 0.05 * live; hub.rotation.x = noise1(t * 0.5, 31) * 0.04 * live;
    this.winch[0] = damp(this.winch[0], D.x, 1.8, dt); this.winch[1] = damp(this.winch[1], D.z, 1.8, dt); this.whip = damp(this.whip, this.whipT, this.whipT ? 3.5 : 5, dt);
  }
  /** Up into the tower, or thrown out over the floor. */
  _chains() {
    const { D, A } = this, F = this.get('frame'); F.getWorldQuaternion(_q).invert(); for (let i = 0; i < 4; i++) {
      const o = this.get(`chain_${i + 1}`), r = this.rest.get(`chain_${i + 1}`), W = WHIPS.find((w) => w.i === i), k = W ? this.whip : 0, a = (i * Math.PI) / 2 + Math.PI / 4, gone = this.have.bone < 0.5; let len;
      A.world(this.winch[0] + Math.sin(a + D.yaw) * A.tower.r, A.tower.y, this.winch[1] + Math.cos(a + D.yaw) * A.tower.r, _v); _w.copy(r).applyMatrix4(F.matrixWorld); len = _v.sub(_w).length(); _v.divideScalar(len || 1).applyQuaternion(_q); o.position.copy(r);
      if (k > 0.01) { const dx = Math.sin(a + D.yaw), dz = Math.cos(a + D.yaw), far = A.reach(dx, dz) - 5.6; o.position.lerp(_w.set(Math.sin(a) * 5.6, W.y - D.keel, Math.cos(a) * 5.6), k); _v.lerp(_w.set(Math.sin(a), 0, Math.cos(a)), k).normalize(); len += (far - len) * k; }
      o.quaternion.setFromUnitVectors(UP, _v); if (this.loc[`whip_${i + 1}`]) this.loc[`whip_${i + 1}`].position.y = len; for (let n = 1; n <= LINKS; n++) { const c = this.get(`chain_${i + 1}_${n}`), y = (n - 1) * LINK; c.position.y = y; c.scale.setScalar(gone || y > len ? NONE : 1); if (!gone && k > 0.5 && y < len && y + LINK > len) c.scale.y = (len - y) / LINK; } if (gone) o.scale.setScalar(NONE); else o.scale.setScalar(1);
    } this.root.updateWorldMatrix(false, true);
  }
}
