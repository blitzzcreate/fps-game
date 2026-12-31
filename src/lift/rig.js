// The Lift's body: a round pot with a chequered face, a cab with one lamp on top, six plates of a steamer hung round it, four legs, four falls up to a crab on a bridge that travels over the deck, an anchor on its chain, and fourteen pieces of what it has picked up.
// drive.js says where it is and where its feet stand; scripts say what is left on it, what hangs open and what flies; this turns that into joints. The skeleton is rig.json (its own frame: y 0 is its face, y its axis, its front to +z; bridge, chain and junk have places of their own there only so that the art has somewhere to be); the art is lift/lift.glb or a stand-in of boxes. Root: a still child of the section `magnethouse`, in whose frame everything here is.
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, noise1 } from '../core/math.js';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';
import { DECK } from './arena.js';
import { footAngle } from './drive.js';
import { buildStandIn } from './standin.js';

export { RIG };
const jointAt = (n) => RIG.joints[n].at;
export const WRECK = [1, 2, 3, 4, 5, 6].map((i) => `wreck_${i}`), FEET = [1, 2, 3, 4].map((i) => `foot_${i}`), JUNK = 14, LINKS = 9;
/** Bearing of a plate of wreck on it. */ export const wreckAngle = (i) => Math.PI / 6 + (i * Math.PI) / 3;
/** Length of a piece of chain as it is built. */ const LINK = 3, /** How far it rears so that its face can be seen. */ REAR = 0.98, /** Face to sole. */ SOLE = 0.4;
/** Other names for it. */ const ALIAS = { lift_eye: 'eyes', lift_lamp: 'lamp', lift_cab: 'cab', lift_home: 'keel_c', lift: 'center' };
/** The least light, of 255, that the baked shade leaves on a material: what was dark under the coat may not be black without it. */ const SHADE = { M_lf_pot: 150, M_lf_hull: 120, M_lf_iron: 140, M_lf_chain: 150, M_lf_cab: 130, M_lf_junk: 150 };
const _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _k = new Vector3(), _q = new Quaternion(), _r = new Quaternion(), UP = new Vector3(0, 1, 0), FWD = new Vector3(0, 0, 1), ID = new Quaternion(), NONE = 1e-3, HIP = jointAt('leg_1'), KNEE = jointAt('shin_1'), ANK = jointAt('foot_1'), L1 = Math.hypot(KNEE[0] - HIP[0], KNEE[1] - HIP[1], KNEE[2] - HIP[2]), L2 = Math.hypot(ANK[0] - KNEE[0], ANK[1] - KNEE[1], ANK[2] - KNEE[2]);
const size = (o, k) => o.scale.setScalar(k < 0.02 ? NONE : k);

export class Rig {
  constructor(ctx, arena, drive) {
    this.ctx = ctx; this.A = arena; this.D = drive; this.root = new Group(); this.root.name = 'lift_root'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0; this.jolt = new Spring(150, 9); this.tilt = [new Spring(18, 3), new Spring(18, 3)]; this.last = [0, 0];
    /** How far each plate of wreck stands off, wanted and now, 0..1; what has gone, and where it is on its way overboard. */ this.off = new Float32Array(6); this.offT = new Float32Array(6); this.lost = new Array(6).fill(null); /** Legs: 0 folded, 1 down. */ this.legs = 0; this.legsT = 0; /** Face turned up, 0..1. */ this.tip = 0; this.tipT = 0; /** The pole out of the face. */ this.pole = 0; this.poleT = 0; /** Where the cab looks (bearing on the deck). */ this.look = 0; this.live = 1;
    /** What it has picked up: {mode: 'gone' | 'face' | 'coat' | 'free', p, spin, s}; 'free' ones are wherever a script puts them. */ this.junk = Array.from({ length: JUNK }, (_, i) => ({ mode: 'gone', p: new Vector3(), spin: 0, w: i % 2 ? 2.3 : -1.9, s: 0, v: 0 })); /** The chain while it is out: {x, z, y, a (bearing), r0, len, k}. */ this.arm = null; this.whip = 0; /** Where the bridge and the crab are, and whether it hangs on them. */ this.crab = [0, -14]; this.slack = 0; this.coatSpin = 0;
  }
  build(scene) {
    if (scene) for (const c of [...scene.children]) this.root.add(c); else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); if (!this.ctx.headless) for (const m of toSkinned(this.root).skinned) { const least = SHADE[m.material.name], a = m.geometry.attributes.masks?.array; if (least && a) for (let i = 0; i < a.length; i += 4) a[i] = Math.max(a[i], least); } this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('world', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) this.rest.set(name, this.nodes.get(name).position.clone());
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.A.G.object3D.add(this.root); this.reset(); return this;
  }
  /** The square plate on a leg of the gantry. Returns its node. */
  legPlate(name, m) {
    const o = new Object3D(); o.name = `lift_${name}`; o.position.copy(m.pos); this.A.G.object3D.add(o); this.loc[name] = o; if (!this.ctx.headless) { this.amber ??= new MeshStandardMaterial({ name: 'M_lift_leg_plate', color: 0x1a1008, roughness: 0.35, emissive: new Color(1, 0.42, 0.035), emissiveIntensity: 0.05 }); this.board ??= new BoxGeometry(0.66, 0.66, 0.08); this.square ??= new BoxGeometry(0.48, 0.48, 0.05); const a = new Mesh(ensureWearAttributes(this.board), getMaterial('M_lf_iron')), b = new Mesh(this.square, this.amber); a.position.z = 0.0; b.position.z = 0.05; o.add(a, b); } o.updateWorldMatrix(true, false); return o;
  }
  /** Are the plates lit? */ lights(on, dt) { if (this.amber) this.amber.emissiveIntensity = damp(this.amber.emissiveIntensity, on ? 1.6 + 0.35 * Math.sin(this.t * 5) : 0.05, 6, dt); }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator, a joint or a marker of the foredeck; null for a name that is none of these. */
  at(name, out = new Vector3()) { const o = this.loc[ALIAS[name] ?? name] ?? this.nodes.get(name); if (o) return out.setFromMatrixPosition(o.matrixWorld); const G = this.A.G; return G.markers.has(name) ? G.markerWorld(name, out) : null; }
  /** The same in the frame of the foredeck. */ here(name, out = new Vector3()) { return this.A.G.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }

  /** Everything on it again. */
  reset() {
    for (let i = 0; i < 6; i++) if (this.lost[i]) { this.get('frame').add(this.get(WRECK[i])); this.lost[i] = null; }
    for (const [name, r] of this.rest) { if (name === 'world') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    this.off.fill(0); this.offT.fill(0); this.legs = this.legsT = this.D.legs ? 1 : 0; this.tip = this.tipT = this.pole = this.poleT = this.whip = this.slack = 0; this.arm = null; this.live = 1; this.jolt.reset(); for (const s of this.tilt) s.reset(); this.last = [this.D.vx, this.D.vz]; this.crab = [this.D.x, this.D.z]; this.look = this.D.yaw; this.junk.forEach((q, i) => { q.mode = i < 6 ? 'face' : 'gone'; q.s = i < 6 ? 1 : 0; q.v = 0; this._slot(q, i, q.p); }); this.update(1e-4);
  }
  /** A plate of wreck goes over the side: from where it is now, outwards, with a splash. quiet: it has been gone for a while. */
  shed(i, quiet = false) {
    if (this.lost[i]) return; const o = this.get(WRECK[i]), { D } = this; this.root.updateWorldMatrix(true, true); this.root.attach(o); if (quiet) { this.lost[i] = { t: 99 }; o.scale.setScalar(NONE); return; } const a = wreckAngle(i) + D.yaw, side = Math.sin(a) + D.x * 0.04 >= 0 ? 1 : -1, x0 = o.position.x, T = 1.75, y = -5; this.lost[i] = { t: 0, T, v: [(side * 31 - x0) / T, (y - o.position.y + 10 * T * T) / T, Math.cos(a) * 3], ax: new Vector3(Math.cos(a), 0.3, -Math.sin(a)).normalize(), side, wet: false };
  }
  /** Is a plate just going into the water? Asked once. */ splash() { for (const f of this.lost) if (f && f.T && f.t >= f.T && !f.wet) { f.wet = true; return f.at; } return null; }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); if (dt > 0) { this._ropes(); this.root.updateWorldMatrix(false, true); } }
  _move(dt) {
    this.t += dt; const { D, t, live } = this; this.jolt.update(dt); const T = this.get('lift'), air = clamp((D.keel - 1.8) / 2, 0, 1); T.position.set(D.x, DECK + D.keel, D.z); T.rotation.y = D.yaw; this.legs = damp(this.legs, this.legsT, 4, dt); this.tip = damp(this.tip, this.tipT, this.tipT ? 4.5 : 3, dt); this.pole = damp(this.pole, this.poleT, 6, dt);
    // On its falls it lags behind and swings; on its feet it dips a little at every step.
    const ax = (D.vx - this.last[0]) / dt, az = (D.vz - this.last[1]) / dt; this.last = [D.vx, D.vz]; const c = Math.cos(D.yaw), s = Math.sin(D.yaw), [rx, rz] = this.tilt; rx.target = clamp((ax * s + az * c) * -0.014, -0.12, 0.12) * air; rz.target = clamp((ax * c - az * s) * 0.014, -0.12, 0.12) * air; rx.update(dt); rz.update(dt); const F = this.get('frame'), walk = this.legs * Math.min(1, Math.hypot(D.vx, D.vz) / 2);
    F.rotation.set(rx.x - this.tip * REAR + noise1(t * 0.4, 3) * 0.02 * air * live, 0, rz.x + noise1(t * 0.37, 9) * 0.02 * air * live + Math.sin(D.gait * 2.4) * 0.02 * walk); F.position.y = this.rest.get('frame').y + this.jolt.x * 0.02 - Math.abs(Math.sin(D.gait * 2.4)) * 0.07 * walk; this.get('cab').rotation.y = this.look - D.yaw; this.get('core').position.y = this.rest.get('core').y - 0.45 * this.pole;
    for (let i = 0; i < 6; i++) { this.off[i] = damp(this.off[i], this.offT[i], this.offT[i] > this.off[i] ? 9 : 3, dt); const o = this.get(WRECK[i]), f = this.lost[i], a = wreckAngle(i); if (f) { if (!f.v) continue; f.t += dt; o.position.x += f.v[0] * dt; f.v[1] -= 20 * dt; o.position.y += f.v[1] * dt; o.position.z += f.v[2] * dt; o.rotateOnWorldAxis(f.ax, 1.5 * dt); if (f.t > f.T) { f.at ??= o.position.clone(); o.scale.setScalar(NONE); f.v = null; } continue; } const k = this.off[i]; o.quaternion.setFromAxisAngle(_v.set(Math.cos(a), 0, -Math.sin(a)), -1.25 * k + noise1(t * 1.3, i * 5) * 0.012 * live - Math.sin(t * 17) * 0.02 * k * live); o.position.copy(this.rest.get(WRECK[i])).add(_v.set(Math.sin(a), -0.5, Math.cos(a)).multiplyScalar(0.9 * k)); }
    for (let i = 0; i < 4; i++) this._leg(i, c, s); this.coatSpin += dt * 0.5 * live; for (let i = 0; i < JUNK; i++) this._junk(i, dt); this.slack = clamp(this.slack, 0, 1);
    this.crab[0] = damp(this.crab[0], clamp(D.x, -19, 19), 2.6, dt); this.crab[1] = damp(this.crab[1], clamp(D.z, -20.4, 25.4), 2.6, dt); this.get('bridge').position.z = this.crab[1]; this.get('trolley').position.x = this.crab[0]; this.whip = damp(this.whip, this.arm ? 1 : 0, this.arm ? 5 : 7, dt);
  }
  /** Two bones from the hip to where the foot stands, the knee up and out; folded, the foot is against the pot with the knee over it. */
  _leg(i, c, s) {
    const n = i + 1, f = this.D.feet[i], a = footAngle(i), leg = this.get(`leg_${n}`), shin = this.get(`shin_${n}`), foot = this.get(FEET[i]), k = this.legs, sx = Math.sin(a), sz = Math.cos(a), dx = f.x - this.D.x, dz = f.z - this.D.z; if (f.gone) { shin.scale.setScalar(NONE); } else shin.scale.setScalar(1);
    // Where the ankle goes, in the frame of the Lift.
    _w.set(dx * c - dz * s, DECK + SOLE - (DECK + this.D.keel) + f.up * 0.7, dx * s + dz * c); _u.set(sx * 3.0, 1.45, sz * 3.0); if (f.gone) _w.set(sx * 3.3, -0.4, sz * 3.3); _w.lerp(_u, 1 - k); _v.set(sx * Math.hypot(HIP[0], HIP[2]), HIP[1], sz * Math.hypot(HIP[0], HIP[2])); _w.sub(_v); const d = clamp(_w.length(), 0.6, L1 + L2 - 0.02), e = _w.normalize(), m = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - m * m));
    /* the knee: square to that line, as far up and out as it goes */ _k.set(sx * 0.5, 1, sz * 0.5); _k.addScaledVector(e, -_k.dot(e)).normalize(); const want = _u.copy(e).multiplyScalar(m).addScaledVector(_k, h); _q.setFromUnitVectors(_v.set(sx * REST[0][0], REST[0][1], sz * REST[0][0]), _k.copy(want).normalize()); leg.quaternion.copy(_q); _k.copy(e).multiplyScalar(d).sub(want).normalize(); _r.setFromUnitVectors(_v.set(sx * REST[1][0], REST[1][1], sz * REST[1][0]), _k); shin.quaternion.copy(_q).invert().multiply(_r); /* folded, the sole lies against the pot */ foot.quaternion.copy(_r).invert().multiply(_q.setFromUnitVectors(UP, _k.set(sx, 0, sz)).slerp(ID, k));
  }
  /** Where a piece sticks to it, in the frame of the foredeck. */
  _slot(q, i, out) { const { D } = this; if (q.mode === 'coat') { const row = i % 2, a = this.coatSpin * (row ? 1 : -1) + (i * Math.PI * 2) / JUNK; return out.set(D.x + Math.sin(a) * (3.5 + 0.3 * row), DECK + D.keel + 0.3 + row * 1.5, D.z + Math.cos(a) * (3.5 + 0.3 * row)); } const a = i * 1.05 + D.yaw; return out.set(D.x + Math.sin(a) * 1.55, DECK + D.keel - 0.5, D.z + Math.cos(a) * 1.55); }
  _junk(i, dt) {
    const q = this.junk[i], o = this.get(`junk_${i + 1}`), there = q.mode !== 'gone'; q.s = damp(q.s, there ? 1 : 0, there ? 14 : 9, dt); if (q.mode === 'face' || q.mode === 'coat') { this._slot(q, i, _v); const d = _w.subVectors(_v, q.p).length(), step = (q.v = Math.min(22, q.v + 40 * dt)) * dt; if (d <= step + 0.02) q.p.copy(_v); else q.p.addScaledVector(_w, step / d); if (d > 1) q.spin += q.w * dt * 2; } else q.v = 0; o.position.copy(q.p); o.rotation.set(q.spin * 0.7, q.spin, i * 0.9); size(o, q.s);
  }
  /** Falls up to the crab; the chain along the deck. */
  _ropes() {
    const A = this.A; for (let i = 0; i < 4; i++) { const o = this.get(`fall_${i + 1}`), a = footAngle(i); A.G.toLocal(_w.setFromMatrixPosition(this.loc[`fall_${i + 1}`].matrixWorld), _w); _v.set(this.crab[0] + Math.sin(a) * 1.1, A.hook + 0.3, this.crab[1] + Math.cos(a) * 1.1).sub(_w); const len = _v.length(); o.position.copy(_w); o.quaternion.setFromUnitVectors(UP, _v.divideScalar(len || 1)); if (this.slack > 0.98) o.scale.setScalar(NONE); else { o.scale.set(1, len, 1); if (this.slack > 0) { /* let go of down there, and wound in */ o.position.addScaledVector(_v, len * this.slack); o.scale.y = Math.max(NONE, len * (1 - this.slack)); } } }
    const m = this.arm ?? this.lastArm, k = this.whip, end = this.get('anchor'); if (!m || k < 0.03) { for (let n = 1; n <= LINKS; n++) this.get(`chain_${n}`).scale.setScalar(NONE); end.scale.setScalar(NONE); return; } this.lastArm = m; const ux = Math.sin(m.a), uz = Math.cos(m.a), len = m.r0 + (m.len - m.r0) * k, P = [[0, m.y0], [m.r0, m.y]], N = LINKS - 2; for (let j = 0; j <= N; j++) P.push([m.r0 + ((len - m.r0) * (j + 1)) / (N + 1), m.y]);
    for (let n = 1; n <= LINKS; n++) { const [r, y] = P[n - 1], [r1, y1] = P[n], o = this.get(`chain_${n}`), L = Math.hypot(r1 - r, y1 - y) || 0.01; o.position.set(m.x + ux * r, y, m.z + uz * r); o.quaternion.setFromUnitVectors(FWD, _v.set((ux * (r1 - r)) / L, (y1 - y) / L, (uz * (r1 - r)) / L)); o.scale.set(1, 1, L / LINK); } end.position.set(m.x + ux * len, m.y + 0.25, m.z + uz * len); end.quaternion.setFromAxisAngle(UP, m.a); end.scale.setScalar(1);
  }
}
/** Directions of thigh and shin at rest, across and up. */ const REST = [[(Math.hypot(KNEE[0], KNEE[2]) - Math.hypot(HIP[0], HIP[2])) / L1, (KNEE[1] - HIP[1]) / L1], [(Math.hypot(ANK[0], ANK[2]) - Math.hypot(KNEE[0], KNEE[2])) / L2, (ANK[1] - KNEE[1]) / L2]];
