// Raiders: wheeled interceptors that race up beside the convoy, weave, and shoot at the player until the battery takes them apart.
import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { cloneSkinned, toSkinned } from '../core/geometry.js';
import { clamp, clamp01, damp, lerp, noise1, wrapPi } from '../core/math.js';
import { buildStandIn } from './standin.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), UP = new Vector3(0, 1, 0);
export const KINDS = {
  light: { model: 'raider', health: 130, speed: 10, accel: 9, fire: { gap: [1.7, 2.8], burst: 4, period: 0.13, damage: 7, speed: 62, kind: 'bolt' }, lane: [-34, -19], r: 0.66 },
  heavy: { model: 'raider_heavy', health: 330, speed: 7.5, accel: 6, fire: { gap: [3.4, 4.8], burst: 3, period: 0.34, damage: 0, speed: 40, kind: 'rocket', splash: { radius: 2.5, damage: 20, kind: 'small' } }, lane: [-40, -27], r: 0.72 },
};
const WHEELS = ['wheel_fl', 'wheel_fr', 'wheel_bl', 'wheel_br', 'wheel_ml', 'wheel_mr'];

class Raider {
  constructor(sys, kind) {
    this.sys = sys; this.ctx = sys.ctx; this.kind = kind; this.type = 'raider'; this.def = KINDS[kind]; const rig = sys.instance(kind); this.rig = rig; this.root = rig.root; this.nodes = rig.nodes; this.root.visible = false; this.rest = new Map(); for (const [n, o] of this.nodes) this.rest.set(n, { parent: o.parent, pos: o.position.clone(), q: o.quaternion.clone() });
    this.wheels = WHEELS.map((n) => this.nodes.get(n)).filter(Boolean); const body = this.nodes.get('body') ?? this.root, gunner = this.nodes.get('gunner') ?? body; this.pos = new Vector3(); this.vel = new Vector3(); this.want = new Vector3(); this.alive = false; this.free = true;
    this.target = { team: 'enemy', name: 'Interceptor', type: 'raider', alive: false, root: this.root, radius: 5, center: new Vector3(0, 1.2, 0), blastRadius: 1.4, hitboxes: [{ node: body, type: 'box', c: [0, 0.25, 0], s: [2.1, 1.3, kind === 'heavy' ? 6.6 : 5.6], zone: 'body', mult: 1, surface: 'metal' }, { node: gunner, type: 'capsule', c: [0, 0.55, 0], r: 0.42, h: 1.4, zone: 'core', mult: 1.6, surface: 'robot' }], aimPoint: (o) => o.copy(this.pos).setY(1.6), velocity: (o) => o.copy(this.vel), onDamage: (i) => this.hurt(i) };
    for (const w of this.wheels) this.target.hitboxes.push({ node: w, type: 'sphere', c: [0, 0, 0], r: 0.75, zone: 'limb', mult: 0.8, surface: 'rubber' });
  }
  spawn(i, n, side) {
    const { ctx, def } = this, rng = ctx.rng; this.free = false; this.alive = this.target.alive = true; this.health = def.health * ctx.difficulty.health; this.side = side; this.slot = i; this.slots = n; this.t = rng.range(0, 30); this.wreckT = 0; this.wobble = 0; this.roll = 0; this.pitch = 0; this.yaw = 0; this.spin = 0; this.burst = 0; this.nextShot = rng.range(2.4, 4.2); this.laneT = 0; this.aimYaw = 0; this.aimPitch = 0;
    this.pos.set(side * rng.range(26, 44), 0, 62 + i * 15 + rng.range(0, 8)); this.vel.set(0, 0, -this.def.speed); for (const [name, r] of this.rest) { const o = this.nodes.get(name); if (o === this.root) continue; if (o.parent !== r.parent) r.parent.add(o); o.position.copy(r.pos); o.quaternion.copy(r.q); o.scale.setScalar(1); } this.root.visible = true; this.root.scale.setScalar(1); this._lane(true); ctx.combat.register(this.target); this.dust = ctx.fx.spawn('dust_plume', { node: this.root, pos: _v.copy(this.pos).add(_w.set(0, 0.2, 2.6)).clone(), dir: new Vector3(0, 0.4, 1), scale: 1.5 }); this._pose(0); ctx.events.emit('raider:spawn', { raider: this });
  }
  _lane() { const { ctx, def } = this, rng = ctx.rng, l = def.lane; this.laneT = rng.range(1.6, 3.4); this.want.set(this.side * -rng.range(l[0], l[1]), 0, -86.5 + ((this.slot + 0.5) / this.slots - 0.5) * 48 + rng.range(-9, 9)); }
  hurt(i) { if (!this.alive) return { dealt: 0 }; const heavy = i.weapon === 'shell' || i.type === 'explosive' || i.weapon === 'lance'; this.health -= i.amount; this.wobble = Math.min(1, this.wobble + (heavy ? 0.4 : 0.05)); if (i.dir) { this.vel.addScaledVector(_v.copy(i.dir).setY(0), heavy ? 0.8 : 0.05); } if (this.health <= 0) { this.die(i); return { dealt: i.amount, killed: true }; } if (this.health < this.def.health * 0.45 && !this.smoke) this.smoke = this.ctx.fx.spawn('smoke_trail', { node: this.nodes.get('body') ?? this.root, scale: 1.4 }); return { dealt: i.amount, killed: false }; }
  die(i = {}) {
    const { ctx } = this; if (!this.alive) return; this.alive = this.target.alive = false; ctx.combat.unregister(this.target); const at = _v.copy(this.pos).setY(1.2).clone(); ctx.events.emit('raider:death', { raider: this, pos: at, info: i }); ctx.events.emit('explosion', { pos: at.clone(), radius: this.kind === 'heavy' ? 9 : 7, kind: 'large', team: 'player', platform: null, source: 'raider', normal: UP.clone() }); this.dust?.stop?.(); this.smoke?.stop?.(); this.smoke = null; this.fire = [ctx.fx.spawn('fire', { node: this.root, scale: 1.7 }), ctx.fx.spawn('smoke_trail', { node: this.root, scale: 2 })];
    // The frame tumbles; wheels and gunner go their own way.
    const push = i.dir ? _w.copy(i.dir).setY(0).normalize() : _w.set(-1, 0, 0); this.wv = new Vector3(this.vel.x + push.x * 5, 7.5 + Math.random() * 3, this.vel.z + 5); this.ww = new Vector3(3 + Math.random() * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 7); this.loose = []; for (const n of [...WHEELS, 'gunner', 'rack']) { const o = this.nodes.get(n); if (!o || Math.random() < 0.25) continue; o.updateWorldMatrix(true, false); ctx.scene.attach(o); this.loose.push({ o, v: new Vector3(this.wv.x + (Math.random() - 0.5) * 12, 5 + Math.random() * 9, this.wv.z + (Math.random() - 0.3) * 9), w: new Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), r: n.startsWith('wheel') ? 0.6 : 0.4 }); }
  }
  update(dt) {
    if (this.free) return; if (!this.alive) return this._wreck(dt); const { ctx, def, pos, vel } = this, P = ctx.player; this.t += dt; this.laneT -= dt; if (this.laneT <= 0) this._lane();
    // Steering: accelerate towards the lane spot, keep clear of the others and of the convoy.
    _v.set(this.want.x - pos.x, 0, this.want.z - pos.z); const far = _v.length(), sp = Math.min(def.speed * (far > 40 ? 2.4 : 1), far * 1.1); if (far > 1e-3) _v.multiplyScalar(sp / far); for (const o of this.sys.list) if (o !== this && !o.free && o.alive) { _w.subVectors(pos, o.pos); const d = _w.length(); if (d < 9 && d > 0.01) _v.addScaledVector(_w, ((9 - d) / d) * 1.3); } const V = ctx.convoy.get('outrider_c'); if (V.enabled && Math.abs(V.position.x - pos.x) < 6 && Math.abs(V.position.z - pos.z) < 14) _v.x += this.side * 8;
    _d.subVectors(_v, vel); const a = def.accel * dt, dl = _d.length(); if (dl > a) _d.multiplyScalar(a / dl); vel.add(_d); if (this.wobble > 0) { vel.x += Math.sin(this.t * 17) * this.wobble * 22 * dt; this.wobble = Math.max(0, this.wobble - dt * 0.9); } pos.addScaledVector(vel, dt); const lim = this.side < 0 ? Math.min(pos.x, -15.5) : Math.max(pos.x, 15.5); if (lim !== pos.x) { pos.x = lim; vel.x *= -0.3; }
    this.yaw = damp(this.yaw, clamp(-vel.x / Math.max(9, ctx.convoy.speed - vel.z), -0.5, 0.5), 5, dt); this.roll = damp(this.roll, clamp(_d.x / Math.max(dt, 1e-3) * 0.012, -0.16, 0.16) + Math.sin(this.t * 15) * 0.09 * this.wobble, 6, dt); this.pitch = damp(this.pitch, clamp(-_d.z / Math.max(dt, 1e-3) * 0.006, -0.08, 0.08), 6, dt); this.spin += ((ctx.convoy.speed - vel.z) / def.r) * dt; this._gun(dt, P); this._pose(dt);
  }
  _gun(dt, P) {
    const { ctx, def } = this, G = this.nodes.get('gunner') ?? this.root, eye = _w.copy(P.eyePos); eye.y -= 0.35; _v.setFromMatrixPosition(G.matrixWorld); _d.subVectors(eye, _v); const dist = _d.length(), yaw = Math.atan2(-_d.x, -_d.z) - this.yaw, pitch = Math.atan2(_d.y - 0.6, Math.hypot(_d.x, _d.z)); this.aimYaw += wrapPi(yaw - this.aimYaw) * (1 - Math.exp(-5 * dt)); this.aimPitch = damp(this.aimPitch, clamp(pitch, -0.3, 0.9), 5, dt); if (!P.alive || ctx.game.cinematic || ctx.game.state !== 'playing') return;
    const f = def.fire; if (this.burst > 0) { this.shotT -= dt; if (this.shotT <= 0) { this.shotT = f.period; this.burst--; this._shoot(f, dist); if (!this.burst) this.nextShot = ctx.rng.range(f.gap[0], f.gap[1]) / ctx.difficulty.tempo; } return; } this.nextShot -= dt; if (this.nextShot <= 0 && dist < 75 && Math.abs(this.pos.z + 86.5) < 46) { this.burst = f.burst; this.shotT = 0.35; }
  }
  _shoot(f, dist) {
    const { ctx } = this, P = ctx.player, n = this.nodes.get(f.kind === 'rocket' ? 'muzzle_r' : 'muzzle') ?? this.root; n.updateWorldMatrix(true, false); const m = new Vector3().setFromMatrixPosition(n.matrixWorld), t = dist / f.speed, vz = P.mounted?.velocity ? P.mounted.velocity() : P.body.vel.z; _d.copy(P.eyePos); _d.y -= f.kind === 'rocket' ? 1.2 : 0.45; _d.z += vz * t * 0.55 * ctx.difficulty.accuracy; _d.sub(m).normalize(); const sp = 0.03 / ctx.difficulty.accuracy; _d.x += ctx.rng.range(-sp, sp); _d.y += ctx.rng.range(-sp, sp) * 0.6; _d.z += ctx.rng.range(-sp, sp) * 1.4; _d.normalize();
    ctx.combat.spawnProjectile({ kind: f.kind, pos: m, vel: _v.copy(_d).multiplyScalar(f.speed), team: 'enemy', damage: f.damage, radius: 0.1, life: 4, source: { type: 'raider' }, splash: f.splash ? { ...f.splash } : undefined }); ctx.events.emit('raider:fire', { raider: this, muzzle: m, dir: _d.clone() });
  }
  _pose(dt) {
    const s = this.ctx.convoy.distance - this.pos.z, h = noise1(s * 0.11, this.slot + 3) * 0.07, B = this.nodes.get('body'); this.root.position.copy(this.pos); this.root.quaternion.setFromAxisAngle(UP, this.yaw); if (B && B !== this.root) { const r = this.rest.get('body'); B.position.y = r.pos.y + h + noise1(s * 0.31, this.slot + 9) * 0.03; B.rotation.set(this.pitch + noise1(s * 0.13, this.slot + 5) * 0.025, 0, this.roll + noise1(s * 0.1, this.slot + 6) * 0.03, 'YXZ'); }
    for (const w of this.wheels) { const front = /_f/.test(w.name); w.rotation.set(-this.spin, front ? clamp(this.yaw * 1.4, -0.5, 0.5) : 0, 0, 'YXZ'); } const g = this.nodes.get('gunner'), u = this.nodes.get('gun'); if (g) g.rotation.y = this.aimYaw; if (u) u.rotation.x = this.aimPitch; this.root.updateMatrixWorld(true); void dt;
  }
  _wreck(dt) {
    const { ctx } = this, r = this.root, sweep = ctx.convoy.speed; this.wreckT += dt; const body = (o, v, w, rad) => { v.y -= 16 * dt; o.position.addScaledVector(v, dt); _q.setFromAxisAngle(_v.copy(w).normalize(), w.length() * dt); o.quaternion.premultiply(_q); if (o.position.y < rad) { o.position.y = rad; const hit = -v.y; if (hit > 2) { v.y = hit * 0.4; ctx.fx.spawn('salt_spray', { pos: _w.copy(o.position).setY(0.1).clone(), scale: rad * 1.6, dir: new Vector3(0, 0.7, 0.8) }); if (rad > 0.5) ctx.fx.spawn('sparks', { pos: o.position.clone(), scale: 1.4 }); } else v.y = 0; v.z += (sweep - v.z) * Math.min(1, dt * 4); v.x *= Math.exp(-dt * 1.5); w.x = damp(w.x, (sweep / rad) * 0.35, 2, dt); w.z *= Math.exp(-dt); } o.updateMatrixWorld(true); };
    body(r, this.wv, this.ww, 0.75); for (const l of this.loose) body(l.o, l.v, l.w, l.r); if (r.position.z > 230 || this.wreckT > 12) this.release();
  }
  release() { for (const h of this.fire ?? []) h.stop?.(); this.fire = null; this.dust?.stop?.(); this.smoke?.stop?.(); this.smoke = null; for (const l of this.loose ?? []) { l.o.scale.setScalar(1e-3); l.o.updateMatrixWorld(true); } this.loose = []; if (this.alive) { this.alive = this.target.alive = false; this.ctx.combat.unregister(this.target); } this.root.visible = false; this.free = true; for (const [name, k] of this.rest) { const o = this.nodes.get(name); if (o !== this.root && o.parent !== k.parent) k.parent.add(o); } }
}

export class Raiders {
  constructor(ctx) { this.ctx = ctx; this.list = []; this.base = {}; this.pending = []; for (const k of Object.values(KINDS)) ctx.assets.loadModel(`turrets/${k.model}`); }
  init() { this.group = new Group(); this.group.name = 'raiders'; this.ctx.scene.add(this.group); }
  /** One rig per kind is merged on first use; every raider after that is a cheap clone. */
  instance(kind) {
    const { ctx } = this, name = KINDS[kind].model; let b = this.base[kind];
    if (!b) { const root = new Object3D(); root.name = name; const s = ctx.assets.scene(`turrets/${name}`); if (s) for (const c of [...s.children]) root.add(c); else buildStandIn(root, name, ctx.headless); root.updateMatrixWorld(true); if (ctx.headless) { this.base[kind] = { headless: true, proto: root }; } else this.base[kind] = toSkinned(root, { radius: 5 }); b = this.base[kind]; }
    let r; if (b.headless) { const root = b.proto.clone(true), nodes = new Map(); root.traverse((o) => { if (o.name && !nodes.has(o.name)) nodes.set(o.name, o); }); r = { root, nodes }; } else r = cloneSkinned(b); this.group.add(r.root); return r;
  }
  /** Living raiders, including those still on their way. */
  get alive() { let n = this.pending.length; for (const r of this.list) if (!r.free && r.alive) n++; return n; }
  /** {count, side: -1 left | 1 right, kind: 'light' | 'heavy' | 'mixed'} */
  spawnWave({ count = 3, side = -1, kind = 'light' } = {}) { for (let i = 0; i < count; i++) this.pending.push({ t: i * 0.9, i, n: count, side, kind: kind === 'mixed' ? (i % 3 === 2 ? 'heavy' : 'light') : KINDS[kind] ? kind : 'light' }); return count; }
  _spawn(q) { let r = this.list.find((x) => x.free && x.kind === q.kind); if (!r) { r = new Raider(this, q.kind); this.list.push(r); } r.spawn(q.i, q.n, q.side); }
  update(dt) { if (dt <= 0) return; for (let i = this.pending.length - 1; i >= 0; i--) { const q = this.pending[i]; if ((q.t -= dt) <= 0) { this.pending.splice(i, 1); this._spawn(q); } } for (const r of this.list) r.update(dt); }
  clear() { this.pending.length = 0; for (const r of this.list) if (!r.free) r.release(); }
  reset() { this.clear(); }
}
void _m; void clamp01; void lerp;
