// The Paymaster's body: a vault on four legs that plant their feet and step when the vault has moved on. Owns every joint and turns a few inputs (where it stands, which way it faces,
// how the vault leans, what a foreleg reaches for) into joint transforms. The skeleton is rig.json; the art is boss/paymaster.glb or a box stand-in.
// The root is a child of the section `square`. Feet are kept in the frame of the section, so a planted foot does not slide.
import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { toSkinned } from '../core/geometry.js';
import { Spring, clamp, damp, lerp, noise1, wrapPi } from '../core/math.js';
import { EAVES, FLOOR, ROOF } from './arena.js';
import { buildStandIn } from './standin.js';

export { RIG };
export const LEGS = ['fl', 'fr', 'hl', 'hr'], SEALS = ['l', 'r', 'top'], RIVETS = [1, 2, 3, 4];
export const jointAt = (n) => RIG.joints[n].at;
/** Thigh, shin, and how far the shin telescopes. */ const L1 = 1.7, L2 = 1.75, STRETCH = 1.25, ANKLE = 0.42;
const UP = new Vector3(0, 1, 0), _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _p = new Vector3(), _k = new Vector3(), _n = new Vector3(), _t = new Vector3(), _m = new Matrix4(), _r = new Matrix4(), _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion();
/** Rotation that takes the rest direction and the rest normal of a bone to new ones. */
function aim(rest, dir, normal, out) { _t.crossVectors(dir, normal); _r.makeBasis(dir, normal, _t); return out.setFromRotationMatrix(_r).multiply(rest); }

export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.P = ctx.convoy.get('square'); this.root = new Group(); this.root.name = 'paymaster'; this.nodes = new Map(); this.loc = {}; this.rest = new Map(); this.detached = new Set(); this.t = 0;
    /** Where it stands (frame of the section; y is the ground under it), and which way it faces (0 looks along -z). */ this.pos = new Vector3(0, FLOOR, 0); this.yaw = 0; this.vel = new Vector3();
    /** The vault: metres up or down from its rest height, nose up, lean, twist. */ this.lift = new Spring(60, 11); this.pitch = new Spring(55, 9); this.roll = new Spring(45, 8);
    /** Door 0 shut .. 1 wide open; hatch; how fast wheel and drum turn, rad/s. */ this.door = new Spring(40, 6); this.hatch = new Spring(90, 10); this.wheel = 0; this.wheelV = 0; this.drum = 0; this.drumV = 0; this.cap = Object.fromEntries(LEGS.map((k) => [k, new Spring(90, 10)]));
    /** What the guns point at (world), or null: ahead. */ this.aimAt = { l: null, r: null }; this.gun = { l: { yaw: 0, pitch: 0, kick: 0 }, r: { yaw: 0, pitch: 0, kick: 0 } };
    this.feet = LEGS.map((k, i) => { const [x, , z] = jointAt(`foot_${k}`); return { k, i, home: new Vector3(x, 0, z), p: new Vector3(), a: new Vector3(), b: new Vector3(), t: 1, T: 0.4, lift: 0.5, swing: false, /** The body puts this foot where it wants (climb, death). */ own: false, /** Something to reach for: a point in the section, or null. */ hand: null, limp: 0 }; });
    /** Feet find their own places. */ this.auto = true; /** Lame legs drag instead of lifting. */ this.lame = false; /** Called when a foot comes down: (foot, weight). */ this.onStep = () => {};
  }
  build(scene) {
    if (scene) { this.model = true; for (const c of [...scene.children]) this.root.add(c); } else buildStandIn(this.root, RIG, this.ctx.headless);
    this.root.updateMatrixWorld(true); this.spare = {}; this.root.traverse((o) => { if (/^(TUB|HEAP|SCRIP|TOKEN)$/.test(o.name)) this.spare[o.name] = o; }); for (const k in this.spare) this.spare[k].removeFromParent(); this.skinned = this.ctx.headless ? [] : toSkinned(this.root).skinned;
    this.root.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); }); this.nodes.set('paymaster', this.root);
    // A joint missing from the art still exists as an empty node, so animation and hit volumes always work.
    for (const [name, j] of Object.entries(RIG.joints)) if (!this.nodes.has(name)) { const o = new Object3D(), a = jointAt(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); this.nodes.get(j.parent).add(o); this.nodes.set(name, o); }
    for (const name of Object.keys(RIG.joints)) { const o = this.nodes.get(name); this.rest.set(name, { parent: o.parent, pos: o.position.clone() }); }
    for (const [name, l] of Object.entries(RIG.locators)) { const o = new Object3D(), a = jointAt(l.joint); o.name = `loc_${name}`; o.position.set(l.at[0] - a[0], l.at[1] - a[1], l.at[2] - a[2]); this.nodes.get(l.joint).add(o); this.loc[name] = o; }
    // Bones at rest, for the solver.
    this.bones = Object.fromEntries(LEGS.map((k) => { const at = (n) => new Vector3(...jointAt(`${n}_${k}`)), hip = at('hip'), knee = at('knee'), ank = at('foot'), t = knee.clone().sub(hip).normalize(), s = ank.clone().sub(knee).normalize(), n = t.clone().cross(s).normalize(), inv = (d) => { const m = new Matrix4().makeBasis(d, n, new Vector3().crossVectors(d, n)); return new Quaternion().setFromRotationMatrix(m).invert(); }; return [k, { hip: hip.sub(new Vector3(...jointAt('body'))), t: inv(t), s: inv(s), sd: s, tele: ank.clone().sub(knee), pole: k[0] === 'f' ? -1 : 1 }]; }));
    this.P.object3D.add(this.root); this.reset(); return this;
  }
  get(name) { return this.nodes.get(name); }
  /** World position of a locator or joint. */
  at(name, out = new Vector3()) { return out.setFromMatrixPosition((this.loc[name] ?? this.nodes.get(name)).matrixWorld); }
  /** The same in the frame of the section. */
  here(name, out = new Vector3()) { return this.P.toLocal(this.at(name, out), out); }
  show(on) { this.root.visible = on; }
  detach(name, into) { const o = this.get(name); if (this.detached.has(name)) return o; o.updateWorldMatrix(true, true); into.attach(o); this.detached.add(name); return o; }
  isDetached(name) { return this.detached.has(name); }
  /** Unit vector it faces along. */ facing(out = {}) { out.x = -Math.sin(this.yaw); out.z = -Math.cos(this.yaw); return out; }
  /** A point given in the frame of the vault (x right, -z ahead) as x, z in the section. */ spot(x, z, out = new Vector3()) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(this.pos.x + x * c + z * s, this.pos.y, this.pos.z - x * s + z * c); }

  /** Stand here at once, feet under the hips. */
  place(x, y, z, yaw = this.yaw) { this.pos.set(x, y, z); this.yaw = yaw; this.vel.set(0, 0, 0); for (const f of this.feet) { this._home(f, 0, f.p); f.swing = false; f.t = 1; f.hand = null; f.own = false; } }
  reset() {
    for (const [name, r] of this.rest) { if (name === 'paymaster') continue; const o = this.get(name); if (o.parent !== r.parent) r.parent.add(o); o.position.copy(r.pos); o.quaternion.identity(); o.scale.set(1, 1, 1); } this.detached.clear();
    for (const s of [this.lift, this.pitch, this.roll, this.door, this.hatch, ...Object.values(this.cap)]) s.reset(); this.wheel = this.wheelV = this.drum = this.drumV = 0; for (const s of ['l', 'r']) { this.aimAt[s] = null; Object.assign(this.gun[s], { yaw: 0, pitch: 0, kick: 0 }); }
    this.auto = true; this.lame = false; for (const f of this.feet) { f.limp = 0; f.own = false; f.hand = null; }
  }
  /** Where a foot wants to be, `lead` seconds ahead of the vault. */
  _home(f, lead, out) { this.spot(f.home.x, f.home.z, out); out.x += this.vel.x * lead; out.z += this.vel.z * lead; if (this.pos.y > FLOOR + 1.8) { const s = this.pos.x < 0 ? -1 : 1; out.x = s * clamp(out.x * s, EAVES.in + 0.35, EAVES.out - 0.45); } return out; }
  /** Lift a foot and put it down at a point of the section. */
  step(f, to, T = 0.4, lift = 0.5) { f.a.copy(f.p); f.b.copy(to); f.t = 0; f.T = T; f.lift = lift; f.swing = true; f.hand = null; }
  foot(k) { return this.feet[LEGS.indexOf(k)]; }

  update(dt) { if (dt > 0) this._move(dt); this.finish(); }
  _gait(dt) {
    const speed = Math.hypot(this.vel.x, this.vel.z), T = clamp(0.44 - speed * 0.026, 0.15, 0.44), lead = clamp(speed * 0.09, 0.12, 0.2), thr = speed < 0.2 ? 0.22 : clamp(0.28 + speed * 0.09, 0.3, 0.95); let up = 0; for (const f of this.feet) if (f.swing || f.hand) up |= 1 << f.i;
    const DIAG = [0b1001, 0b0110, 0b0110, 0b1001]; let best = null, worst = 0;
    for (const f of this.feet) {
      if (f.own || f.hand) continue; if (f.swing) { if (f.t < 0.7) this._home(f, lead + (1 - f.t) * f.T * 0.6, f.b); continue; }
      const e = this._home(f, lead, _v).distanceTo(f.p); if (e > 1.75) { this.step(f, _v, T * 0.7, 0.4); up |= 1 << f.i; continue; } if (e > thr && e > worst && !(up & ~DIAG[f.i])) { worst = e; best = f; }
    }
    if (best) this.step(best, this._home(best, lead + T * 0.6, _v), T, this.lame ? 0.14 : clamp(0.32 + worst * 0.3, 0.35, 0.75));
  }
  _move(dt) {
    this.t += dt; const { t } = this, n = (f, k) => noise1(t * f, k); if (this.auto) this._gait(dt);
    for (const f of this.feet) {
      if (f.hand) { f.p.lerp(f.hand, 1 - Math.exp(-11 * dt)); f.swing = false; continue; }
      if (f.swing) { f.t = Math.min(1, f.t + dt / f.T); const u = f.t, e = u * u * (3 - 2 * u); f.p.lerpVectors(f.a, f.b, e); f.p.y += Math.sin(Math.PI * Math.pow(u, 0.85)) * f.lift; /* comes down hard */ if (f.t >= 1) { f.swing = false; f.p.copy(f.b); this.roll.kick(f.home.x > 0 ? -0.05 : 0.05); this.pitch.kick(f.home.z < 0 ? -0.04 : 0.04); this.lift.kick(-0.22); this.onStep(f, clamp(0.5 + f.lift * 0.5, 0.4, 1)); } }
    }
    for (const s of [this.lift, this.pitch, this.roll, this.door, this.hatch, ...Object.values(this.cap)]) s.update(dt); this.wheel += this.wheelV * dt; this.drum += this.drumV * dt;

    this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0); const B = this.get('body'), r = this.rest.get('body').pos, run = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 3);
    // The vault swings after its feet: towards the side that carries it.
    let sx = 0, sz = 0; for (const f of this.feet) if (f.swing) { sx -= Math.sign(f.home.x) * Math.sin(Math.PI * f.t) * 0.09; sz -= Math.sign(f.home.z) * Math.sin(Math.PI * f.t) * 0.06; } this.sx = damp(this.sx ?? 0, sx, 9, dt); this.sz = damp(this.sz ?? 0, sz, 9, dt);
    B.position.set(r.x + this.sx, r.y + this.lift.x + n(0.35, 5) * 0.012, r.z + this.sz); B.rotation.set(this.pitch.x + n(0.4, 3) * 0.004, n(0.3, 9) * 0.006, this.roll.x - this.sx * 0.35 + n(0.45, 6) * 0.004 * (1 + run));
    if (!this.isDetached('door')) this.get('door').rotation.y = clamp(this.door.x, -0.02, 1.9); if (!this.isDetached('wheel')) this.get('wheel').rotation.z = this.wheel; this.get('hatch').rotation.x = -this.hatch.x * 1.3; this.get('drum').rotation.x = this.drum;
    this.root.updateWorldMatrix(true, true); this._legs(); this._guns(dt);
  }
  _legs() {
    const B = this.get('body'); _m.copy(B.matrix).invert(); _q3.copy(B.quaternion).invert(); const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    for (const f of this.feet) {
      const b = this.bones[f.k], dx = f.p.x - this.pos.x, dz = f.p.z - this.pos.z; _w.set(dx * c - dz * s, f.p.y - this.pos.y + ANKLE, dx * s + dz * c).applyMatrix4(_m).sub(b.hip); let L = _w.length(); const fold = (L1 + L2) * 0.985, ext = clamp(L - fold, 0, STRETCH), l2 = L2 + ext, max = L1 + l2 - 0.02; L = clamp(L, 0.55, max); _u.copy(_w).normalize();
      // The knee points ahead on the forelegs, back on the hind legs.
      _p.set(0, 0.12, b.pole).addScaledVector(_u, -_u.dot(_p.set(0, 0.12, b.pole))); if (_p.lengthSq() < 1e-4) _p.set(0, 1, 0).addScaledVector(_u, -_u.y); _p.normalize(); const a = (L1 * L1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      _k.copy(_u).multiplyScalar(a).addScaledVector(_p, h); /* knee, from the hip */ _v.copy(_u).multiplyScalar(L).sub(_k).normalize(); /* shin */ _w.copy(_k).normalize(); _n.crossVectors(_w, _v); if (_n.lengthSq() < 1e-8) _n.crossVectors(_u, _p); _n.normalize();
      const thigh = this.get(`hip_${f.k}`), shin = this.get(`knee_${f.k}`), tele = this.get(`tele_${f.k}`), foot = this.get(`foot_${f.k}`); aim(b.t, _w, _n, thigh.quaternion); aim(b.s, _v, _n, _q); shin.quaternion.copy(_q2.copy(thigh.quaternion).invert().multiply(_q)); tele.position.copy(b.tele).addScaledVector(b.sd, ext); foot.quaternion.copy(_q.invert().multiply(_q3)); if (f.limp) foot.quaternion.multiply(_q2.setFromAxisAngle(_v.set(1, 0, 0), f.limp));
      const cap = this.get(`cap_${f.k}`); if (!this.isDetached(`cap_${f.k}`)) { const u = this.cap[f.k].x; cap.position.set(0, u * 0.78, u * 0.3 * b.pole); cap.rotation.x = u * 0.5 * b.pole; } /* lifts like a visor */
    }
  }
  _guns(dt) {
    this.root.updateWorldMatrix(true, true); for (const s of ['l', 'r']) { const g = this.gun[s], T = this.aimAt[s]; let y = 0, p = 0; const G = this.get(`gun_${s}`); if (T) { _v.copy(T).applyMatrix4(_m.copy(this.get('body').matrixWorld).invert()).sub(G.position); y = Math.atan2(-_v.x, -_v.z); p = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)); }
      const lo = s === 'l' ? -0.5 : -2.6, hi = s === 'l' ? 2.6 : 0.5; g.yaw += clamp(wrapPi(clamp(y, lo, hi) - g.yaw), -6 * dt, 6 * dt); g.pitch = damp(g.pitch, clamp(p, -1.2, 1), 14, dt); g.kick = damp(g.kick, 0, 16, dt); G.rotation.y = g.yaw; const b = this.get(`barrel_${s}`); b.rotation.x = g.pitch; b.position.z = g.kick * 0.18; }
  }
  /** Matrices, and everything that follows the joints. */
  finish() { this.root.updateWorldMatrix(true, true); }
}
export { UP, lerp };
