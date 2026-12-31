// Keeper: the bar that closes a magnet, and it carries the magnet with it: a horseshoe as wide as a door, upright before it in both hands. Whatever is shot at it from in front bends into that and stays there, and when there are twenty in it they all come back at once.
// It eats grenades as well, which is the answer to it: one of those goes off in there, and then it has half a magnet. The other answer is a coil behind it: that is stronger than its own, and turns it round by its own magnet, and what is open then is the winding on its back.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 1.055, crouchDrop: 0.44, stride: (v) => clamp(0.74 + 0.36 * v, 0.8, 1.9), duty: [0.7, 0.55], lift: 0.12, bob: 0.024, sway: 0.1, twist: 0.08, walk: 1.5, run: 3.1, kick: 1.3, hunch: 0.07, crouchHunch: 0.35, toeOut: 0.17, stepTime: 0.48, springK: 150, springC: 11, lean: 0.8, headMax: 0.9, crouchRate: 6 };
/** Middle of the magnet as it is carried, from the body: up, ahead; the bars it is held by, from the middle of the magnet: across, up, behind. How far it is torn round before the body has to follow, radians. */
const HOLD = [1.33, 0.83], GRIP = [0.42, -0.09, 0.25], TORN = 1.15, CATCH = 5;
/** What is no steel, and what comes from nobody in front: the magnet has nothing to do with it. */
const PASS = new Set(['fire', 'beam', 'shock', 'melee', 'script', 'water', 'sound', 'scrap']);
/** How many of twenty a shot counts for: a pellet is a small one, what a rail gun fires is not. */
const WEIGHT = { anvil: 0.34, longbow: 4 };

export class Keeper extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.65 + 0.35 * k); const d = this.dist; if (d < 13) this.ctx.cameraRig.shake(0.05 * (1 - d / 13) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.tokenKind = 'heavy';
    /** 'up' (before it), 'turned' (a coil has it) or 'broken'. */ this.magnet = 'up'; /** Shots in it. */ this.eaten = 0; /** Grenades in it: combat's projectiles. */ this.held_ = []; /** Yaw of the magnet against the body: a coil has hold of it. */ this.torn = 0; this.tornT = 0; this.pullYaw = 0; /** Where it is to stand, section space, or null: whoever sets it wants something kept (a plate). It leaves that place only for somebody close by. */ this.post = null;
    this.crouch = 0; this.wantCrouch = 0; this.repath = 0; this.swingCd = 0.6; this.gazeYaw = 0; this.gazePitch = 0; this.jolt = new SpringV(140, 10); this.mag = new SpringV(120, 9); this.rec = new Spring(90, 10); this.struck = false; this.windT = 0; this.out = 0; this.spark = 0; this.droop = 0; for (let i = 1; i <= CATCH; i++) this.rig.node(`catch_${i}`).scale.setScalar(0); this.rig.node('field').scale.setScalar(0);
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.6, surface: 'steel' }); /** Wider and higher than what one sees: a shot that would go past it goes into it. */ this.plate_ = { node: n('magnet'), type: 'box', c: [0, 0.06, 0], s: [1.85, 2.1, 0.44], zone: 'magnet', mult: 1, surface: 'steel' };
    return [this.plate_, { node: n('core'), type: 'box', c: [0, 0, 0.02], s: [0.56, 0.56, 0.2], zone: 'core', mult: this.def.core, surface: 'metal' }, { node: n('head'), type: 'sphere', c: [0, 0.06, -0.04], r: 0.2, zone: 'head', mult: 1.6, surface: 'steel' }, { node: n('chest'), type: 'box', c: [0, 0.28, 0], s: [0.98, 0.64, 0.82], zone: 'body', mult: 0.85, surface: 'steel' }, { node: n('pelvis'), type: 'box', c: [0, 0, 0], s: [0.6, 0.44, 0.5], zone: 'body', mult: 0.85, surface: 'steel' },
      ...['l', 'r'].flatMap((s) => { const k = s === 'l' ? -1 : 1; return [limb(`upperarm_${s}`, [0.09 * k, -0.22, 0.05], 0.15, 0.56), limb(`forearm_${s}`, [-0.03 * k, -0.17, -0.16], 0.14, 0.54), limb(`thigh_${s}`, [0.02 * k, -0.2, -0.06], 0.17, 0.56), limb(`shin_${s}`, [0, -0.22, 0.08], 0.17, 0.68)]; })];
  }
  mid() { return 1.25 - this.crouch * 0.35; }
  fireFrom(out) { return out.set(this.pos.x - Math.sin(this.yaw) * 0.6, this.pos.y + 1.8 - this.crouch * 0.35, this.pos.z - Math.cos(this.yaw) * 0.6).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  turnRate() { return this.magnet === 'turned' ? 3.6 : this.st === 'melee' ? (this.stT > this.windT * 0.7 ? 0.35 : 3) : this.st === 'return' ? (this.stT > this.windT * 0.6 ? 0.25 : 2.2) : this.def.turn; }
  get whole() { return this.magnet !== 'broken'; }
  /** Does the magnet draw in what comes from in front? */
  get hungry() { return this.whole && this.alive && this.mode !== 'wait'; }
  get full() { return this.eaten >= this.def.shield.holds; }
  get pace() { return this.whole ? 1 : this.def.broken.slow; }
  tell(state) { this.magnet = state; this.ctx.events.emit('enemy:keeper', { enemy: this, state, pos: this.mouth(new Vector3()) }); }
  /** Between the poles, world space. */
  mouth(out) { return out.setFromMatrixPosition(this.rig.node('field').matrixWorld); }
  tele(kind, time, o) { this.ctx.events.emit('enemy:telegraph', { enemy: this, kind, time, pos: this.centre(new Vector3()), ...o }); }

  // ── what it eats
  /** Does something that comes along `dir` (section space) come from in front of the magnet? */
  _before(x, z) { const l = Math.hypot(x, z), a = this.yaw + this.torn; return l > 1e-3 && (x * Math.sin(a) + z * Math.cos(a)) / l > Math.cos(this.def.shield.front); }
  damage(info) {
    if (!this.alive || this.mode === 'wait') return { dealt: 0 }; if (!PASS.has(info.type) && !PASS.has(info.weapon) && info.dir && this.hungry && info.type !== 'explosive') { this.platform.dirToLocal(info.dir, _v); const front = this._before(_v.x, _v.z); if (front || info.zone === 'magnet') { if (front) this.eat(info); this.jolt.kick(0.5, 0, 0); this.wake(); return { dealt: 0, killed: false, blocked: true }; } }
    if (info.type === 'explosive' && this.held_.length && info.team === 'player' && info.origin && info.origin.distanceTo(this.mouth(_w)) < 1.5) this.break_(); return super.damage(info);
  }
  eat(info) { const was = this.eaten; this.eaten = Math.min(this.def.shield.holds, was + (WEIGHT[info.weapon] ?? 1)); this.mag.kick((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.5, 1.2); this.spark = 1; const pos = info.point?.clone() ?? this.mouth(new Vector3()); this.ctx.events.emit('enemy:eat', { enemy: this, pos, what: 'shot', eaten: this.eaten, holds: this.def.shield.holds }); if (this.full && was < this.def.shield.holds) { this.eyeBoost = 1.6; this.repath = 0; } }
  /** A grenade that comes near enough in front is drawn in, and its fuse goes on burning. */
  _draw() {
    const S = this.def.shield; for (let i = this.held_.length - 1; i >= 0; i--) if (!this.held_[i].alive) { this.held_.splice(i, 1); if (this.whole && this.alive) this.break_(); } if (!this.hungry) return this._spit(); this.mouth(_w); for (const p of this.ctx.combat.projectiles) { if (!p.alive || p.kind !== 'grenade' || p.team !== 'player' || this.held_.includes(p) || p.pos.distanceTo(_w) > S.near) continue; _v.subVectors(_w, p.pos); this.platform.dirToLocal(_v.length() > 0.3 ? _v.normalize() : _v.set(0, 1, 0), _p); if (!this._before(_p.x, _p.z)) continue; this.held_.push(p); p.ignore = this.target; p.fuse = Math.min(p.fuse ?? S.fuse, S.fuse); p.gravity_ = p.gravity; p.gravity = 0; this.spark = 1; this.mag.kick(3, 0, 3); this.eyeBoost = 1.6; this.ctx.events.emit('enemy:eat', { enemy: this, pos: p.pos.clone(), what: 'grenade', eaten: this.eaten, holds: S.holds }); }
    for (const p of this.held_) { p.vel.set(0, 0, 0); p.pos.lerp(_w, 0.35); p.prev.copy(p.pos); }
  }
  _spit() { for (const p of this.held_) if (p.alive) { p.ignore = null; p.gravity = p.gravity_ ?? p.gravity; } this.held_.length = 0; }
  /** It has gone off in there: one pole is gone, and so is the field. */
  break_() {
    if (!this.whole) return; const pos = this.mouth(new Vector3()); this.held_.length = 0; this.eaten = 0; this.torn = 0; this.turnTo = null; this.plate_.enabled = false; this.sys.director.release(this); this.tell('broken'); const pole = new Vector3().setFromMatrixPosition(this.rig.node('pole_r').matrixWorld); if (this.mode !== 'wait') this.sys.wrecks.add(this, { only: ['pole_r'], breaks: 'all', impulse: { at: this.platform.toLocal(pole, new Vector3()), dir: this.platform.dirToLocal(_v.set(Math.cos(this.yaw) * 0.8, 0.9, -Math.sin(this.yaw) * 0.8).normalize(), new Vector3()), k: 260 }, limp: true });
    this.sys.fx('spark_shower', { pos, normal: UP.clone(), scale: 1.3, life: 1, platform: this.platform }); this.plates.stumps.push(this.rig.node('magnet')); this.jolt.kick(7, 0, 3); this.mag.kick(6, 0, 8); this.sys.impact(this, 0.8); if (this.mode === 'live') this.stagger(this.def.broken.stun); }

  // ── a stronger one than its own
  /** Lodestar.tick() asks once a tick while a coil is on in reach and in sight of it, and once more with null when that is over. True: the usual pull is not for it. */
  onPull(rec, dt) {
    if (!rec) { if (this.magnet === 'turned' && (this.tornT -= dt) <= 0) { this.tell('up'); this.repath = 0; } return false; } if (!this.whole) return false; const to = this.sys.lodestar.yawTo(this, rec); this.pullYaw = to; /* before it, on the player's side: that only draws it on */ if (this.magnet !== 'turned' && (!this.aware || Math.abs(wrapPi(to - this.bearing)) < 1.2)) return false;
    if (this.magnet !== 'turned') { this.sys.director.release(this); this.cancel(); this.halt(); this.tell('turned'); this.set('press'); this.eyeBoost = 1.6; this.jolt.kick(3, 0, 2); } this.tornT = this.def.torn; this.turnTo = to; this.wadeK = 0.3; return true;
  }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.4; this.swingCd -= dt; this.repath -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 6, dt);
    if (this.magnet === 'turned') { this.speed = 0; this.halt(); this.wantCrouch = 0.35; this.face = this.turnTo ?? this.pullYaw; return; } if (!this.aware) { this.wantCrouch = 0; this.face = null; this.speed = 0; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'press': {
        this.wantCrouch = 0; this.face = this.canSee || this.lostT < 6 ? this.bearing : this.face; if (this.dist < d.swing.range - 0.4 && level && off < 0.8 && this.swingCd <= 0 && this.canSee && D.ask(this, 'heavy')) { this.halt(); this.set('melee'); this.struck = false; this.windT = d.swing.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.tele('melee', this.windT); break; }
        if (this.full && this.whole && this.canHit && off < 0.5 && this.dist < d.shield.range - 1 && D.ask(this, 'return')) { this.halt(); this.set('return'); this.windT = d.shield.time; this.eyeBoost = 1.8; const pos = this.mouth(new Vector3()); this.tele('return', this.windT, { pos, range: d.shield.range, cone: d.shield.cone }); this.ctx.events.emit('enemy:return', { enemy: this, stage: 'warn', pos, time: this.windT }); break; }
        if (this.repath <= 0) { this.repath = r.range(0.35, 0.6); const g = this.post; if (g && !this.full && (this.dist > 5 || !level)) { if (Math.hypot(g.x - this.pos.x, g.z - this.pos.z) > 0.4) this.go(g.x, g.y ?? this.pos.y, g.z, d.run); else this.halt(); } else if (this.dist < 1.9 && level) this.halt(); else if (this.sys.reach(this, T.feet, 3)) this.go(T.feet.x, T.feet.y, T.feet.z, d.walk); else if (!this.going) this._near(); }
        this.speed = this.going ? (this.dist > 9 || !this.canSee || this.full || this.post ? d.run : d.walk) * this.pace : 0; break; }
      case 'return': { this.speed = 0; this.wantCrouch = 0.3; if (this.stT < this.windT * 0.6) this.face = this.bearing; if (this.stT >= this.windT) { this._return(); this.set('after'); } break; }
      case 'after': this.speed = 0; this.wantCrouch = 0.1; if (this.stT > 0.8) { D.release(this); this.swingCd = Math.max(this.swingCd, 0.5); this.set('press'); } break;
      case 'melee': { this.speed = 0; if (this.stT < this.windT * 0.75) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'keeper', muzzle: this.mouth(new Vector3()), dir: this._ahead(new Vector3()) }); if (this.sys.strike(this, { range: d.swing.range + 0.2, arc: 0.95, amount: d.swing.damage, knock: d.swing.knock, up: 2.8, weapon: 'keeper' })) this.ctx.cameraRig.shake(0.45); else this.sys.impact(this, 0.4); } if (this.stT > this.windT + 0.75) { D.release(this); this.swingCd = r.range(1, 1.8) / tempo; this.set('press'); } break; }
      default: this.set('press');
    }
  }
  _ahead(out) { return this.platform.dirToWorld(_v.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), out); }
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), this.pos.y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 8, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); } }
  /** Everything it has eaten, in one cone. A dash goes through it; what stands between stops it. */
  _return() {
    const S = this.def.shield, p = this.sys.player, pos = this.mouth(new Vector3()), dir = this._ahead(new Vector3()); this.eaten = 0; this.rec.kick(9); this.mag.kick(-5, 0, -10); this.jolt.kick(-3, 0, 0); this.body.leanP.kick(2); this.body.hs.kick(-1.2); this.ctx.cameraRig.shake(0.35, { pos, radius: 20 }); this.ctx.events.emit('enemy:return', { enemy: this, stage: 'fire', pos, dir: dir.clone(), range: S.range, cone: S.cone }); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'keeper', muzzle: pos.clone(), dir: dir.clone() });
    if (!p.alive || p.dashing || this.astray) return; _v.subVectors(p.chest, pos); const l = _v.length(), a = Math.hypot(_v.x, _v.z); if (l > S.range || a < 1e-3 || Math.acos(clamp((_v.x * dir.x + _v.z * dir.z) / a, -1, 1)) > S.cone + 0.35 / Math.max(a, 0.5) || Math.abs(_v.y) > 1.2 + a * 0.6 || !this.sys.sight.clear(this.fireFrom(_w), p.chest, true)) return; _v.normalize(); this.sys.hitPlayer(this, S.damage, _v.clone(), 'keeper', 'bullet'); this.ctx.player.knockback?.(dir.clone().multiplyScalar(5).setY(2));
  }

  // ── getting hurt
  armour(info) { if (info.type === 'explosive' && this.hungry && info.origin) { this.platform.toLocal(info.origin, _v); if (this._before(this.pos.x - _v.x, this.pos.z - _v.z)) return 0.4; } return this.whole ? 1 : this.def.broken.weak; }
  flinch(dir, a, info) { this.body.hit(dir, clamp(a / 60, 0.12, 1.2) * force(info), info.zone, this.sideOf(info.point)); this.jolt.kick(a * 0.012, 0, 0); if (a > 110 || (info.type === 'explosive' && a > 40) || (info.zone === 'core' && a > 60)) this.stagger(clamp(0.4 + a / 300, 0.45, 1)); else if (info.zone === 'core' || info.zone === 'head') this.eyeBoost = Math.max(this.eyeBoost, 0.6); }
  cancel() { if (this.st !== 'idle') this.set('press'); this.repath = 0; this.swingCd = Math.max(this.swingCd, 0.4); }
  recovered() { this.repath = 0; } blocked() { this.repath = 0.4; }
  flushed() { if (this.st !== 'idle' && this.st !== 'press') { this.sys.director.release(this); this.cancel(); } }
  onAware() { this.eyeBoost = 1.4; this.repath = 0; }
  cleanup() { this._spit(); this.plate_.enabled = false; }
  deathDelay(i) { if (i.type === 'explosive' || i.weapon === 'load') return 0; this.final = 'kneel'; return this.rng.range(0.7, 1); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['forearm_r', 'upperarm_l', 'shin_l', 'head', 'pole_l']).slice(0, r.int(1, 2)); o.stiff = 0.5; } return o; }
  update(dt) { super.update(dt); if (dt > 0 && this.alive && this.mode !== 'wait') this._draw(); }

  // ── arriving
  startIntro(kind) { this.intr = kind; this.down = false; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.body.land(this._sync(), 1); this.crouch = 1; this.sys.impact(this, 1); this.ctx.cameraRig.shake(0.42, { pos: this.centre(new Vector3()), radius: 30 }); } return false; } this.crouch = damp(this.crouch, this.stT > 0.4 ? 0.1 : 1, 5, dt); return this.stT > 1; }
  landed() { this.body.land(this._sync(), 0.9); this.sys.impact(this, 0.9); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, n = (x) => this.rig.node(x), live = this.alive, t = this.stT, st = live ? this.st : '', haul = this.mode === 'intro' && this.intr === 'climb', torn = this.magnet === 'turned'; B.clearPose(); b.air = haul || (this.mode === 'intro' && !this.down && this.intr === 'drop') || this.airborne; b.tuck = b.air ? 0.3 : 0; b.crouch = this.crouch;
    const know = this.aware && live, at = this.canSee ? T.chest : _v.copy(this.last).setY(this.last.y + 1.2), tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.3, this.id) * 0.5, pt = know ? Math.atan2(at.y - this.pos.y - 2, Math.hypot(tx, tz) || 1) : -0.1; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-7 * dt)); this.gazePitch = damp(this.gazePitch, pt, 7, dt); b.aimYaw = clamp(this.gazeYaw, -0.5, 0.5); b.aimPitch = clamp(this.gazePitch, -0.35, 0.4); b.aimW = know && this.stun <= 0 && !torn ? 0.25 : 0.05; b.look.yaw = clamp(this.gazeYaw, -1.1, 1.1); b.look.pitch = clamp(this.gazePitch, -0.6, 0.6); b.look.w = live ? 0.95 : 0;
    const j = this.jolt.update(dt), m = this.mag.update(dt), rec = this.rec.update(dt); p.cPitch += j.x * 0.045; p.cRoll += j.z * 0.05; this.torn = damp(this.torn, torn ? clamp(wrapPi((this.turnTo ?? this.yaw) - this.yaw), -TORN, TORN) : 0, torn ? 14 : 5, dt); this.out = damp(this.out, torn ? 1 : 0, torn ? 12 : 5, dt); if (torn) { p.cYaw += this.torn * 0.35; p.sPitch -= 0.2; p.x += noise1(this.t * 13, 2) * 0.02; p.cRoll += noise1(this.t * 11, 5) * 0.05; }
    // The magnet: before it like a door; drawn back and shaking before it gives back; swung from the right; half of it over the shoulder.
    let mx = 0, my = HOLD[0] - this.crouch * 0.3, mz = -HOLD[1] - 0.2 * this.out, pitch = -0.04 + clamp(this.gazePitch * 0.25, -0.12, 0.2), yaw = this.torn, roll = 0; const u = st === 'melee' ? t / (this.windT || 0.6) : -1;
    if (st === 'return') { const k = smoothstep(0, 0.5, t / this.windT), s = smoothstep(0.3, 1, t / this.windT); my += 0.12 * k; mz += 0.16 * k; pitch += 0.12 * k; mx += noise1(this.t * 38, 1) * 0.02 * s; my += noise1(this.t * 41, 2) * 0.02 * s; roll += noise1(this.t * 35, 3) * 0.03 * s; p.sPitch += 0.12 * k; } mz += rec * 0.03;
    if (u >= 0) { const w = keys(u, [[0, 0], [0.45, -0.75], [0.8, -0.85], [1.05, 0.7], [1.6, 0.6], [2.25, 0]]); yaw += w; mz -= keys(u, [[0, 0], [0.8, -0.1], [1.05, 0.28], [2.25, 0]]); my += keys(u, [[0, 0], [0.8, 0.14], [1.05, -0.1], [2.25, 0]]); pitch += keys(u, [[0, 0], [0.8, 0.2], [1.05, -0.35], [1.6, -0.3], [2.25, 0]]); p.cYaw += w * 0.6; p.sPitch += keys(u, [[0, 0], [0.8, 0.12], [1.05, -0.26], [2.25, 0]]); p.z += keys(u, [[0, 0], [0.8, 0.06], [1.05, -0.14], [2.25, 0]]); }
    this.droop = damp(this.droop, !this.whole && u < 0 ? 1 : 0, 5, dt); if (this.droop > 0.01) { const k = this.droop; mx += 0.06 * k; my -= 0.16 * k; roll += 0.38 * k; pitch -= 0.1 * k; p.cRoll -= 0.08 * k; } if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 1.6); p.sPitch -= 0.18 * k; p.cRoll += noise1(this.t * 3.4, 7) * 0.18 * k; p.hPitch -= 0.3 * k; my -= 0.12 * k; roll += noise1(this.t * 2.6, 8) * 0.25 * k; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 1.5); b.crouch = 1.1 * this.sag; p.sPitch -= 0.36 * this.sag; p.hPitch -= 0.6 * this.sag; p.cRoll += noise1(this.t * 9, 3) * 0.12; my -= 0.5 * this.sag; } B.torso(dt, b);
    pyr(pitch + m.x * 0.03, yaw + m.y * 0.03, roll + 0.012 * Math.sin(B.phase * 6.2832) * clamp01(B.speed), _qa); _p.set(mx, 0, mz + m.z * 0.012).applyAxisAngle(UP, yaw); _p.y = my + (B.CP.y - 1.4 + this.crouch * 0.3) * 0.7; const mg = n('magnet'); if (!mg.userData.loose) { mg.position.copy(_p); mg.quaternion.copy(_qa); }
    for (const [s, k] of SIDES) { if (haul) this._hold(k, _h); else _h.set(GRIP[0] * k, GRIP[1], GRIP[2]).applyQuaternion(_qa).add(_p); pyr(0.05, 0.12 * k, 0, _qb).premultiply(_q.copy(_qa)); _pole.set(0.95 * k, -0.35, 0.5).applyQuaternion(B.CQ); B.arm(s, _h, _qb, _pole); } B.finish(b);
    // What sticks to it, and the air between the poles.
    const fill = this.eaten / this.def.shield.holds; for (let i = 0; i < CATCH; i++) { const o = n(`catch_${i + 1}`), w = clamp01(fill * CATCH - i), s = damp(o.scale.x, w > 0 ? 0.45 + 0.55 * w : 0, 16, dt); if (!o.userData.loose) o.scale.setScalar(s < 0.03 ? 0 : s); }
    this.spark = Math.max(0, this.spark - dt * 4); const f = n('field'), on = !live || !this.whole ? 0 : st === 'return' ? 1 : this.full ? 0.9 : Math.max(this.spark, torn ? 0.8 : 0, know ? 0.35 : 0); this.arc = damp(this.arc ?? 0, on, 18, dt); if (!f.userData.loose) { const k = this.arc > 0.05 && noise1(this.t * 23, this.id) > 0.55 - this.arc ? 1 : 0; f.scale.set(k, k * (0.7 + 0.5 * noise1(this.t * 31, 3)), k); }
    this.hum = (0.7 + 2.2 * fill + 3 * this.spark + (st === 'return' ? 5 * clamp01(t / this.windT) : 0) + (this.magnet === 'turned' ? 1.5 : 0)) * (this.whole ? 1 : 0.15 + 0.5 * Math.max(0, noise1(this.t * 17, 6)));
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  late() { const k = this.rig.look; if (k) k.core = (this.hum ?? 1) * 1.6 * this.farGlow; }
}
const SIDES = [['l', -1], ['r', 1]];
