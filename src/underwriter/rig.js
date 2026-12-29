// The Underwriter's body: the mast, the beam on its knife edge, two rods with two pans, the lantern on its chain with the seal under it, the leaves of the four belly doors, and the blocks of ballast it leaves lying about.
// It is a balance and moves like one: the beam is slow to start and slow to stop, the pans hang and swing after it, and what goes down on one side comes up on the other. Scripts say where the beam should look, how far it should dip and where a pan should be;
// this turns that into joints. The skeleton is rig.json; the art is underwriter/underwriter.glb or a box stand-in. The root is a child of the section `bow`: deck at y 0.4, it looks towards +Z.
import { Group, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, noise1, wrapPi } from '../core/math.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const SIDES = ['l', 'r'], LINKS = ['link_l1', 'link_l2', 'link_r1', 'link_r2'], DOORS = ['door_1', 'door_2', 'door_3', 'door_4'], /** How many blocks can lie about at once. */ BLOCKS = 8;
export const jointAt = (n) => RIG.joints[n].at;
/** The knife edge; half the beam; how far each end can be run out; rod from the beam to the yoke when it hangs at rest; tray to yoke, bare hook to yoke. */ export const PIVOT = new Vector3(0, 19.4, -4), ARM = 10.6, OUT = 14, ROD = 10.5, YOKE = 2.9, HOOK = 0.55;
/** Where the lantern hangs, and where it comes down to in the last phase. */ export const HOME = new Vector3(0, 16.6, -4), DOWN = new Vector3(0, 3.2, -21.5);
/** Out of the hull at a door on the right. */ export const NORMAL = [0.6435, -0.7652];
const _v = new Vector3(), _d = new Vector3(), _e = new Vector3(), _q = new Quaternion(), _y = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

/** One side of the balance. p: the underside of what hangs there (tray, or the bare hook once the pan is gone), frame of the bow. It hangs from its end of the beam and swings; send() pulls it somewhere; `own`: a script holds it. */
class Arm {
  constructor(s) { this.s = s; this.q = s === 'l' ? -1 : 1; this.p = new Vector3(); this.vel = new Vector3(); this.goal = new Vector3(); this.end = new Vector3(); this.last = new Vector3(); this.up = new Vector3(0, 1, 0); this.fly = { on: false, p: new Vector3(), v: new Vector3(), t: 0 }; this.reset(); }
  reset() { this.own = this.bare = this.lying = false; this.sent = false; this.k = 40; this.max = 26; this.skew = 0; this.vel.set(0, 0, 0); this.up.set(0, 1, 0); this.fly.on = false; this.fly.t = 0; this.fresh = true; }
  get lift() { return this.bare ? HOOK : YOKE; }
  /** Let it hang. */ home() { this.sent = this.own = this.lying = false; }
  /** Pull it to a place, m/s at most. */ send(x, y, z, max = 26, k = 40) { this.goal.set(x, y, z); this.sent = true; this.max = max; this.k = k; }
}

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.P = ctx.convoy.get('bow'); this.root = new Group(); this.root.name = 'underwriter'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0;
    /** The beam: which way it lies (radians about Y, 0: across the ship), how far it dips (radians, right side down), how far its ends are run out (0..1). `goal` is where they are going. */
    this.slew = { x: 0, v: 0, goal: 0, max: 0.9 }; this.tilt = { x: 0, v: 0, goal: 0 }; this.slide = new Spring(5, 4); /** Knocks that go through the whole thing. */ this.jolt = new Spring(120, 8);
    this.arms = { l: new Arm('l'), r: new Arm('r') }; /** Sleeves over the links: 0 shut, 1 up. */ this.cover = Object.fromEntries(LINKS.map((k) => [k, new Spring(80, 11)])); /** Leaves of the belly doors. */ this.leaf = Object.fromEntries(DOORS.map((k) => [k, new Spring(60, 9)]));
    this.head = { p: HOME.clone(), goal: HOME.clone(), v: new Vector3(), max: 6, yaw: 0, look: 0 }; /** Shutter of the lantern, how far the lantern is lifted off the seal, how far the seal is turned to the front. */ this.shutter = new Spring(26, 7); this.hood = new Spring(30, 7); this.seal = new Spring(34, 6);
    /** How lively it hangs: 1 in a fight, less while it waits, 0 when it has come to rest. */ this.sway = 1;
  }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); this.skinned = this.ctx.headless ? [] : toSkinned(this.root).skinned; this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('underwriter', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) this.rest.set(name, this.nodes.get(name).position.clone());
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator or joint. `seal` answers with its face. */
  at(name, out = new Vector3()) { const o = this.loc[name === 'seal' ? 'seal_c' : name] ?? this.nodes.get(name); return o ? out.setFromMatrixPosition(o.matrixWorld) : out.copy(this.P.position); }
  /** The same in the frame of the bow. */
  here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'underwriter') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    Object.assign(this.slew, { x: 0, v: 0, goal: 0, max: 0.9 }); Object.assign(this.tilt, { x: 0, v: 0, goal: 0 }); for (const s of [this.slide, this.jolt, this.shutter, this.hood, this.seal, ...Object.values(this.cover), ...Object.values(this.leaf)]) s.reset();
    for (const a of Object.values(this.arms)) a.reset(); Object.assign(this.head, { yaw: 0, look: 0, max: 6 }); this.head.p.copy(HOME); this.head.goal.copy(HOME); this.head.v.set(0, 0, 0); this.sway = 1; for (let i = 1; i <= BLOCKS; i++) this.block(i, false); this.update(1e-4);
  }
  /** A block of ballast lies at a place (its middle), or is gone. */
  block(i, on, x = 0, y = 0, z = 0, turn = 0) { const o = this.get(`block_${i}`); o.visible = on; o.scale.setScalar(on ? 1 : 1e-3); if (on) { o.position.set(x, y, z); o.rotation.set(0, turn, 0); } else o.position.copy(this.rest.get(`block_${i}`)); }
  /** A link has parted. */ part(k) { this.get(k).scale.setScalar(1e-3); this.get(`lcov_${k.slice(5)}`).scale.setScalar(1e-3); this.arms[k[5]].skew = k[6] === '1' ? 0.3 : -0.3; }
  /** Both have: the pan flies off over the side, and the hook that is left springs up. quiet: it has been gone for a while. */
  lose(s, quiet = false) { const a = this.arms[s], f = a.fly; if (a.bare) return; a.bare = true; a.skew = 0; f.on = !quiet; f.t = 0; f.p.copy(a.p); f.v.set(a.q * 13, 17, 2.5); a.p.y += YOKE - HOOK; a.home(); if (quiet) a.fresh = true; this.get(`pan_${s}`).scale.setScalar(quiet ? 1e-3 : 1); }
  /** The leaves of a door are gone. */ tear(k) { for (const e of 'ab') this.get(`dleaf_${k.slice(5)}_${e}`).scale.setScalar(1e-3); this.leaf[k].reset(1); }
  /** Turn the beam so that the end of side s looks at a place. */
  face(s, x, z, max = 1.4) { const q = this.arms[s].q, a = Math.atan2(-q * (z - PIVOT.z), q * (x - PIVOT.x)); this.slew.goal = this.slew.x + wrapPi(a - this.slew.x); this.slew.max = max; }
  /** Back across the ship, the short way. */ square(max = 0.7) { this.slew.goal = this.slew.x + wrapPi(-this.slew.x); this.slew.max = max; }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); }
  _move(dt) {
    this.t += dt; const { t, slew: S, tilt: T, sway } = this; for (const s of [this.slide, this.jolt, this.shutter, this.hood, this.seal]) s.update(dt); for (const k in this.cover) this.cover[k].update(dt); for (const k in this.leaf) this.leaf[k].update(dt);
    // The beam: a great deal of mass far out, so it takes its time both ways.
    { const want = clamp((S.goal - S.x) * 2.2, -S.max, S.max); S.v = damp(S.v, want, 3.2, dt); S.x += S.v * dt; } T.v += ((T.goal + noise1(t * 0.13, 3) * 0.035 * sway - T.x) * 7 - T.v * 1.5) * dt; T.x = clamp(T.x + T.v * dt, -0.62, 0.62);
    const a = S.x + noise1(t * 0.09, 5) * 0.05 * sway, th = T.x + this.jolt.x * 0.012, R = ARM + OUT * this.slide.x, ca = Math.cos(a), sa = Math.sin(a); this.get('slew').rotation.y = a; this.get('beam').rotation.z = -th;
    for (const s of SIDES) { const A = this.arms[s], x = A.q * R * Math.cos(th); this.get(`tongue_${s}`).position.x = A.q * R; A.end.set(PIVOT.x + x * ca, PIVOT.y - A.q * R * Math.sin(th) - 0.45, PIVOT.z - x * sa); this._arm(A, a, dt); }
    for (const k of LINKS) this.get(`lcov_${k.slice(5)}`).position.y = this.rest.get(`lcov_${k.slice(5)}`).y + this.cover[k].x * 0.95;
    // The lantern on its chain, and the trolley that carries it along the jib.
    const H = this.head, h = this.get('head'), hang = this.rest.get('hood'); _d.subVectors(H.goal, H.p); const far = _d.length(), v = Math.min(H.max, far * 2.4); if (far > 1e-4) _d.multiplyScalar(v / far); H.v.lerp(_d, 1 - Math.exp(-4 * dt)); H.p.addScaledVector(H.v, dt); H.yaw = damp(H.yaw, H.look, 4, dt);
    h.position.set(H.p.x + Math.sin(t * 0.9) * 0.05 * sway, H.p.y + this.jolt.x * 0.03, H.p.z + noise1(t * 0.3, 9) * 0.08 * sway); h.rotation.set(H.v.z * -0.03 + Math.sin(t * 1.3) * 0.008 * sway, H.yaw, Math.sin(t * 0.9 + 0.6) * 0.012 * sway); const up = this.hood.x * 1.5; this.get('hood').position.y = hang.y + up; this.get('shut_a').rotation.y = this.shutter.x * 1.35; this.get('shut_b').rotation.y = -this.shutter.x * 1.35;
    const e = this.seal.x, sl = this.get('seal'); sl.position.y = this.rest.get('seal').y + e * 0.8; sl.position.z = e * 0.55; sl.rotation.x = -1.3 * e; this.get('trolley').position.z = H.p.z; const c = this.get('chain'); c.position.set(0, 21.6, H.p.z); c.scale.y = Math.max(0.2, 21.6 - (H.p.y + up + 1.45));
    for (const k of DOORS) { const n = k.slice(5), s = Math.sign(jointAt(k)[0]), o = clamp(this.leaf[k].x, -0.05, 1.1) * 1.95; this.get(`dleaf_${n}_a`).rotation.z = -s * o; this.get(`dleaf_${n}_b`).rotation.z = s * o * 1.4; /* the upper one folds right back, or it would hang in front of what is to be shot */ }
  }
  /** What hangs from an end of the beam: rod, yoke, links, pan. */
  _arm(A, a, dt) {
    const { s, p, vel, end } = A, L = A.lift; if (A.fresh) { p.set(end.x, end.y + 0.45 - ROD - L, end.z); A.last.copy(p); vel.set(0, 0, 0); A.fresh = false; }
    if (A.own) { if (dt > 1e-3) vel.subVectors(p, A.last).divideScalar(dt).clampLength(0, 18); }
    else {
      // Left alone it is a pendulum: it comes late, and goes on when the beam has stopped. Up and down the rod is stiff.
      if (!A.sent) { _v.set(end.x, end.y + 0.45 - ROD - L, end.z); const k = 5.2, c = 0.85; vel.x += ((_v.x - p.x) * k - vel.x * c) * dt; vel.z += ((_v.z - p.z) * k - vel.z * c) * dt; vel.y += ((_v.y - p.y) * 30 - vel.y * 7) * dt; }
      else { _v.subVectors(A.goal, p); const d = _v.length(), w = Math.min(A.max, d * 5); if (d > 1e-4) _v.multiplyScalar(w / d); vel.lerp(_v, 1 - Math.exp(-(A.k / 5) * dt)); }
      vel.clampLength(0, 40); p.addScaledVector(vel, dt);
    }
    A.last.copy(p); const lean = A.lying ? 0 : 0.8; _d.set(p.x, p.y + L, p.z); _d.subVectors(end, _d).normalize(); _e.set(_d.x * lean, 1 - lean + _d.y * lean, _d.z * lean).normalize(); A.up.lerp(_e, 1 - Math.exp(-8 * dt)).normalize();
    _y.setFromAxisAngle(Y, a); _q.setFromUnitVectors(Y, A.up).multiply(_y); const yoke = this.get(`yoke_${s}`), rod = this.get(`rod_${s}`), pan = this.get(`pan_${s}`); yoke.position.copy(p).addScaledVector(A.up, L); yoke.quaternion.copy(_q);
    _d.subVectors(end, yoke.position); const len = Math.max(0.3, _d.length()); rod.position.copy(end); rod.quaternion.setFromUnitVectors(Y, _d.divideScalar(len)); rod.scale.set(1, len, 1);
    if (!A.bare) { pan.quaternion.copy(_q); if (A.skew) { pan.quaternion.multiply(_y.setFromAxisAngle(X, A.lying ? 0 : A.skew)); _v.set(0, -L, 0).applyQuaternion(pan.quaternion); pan.position.copy(yoke.position).add(_v); } else pan.position.copy(p); }
    else if (A.fly.on) { const f = A.fly; f.t += dt; f.v.y -= 20 * dt; f.p.addScaledVector(f.v, dt); pan.position.copy(f.p); pan.quaternion.setFromAxisAngle(_e.set(0.3, 0.2, -A.q).normalize(), f.t * 2.2); if (f.p.y < -120) { f.on = false; pan.scale.setScalar(1e-3); } }
  }
}
