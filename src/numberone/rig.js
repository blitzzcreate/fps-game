// Number One's body: the chocks that hold the roof, the rail with the shearer behind its cowl, two booms, three lamps, the bell, the pumps, and the blocks of salt it leaves lying about.
// Owns every joint and turns a few inputs (where a boom wants its head, where the shearer runs, what a lamp looks at) into joint transforms. The skeleton is rig.json; the art is numberone/numberone.glb or a box stand-in.
// The root is a child of the district `face`: floor at y 0.4, it looks towards +Z.
import { Group, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, noise1 } from '../core/math.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const PUMPS = ['pump_1', 'pump_2', 'pump_3'], SIDES = ['l', 'r'], /** What can be shot on the booms. */ HOUSINGS = ['slew_l', 'knuckle_l', 'slew_r', 'knuckle_r'], COWLS = [1, 2, 3, 4, 5, 6], /** How many blocks can lie about at once. */ BLOCKS = 8;
export const jointAt = (n) => RIG.joints[n].at;
/** Where the booms are hinged; pushed together and run out (slew to knuckle); knuckle to the picks; how far the shearer runs. */ export const SLEW = { l: new Vector3(-9, 5.6, -31.3), r: new Vector3(9, 5.6, -31.3) }, LMIN = 7.6, LMAX = 36.4, TIP = 3.4, RAIL = 17.6;
const STAGES = [1, 2, 3, 4], _d = new Vector3(), _k = new Vector3(), _v = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qy = new Quaternion(), _qx = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

/** One boom. p: where the picks are (frame of the face), a: which way the head points; p runs after `goal` and a after `aim` unless a script holds them (`own`). */
class Boom {
  constructor(s) { this.s = s; this.q = s === 'l' ? -1 : 1; this.p = new Vector3(); this.goal = new Vector3(); this.vel = new Vector3(); this.a = new Vector3(); this.aim = new Vector3(); this.k = new Vector3(); this.reset(); }
  reset() { this.dead = this.own = false; this.limp = this.shake = this.spin = this.spinT = this.turn = 0; this.home(); this.p.copy(this.goal); this.a.copy(this.aim).normalize(); this.vel.set(0, 0, 0); }
  /** Folded in front of the machine, over the player's head. */
  home() { this.goal.set(this.q * 3, 6.2, -23.8); this.aim.set(-this.q * 0.2, -0.6, 0.77).normalize(); this.max = 10; this.spinT = 1.5; }
  /** Send the head somewhere, pointing along (x, y, z). */
  send(x, y, z, ax, ay, az, max = 26) { this.goal.set(x, y, z); this.aim.set(ax, ay, az).normalize(); this.max = max; }
}

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.P = ctx.convoy.get('face'); this.root = new Group(); this.root.name = 'numberone'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.t = 0;
    /** The shearer on its rail: x, where to, m/s. */ this.shearer = { x: 0, goal: 0, max: 5, v: 0 }; /** Turning of the drum, rad/s. */ this.drumV = 0; this.drumT = 0; this.drumA = 0;
    /** The rows of chocks step, one after the other; the whole machine is knocked about. */ this.step = { a: new Spring(60, 11), b: new Spring(60, 11) }; this.jolt = new Spring(120, 8); this.bell = new Spring(46, 1.5); this.spout = new Spring(70, 9);
    this.booms = { l: new Boom('l'), r: new Boom('r') }; /** Shells over the housings: 0 shut, 1 open. */ this.cover = Object.fromEntries(HOUSINGS.map((k) => [k, new Spring(80, 11)])); /** The cowl, piece by piece: 0 up, 1 dropped into its slot. */ this.cowl = COWLS.map(() => new Spring(30, 7));
    this.pumps = Object.fromEntries(PUMPS.map((k) => [k, { lid: new Spring(60, 10), v: 0, vT: 0, a: 0, broken: false }]));
  }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); this.skinned = this.ctx.headless ? [] : toSkinned(this.root).skinned; this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('numberone', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) this.rest.set(name, this.nodes.get(name).position.clone());
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator or joint. A pump answers with its works, the drum with its face. */
  at(name, out = new Vector3()) { const n = name.startsWith('pump_') ? `works${name.slice(4)}` : name === 'drum' ? 'drum_c' : name; return out.setFromMatrixPosition((this.loc[n] ?? this.nodes.get(n)).matrixWorld); }
  /** The same in the frame of the face. */
  here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }

  reset() {
    for (const [name, r] of this.rest) { if (name === 'numberone') continue; const o = this.get(name); o.position.copy(r); o.quaternion.identity(); o.scale.set(1, 1, 1); }
    for (const s of [this.step.a, this.step.b, this.jolt, this.bell, this.spout, ...Object.values(this.cover), ...this.cowl]) s.reset(); Object.assign(this.shearer, { x: 0, goal: 0, max: 5, v: 0 }); this.drumV = this.drumT = 0; this.drop = 0;
    for (const h of Object.values(this.booms)) h.reset(); for (const p of Object.values(this.pumps)) { p.lid.reset(); p.v = p.vT = 0; p.broken = false; } for (let i = 1; i <= BLOCKS; i++) this.block(i, false); this.update(1e-4);
  }
  /** A block of salt lies at a place (its middle), or is gone. */
  block(i, on, x = 0, y = 0, z = 0, turn = 0) { const o = this.get(`block_${i}`); o.visible = on; o.scale.setScalar(on ? 1 : 1e-3); if (on) { o.position.set(x, y, z); o.rotation.set(0, turn, 0); } else o.position.copy(this.rest.get(`block_${i}`)); }
  /** A pump is scrap: its lid gone, its works on the floor. */
  smash(k) { const p = this.pumps[k], n = k.slice(-1); p.broken = true; p.v = p.vT = 0; this.get(`pcov_${n}`).scale.setScalar(1e-3); const r = this.get(`prot_${n}`); r.rotation.set(0.35, 0.6, 0.5); r.position.y = this.rest.get(`prot_${n}`).y - 0.35; this.get(k).scale.set(1.06, 0.62, 1.06); }

  update(dt) { if (dt > 0) this._move(dt); this.root.updateWorldMatrix(true, true); }
  _move(dt) {
    this.t += dt; const { t } = this, y0 = (n) => this.rest.get(n).y; for (const s of [this.step.a, this.step.b, this.jolt, this.bell, this.spout, ...this.cowl]) s.update(dt); for (const k in this.cover) this.cover[k].update(dt);
    // The chocks walk; when it dies they sink a hand's breadth (drop) and hold.
    this.get('chocks_a').position.y = y0('chocks_a') - this.step.a.x * 0.14 - this.drop * 0.1; this.get('chocks_b').position.y = y0('chocks_b') - this.step.b.x * 0.14 - this.drop * 0.1; this.get('chocks_a').position.z = this.rest.get('chocks_a').z + this.step.a.x * 0.1; this.get('chocks_b').position.z = this.rest.get('chocks_b').z + this.step.b.x * 0.1;
    COWLS.forEach((i, k) => { const o = this.get(`cowl_${i}`), c = this.cowl[k].x; o.position.y = y0(`cowl_${i}`) - c * 2.35; o.rotation.x = Math.sin(clamp(c, 0, 1) * Math.PI) * 0.22; });
    const S = this.shearer, want = clamp((S.goal - S.x) * 4, -S.max, S.max); S.v = damp(S.v, want, 5, dt); S.x = clamp(S.x + S.v * dt, -19.4, 19.4); const sh = this.get('shearer'); sh.position.x = S.x; sh.position.y = y0('shearer') + this.jolt.x * 0.06 + Math.sin(t * 47) * 0.006 * Math.min(1, Math.abs(this.drumV)); this.get('spout').rotation.x = this.spout.x;
    this.drumV = damp(this.drumV, this.drumT, 1.5, dt); this.drumA += this.drumV * dt; this.get('drum').rotation.z = this.drumA; this.get('bell').rotation.z = this.bell.x; this.get('crown').position.z = this.rest.get('crown').z + this.jolt.x * 0.05;
    for (const k of PUMPS) { const p = this.pumps[k], n = k.slice(-1); p.lid.update(dt); if (p.broken) continue; p.v = damp(p.v, p.vT, 1.5, dt); p.a += p.v * dt; this.get(`prot_${n}`).rotation.x = p.a; this.get(`pcov_${n}`).rotation.x = -p.lid.x * 1.25; this.get(k).position.x = this.rest.get(k).x + Math.sin(t * 53 + p.a) * 0.004 * Math.min(1, p.v / 5); }
    for (const s of SIDES) this._boom(this.booms[s], dt);
    for (const s of SIDES) { const a = this.cover[`slew_${s}`].x, b = this.cover[`knuckle_${s}`].x; for (const [c, q] of [['a', -1], ['b', 1]]) { this.get(`scov_${s}_${c}`).rotation.y = q * a * 1.9; this.get(`kcov_${s}_${c}`).rotation.y = q * b * 1.7; } }
  }
  /** A boom: the picks go to their goal, the knuckle follows from where the head points, the arm runs out to the knuckle. */
  _boom(h, dt) {
    if (h.limp > 0) { h.goal.set(h.q * (8.4 + noise1(this.t * 0.2, h.q + 4) * 0.4), 1.5, -22.6 + noise1(this.t * 0.17, h.q + 9) * 0.3); h.aim.set(0, -0.95, 0.3).normalize(); h.max = 5; h.spinT = 0; }
    if (!h.own) { _v.subVectors(h.goal, h.p); const d = _v.length(), want = Math.min(h.max, d * 5); if (d > 1e-4) _v.multiplyScalar(want / d); h.vel.lerp(_v, 1 - Math.exp(-9 * dt)); h.p.addScaledVector(h.vel, dt); } else h.vel.set(0, 0, 0);
    h.a.lerp(h.aim, 1 - Math.exp(-7 * dt)).normalize(); h.shake = damp(h.shake, 0, 5, dt); h.spin = damp(h.spin, h.spinT, 4, dt); h.turn += h.spin * dt * 4; const j = Math.sin(this.t * 67) * 0.05 * h.shake, S = SLEW[h.s], { s } = h;
    _k.copy(h.p).addScaledVector(h.a, -TIP); _k.y += j; _d.subVectors(_k, S); let L = _d.length(); if (L < 1e-3) _d.set(0, 0, 1); _d.normalize(); L = clamp(L, LMIN, LMAX); h.k.copy(S).addScaledVector(_d, L);
    _qy.setFromAxisAngle(Y, Math.atan2(_d.x, _d.z)); _qx.setFromAxisAngle(X, -Math.asin(clamp(_d.y, -1, 1))); this.get(`slew_${s}`).quaternion.copy(_qy); this.get(`arm_${s}`).quaternion.copy(_qx); const out = L - LMIN; for (const i of STAGES) this.get(`s${i}_${s}`).position.z = (out * i) / 4; const kn = this.get(`knuckle_${s}`); kn.position.set(0, 0, L);
    _v.copy(h.p).sub(h.k).normalize(); _qa.setFromUnitVectors(Z, _v); kn.quaternion.copy(_q.copy(_qy).multiply(_qx).invert().multiply(_qa)); this.get(`head_${s}`).rotation.z = h.turn;
  }
}
