// Sealer: the heavy one of the ice works. A tank of brine on its back and a lance to lay it with: what it sprays is ice a moment later, a floor, a hole, or whoever stands there. It goes about under a coat of rime as thick as a hand, and shots do little to that.
// Salt takes the coat off, and so does standing on grit. From behind there is the tank, coat or no coat; when that bursts it gets what it had for others.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js'; import { ICE } from '../world/layout.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _m = new Vector3(), _d = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion();
const GAIT = { hip: 1.02, crouchDrop: 0.42, stride: (v) => clamp(0.7 + 0.4 * v, 0.8, 2), duty: [0.68, 0.54], lift: 0.12, bob: 0.028, sway: 0.085, twist: 0.1, walk: 1.5, run: 2.7, kick: 1.2, hunch: 0.16, crouchHunch: 0.4, toeOut: 0.16, stepTime: 0.44, springK: 155, springC: 11, lean: 0.8, headMax: 0.95, crouchRate: 6 };
const COATS = ['coat_c', 'coat_h', 'coat_p', 'coat_l', 'coat_r'], _opt = {};
/** Seconds of the 1.5 that it sprays before the hole begins to close; how fast the front of the spray goes, m/s. */
const LEAD = 0.5, JET = 15;
/** Holes that somebody is already on his way to. */
const taken = new WeakMap();

export class Sealer extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.6 + 0.3 * k); const d = this.dist; if (d < 11) this.ctx.cameraRig.shake(0.03 * (1 - d / 11) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'flame'; this.crouch = 0; this.wantCrouch = 0; this.repath = 0; this.sprayCd = this.rng.range(0.5, 1.4); this.swingCd = 0; this.shutCd = 0; this.jobT = 0; /** Is its coat on? */ this.rimed = true; this.coatT = 0; this.coatK = 1; this.gritT = 0; this.tankHp = this.def.tank.health * this.ctx.difficulty.health; /** Has its tank burst? */ this.dry = false; this.job = null; this.aim = 0; this.fYaw = this.yaw; this.fPitch = -0.1; this.gazeYaw = 0; this.gazePitch = 0; this.hitOnce = false; this.sprayDir = 0; this.jolt = new SpringV(140, 10); this.press = new Spring(140, 9); this.final = null; this.oGrip = this.rig.rest('hand_ik').clone().sub(this.rig.rest('hand_r'));
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.7, surface: 'armor' });
    return [(this.tankBox = { node: n('tank'), type: 'capsule', c: [0, 0.22, 0.03], r: 0.29, h: 0.94, zone: 'core', mult: 2.5 }), { node: n('head'), type: 'sphere', c: [0, 0.06, -0.05], r: 0.19, zone: 'head', mult: 1.6 }, { node: n('chest'), type: 'box', c: [0, 0.26, -0.03], s: [0.92, 0.66, 0.58], zone: 'body', mult: 1, surface: 'armor' }, { node: n('pelvis'), type: 'box', c: [0, 0, 0], s: [0.54, 0.36, 0.44], zone: 'body', mult: 1, surface: 'armor' },
      ...['l', 'r'].flatMap((s) => { const k = s === 'l' ? -1 : 1; return [limb(`upperarm_${s}`, [0.05 * k, -0.18, 0.04], 0.13, 0.5), limb(`forearm_${s}`, [-0.03 * k, -0.13, -0.11], 0.13, 0.46), limb(`thigh_${s}`, [0.02 * k, -0.2, -0.06], 0.15, 0.54), limb(`shin_${s}`, [0, -0.24, 0.07], 0.15, 0.62)]; }), { node: n('lance'), type: 'box', c: [0, 0.03, -0.55], s: [0.16, 0.2, 1.2], zone: 'limb', mult: 0.7, surface: 'armor' }];
  }
  mid() { return 1.15 - this.crouch * 0.3; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.35 - this.crouch * 0.3, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.face ?? (this.vel.lengthSq() > 0.2 ? Math.atan2(-this.vel.x, -this.vel.z) : null); }
  turnRate() { return { aim: this.stT > this.windT * 0.6 ? 0.25 : 2.6, spray: 0.35, lance: this.stT > this.windT * 0.6 ? 0.4 : 3.2 }[this.st] ?? this.def.turn; }
  /** It knows what grit does to it. */
  get route() { const N = this.nav; if (!N.works) return this.def.route; _opt.bias = this.bias_ ??= (n) => (N.gritty[n] ? 5 : 0); return _opt; }
  get frosting() { return 0.42 + 0.4 * this.coatK; }

  // ── the coat
  update(dt) {
    super.update(dt); if (!this.alive || this.mode === 'wait' || !(dt > 0)) return; const C = this.def.coat; this.gritT = this.foot === 'grit' && this.mode === 'live' ? this.gritT + dt : 0; if (this.rimed && this.gritT > C.grit) this.shed();
    if (!this.rimed && !this.dry) { this.coatT = Math.max(this.gritT > 0 ? 1 : 0, this.coatT - dt); if (this.coatT <= 0) { this.rimed = true; this._tellCoat(true); } }
  }
  shed() { if (!this.rimed) return; this.rimed = false; this.coatT = this.def.coat.again; this.eyeBoost = Math.max(this.eyeBoost, 1); this.jolt.kick(3, 0, 1); this._tellCoat(false); }
  _tellCoat(on) { this.ctx.events.emit('enemy:rime', { enemy: this, on, pos: this.centre(new Vector3()) }); }
  armour(info) { const k = this.rimed ? this.def.coat.through : 1; return info.weapon === 'salt' ? Math.min(k, (0.6 * this.maxHealth) / Math.max(1, info.amount)) : k; }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, S = d.spray, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.4; this.sprayCd -= dt; this.swingCd -= dt; this.shutCd -= dt; this.repath -= dt; this.jobT -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 7, dt); if (this.st === 'idle' && this.aware) this.set('press'); if (!this.aware) { this.face = null; this.wantCrouch = 0.1; this._look(); if (this.job) this._work(dt); return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'press': {
        this.wantCrouch = 0; if (this.dist < d.swing.range - 0.4 && level && off < 0.8 && this.swingCd <= 0 && this.canHit && D.ask(this, 'heavy')) { this.halt(); this.set('lance'); this.struck = false; this.windT = d.swing.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'melee', time: this.windT }); break; }
        if (!this.dry && this.dist < S.from && this.canHit && Math.abs(T.feet.y - this.pos.y) < 2.4 && off < 0.6 && this.sprayCd <= 0 && !this.ctx.player.held && D.ask(this, 'flame')) { this.halt(); this.set('aim'); this.windT = S.time / Math.sqrt(Math.min(1.25, tempo)); this.eyeBoost = 1.3; this.press.kick(4); this.sprayDir = this.bearing; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'spray', time: this.windT }); this.tell('aim'); break; }
        this._look(); if (this.job) { this._work(dt); break; } this._approach(); break; }
      case 'aim': this.speed = 0; this.wantCrouch = 0.2; if (this.stT < this.windT * 0.6) this.sprayDir = this.canSee ? this.bearing : this.sprayDir; this.face = this.sprayDir; if (this.stT >= this.windT) { this.set('spray'); this.hitOnce = false; this.tell('spray'); } break;
      case 'spray': this.speed = 0; this.wantCrouch = 0.25; this.face = this.sprayDir; if (this.stT > S.seconds) { this.tell('end'); D.release(this); this.sprayCd = r.range(...S.rest) / tempo; this.set('press'); } break;
      case 'lance': { this.speed = 0; this.wantCrouch = this.stT < this.windT ? 0.2 : 0.1; if (this.stT < this.windT * 0.65) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'sealer', muzzle: new Vector3().setFromMatrixPosition(this.rig.node('muzzle').matrixWorld), dir: this.platform.dirToWorld(_v.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), new Vector3()) }); if (this.sys.strike(this, { range: d.swing.range + 0.2, arc: 0.8, amount: d.swing.damage, knock: d.swing.knock, up: 2.4, weapon: 'sealer' })) this.ctx.cameraRig.shake(0.4); } if (this.stT > this.windT + 0.65) { D.release(this); this.swingCd = r.range(1, 1.7) / tempo; this.set('press'); } break; }
      case 'shut': this._shut(); break;
    }
  }
  /** At them, but no nearer than the lance likes. */
  _approach() {
    const T = this.T.feet, d = this.def; this.face = this.dist < 13 && this.canSee ? this.bearing : this.going ? null : this.lostT < 6 ? this.bearing : this.face; if (this.repath <= 0) { this.repath = this.rng.range(0.45, 0.75); const stop = this.dry || this.sprayCd > 1.5 ? 1.9 : 4.4; if (this.dist < stop && this.canHit) this.halt(); else if (this.sys.reach(this, T, 3)) this.go(T.x, T.y, T.z, d.walk); else if (!this.going) this._near(); } this.speed = this.going ? (this.dist > 9 || !this.canSee || this.dry ? d.run : d.walk) : 0;
  }
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), this.pos.y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 7, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); } }
  tell(stage) { this.nozzle(_m, _d); this.ctx.events.emit('enemy:spray', { enemy: this, stage, pos: _m.clone(), dir: this.platform.dirToWorld(_v.set(-Math.sin(this.sprayDir), -0.12, -Math.cos(this.sprayDir)), new Vector3()).normalize() }); }

  // ── holes
  _open(j) { return j.s.holes.includes(j.h) && (j.h.state === 'open' || (j.started && j.h.state === 'skin')) && j.s.state !== 'water'; }
  /** Is there a hole within reach that nobody sees to? */
  _look() {
    if (this.job) { if (!this._open(this.job)) this._drop(); return; } if (this.dry || this.jobT > 0 || this.shutCd > 0 || !this.nav.works) return; this.jobT = 0.5; const p = this.pos, N = this.nav, R = this.def.shut; let best = null, bs = R.range; for (const q of N.sheets) for (const h of q.src?.holes ?? []) { if (h.state !== 'open' || (h.t < 2.5 && h.t > 0)) continue; const o = taken.get(h); if (o && o !== this && o.alive && o.job?.h === h) continue; const x = h.rect ? (h.rect[0] + h.rect[2]) / 2 : h.x, z = h.rect ? (h.rect[1] + h.rect[3]) / 2 : h.z, r = h.rect ? Math.max(h.rect[2] - h.rect[0], h.rect[3] - h.rect[1]) / 2 : h.r, s = Math.max(0, Math.hypot(x - p.x, z - p.z) - r); if (s < bs && Math.abs(q.def.level - p.y) < 1.5) { bs = s; best = { h, s: q.src, q, x, z, r, started: false, t: 0 }; } } if (!best) return; this.job = best; taken.set(best.h, this); this.repath = 0;
  }
  _drop() { if (this.job && taken.get(this.job.h) === this) taken.delete(this.job.h); this.job = null; if (this.st === 'shut') { this.tell('end'); this.set(this.aware ? 'press' : 'idle'); } this.shutCd = 0.8; }
  /** On its way there. */
  _work(dt) {
    const j = this.job, p = this.pos, R = this.def.shut, l = Math.hypot(j.x - p.x, j.z - p.z); j.t += dt; if (j.t > 12) { this.shutCd = 4; this._drop(); this.shutCd = 4; return; } this.face = l < j.r + R.near + 1 ? Math.atan2(p.x - j.x, p.z - j.z) : null;
    if (l < j.r + R.near && this.nav.sees(p.x, p.y + 1.3, p.z, j.x, j.q.def.level + 0.4, j.z, true)) { this.halt(); if (Math.abs(wrapPi(this.face - this.yaw)) < 0.35) { this.sprayDir = this.face; this.set('shut'); this.tell('spray'); } return; }
    if (this.repath <= 0) { this.repath = 0.8; const N = this.nav, n0 = N.nearest(this.cls, p.x, p.y, p.z, 1.5), k = (j.r + R.near * 0.7) / (l || 1), n = n0 < 0 ? -1 : N.nearest(this.cls, j.x + (p.x - j.x) * k, j.q.def.level, j.z + (p.z - j.z) * k, 3.5, N.comp[this.cls][n0]); if (n < 0) { this._drop(); this.shutCd = 4; return; } N.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, this.def.run); } this.speed = this.def.run;
  }
  /** A second and a half of brine, and there is a lid on it. */
  _shut() {
    const j = this.job; this.speed = 0; this.wantCrouch = 0.3; if (!j || !this._open(j)) { if (j) this._drop(); else this.set('press'); return; } this.face = this.sprayDir; const T = this.def.shut.time; if (!j.started && this.stT >= LEAD) { j.started = true; const S = this.ctx.convoyArt?.sheets; if (S?.shut) S.shut(this.platform.id, j.q.id, j.h, { by: 'enemy', seconds: T - LEAD }); else { j.h.state = 'skin'; j.h.t = Math.min(T - LEAD, ICE.skin); } }
    if (this.stT > T + 0.1) this._drop();
  }

  // ── the lance
  nozzle(at, dir) { const e = this.rig.node('muzzle').matrixWorld; at.setFromMatrixPosition(e); dir.set(0, 0, -1).transformDirection(e); this.fireFrom(_w); if (!this.sys.sight.clear(_w, at, true)) at.copy(_w); }
  /** Whoever stands in the fan while it is on, once: ten, and fast by the feet. */
  late() {
    const k = this.rig.look; if (k) k.core = this.dry ? 0.2 : (2.2 + (this.st === 'aim' ? 7 * clamp01(this.stT / this.windT) : this.st === 'spray' || this.st === 'shut' ? 6 : 0)) * this.farGlow; if (this.st !== 'spray' || this.hitOnce) return; const S = this.def.spray, p = this.sys.player, f = this.T.feet, dx = f.x - this.pos.x, dz = f.z - this.pos.z, l = Math.hypot(dx, dz); if (!p.alive || this.astray || l > Math.min(S.range, 1 + this.stT * JET) || Math.abs(f.y - this.pos.y) > 2.4) return; if (l > 1.2 && Math.abs(wrapPi(Math.atan2(-dx, -dz) - this.sprayDir)) > S.half) return; this.fireFrom(_w); if (!this.sys.sight.clear(_w, p.chest, true)) return;
    this.hitOnce = true; this.sys.hitPlayer(this, S.damage, this.platform.dirToWorld(_d.set(dx / (l || 1), 0, dz / (l || 1)), new Vector3()), 'sealer', 'cold'); const P = this.ctx.player; if (P.alive !== false && !P.dashing) P.hold?.({ seconds: S.hold, by: 'sealer' });
  }

  // ── getting hurt
  flinch(dir, a, info) {
    this.body.hit(dir, clamp(a / 60, 0.12, 1.2) * force(info), info.zone, this.sideOf(info.point)); this.jolt.kick(a * 0.01, 0, 0); if (info.weapon === 'salt') { this.shed(); this.jolt.kick(7, 0, 2); this.body.hs.kick(-3); this.stagger(2); this.sys.impact(this, 1); return; }
    if (info.zone === 'core' && !this.dry) { this.eyeBoost = Math.max(this.eyeBoost, 0.6); if ((this.tankHp -= a) <= 0) return this.burst(info); } if (a > 100 || info.type === 'explosive' || (info.weapon === 'longbow' && a > 45)) this.stagger(clamp(0.35 + a / 280, 0.45, 0.9)); else if (info.zone === 'head') this.eyeBoost = Math.max(this.eyeBoost, 0.6);
  }
  /** Three hundredweight of brine down its own back. It stands in it. */
  burst(info) {
    this.dry = true; this.shed(); this._drop(); const n = this.rig.node('tank'), at = new Vector3().setFromMatrixPosition(n.matrixWorld), out = this.platform.dirToWorld(_v.set(Math.sin(this.yaw), 0.5, Math.cos(this.yaw)), new Vector3()).normalize(); this.tankBox.enabled = false; this.sys.sound('sealer_tank_burst', { pos: at.clone() }); this.sys.wrecks.add(this, { only: ['tank'], breaks: 'all', impulse: { at: this.platform.toLocal(at, new Vector3()), dir: this.platform.dirToLocal(out, new Vector3()), k: 420 }, limp: true }); this.plates.stumps.push(this.rig.node('chest')); this.body.hs.kick(-4); this.jolt.kick(9, 2, 0);
    const K = this.def.tank; if (this.nav.works) this.sys.works.hold(this, { seconds: K.off, hurt: K.hurt, /** Its own doing; the effects go by that. */ by: 'tank' }); else this.stagger(K.off);
  }
  cancel() { if (this.st === 'spray' || this.st === 'shut') this.tell('end'); this.job = null; if (this.st !== 'idle') this.set('press'); this.repath = 0; this.sprayCd = Math.max(this.sprayCd, 0.7); }
  blocked() { this.repath = 0.5; if (this.job) { this._drop(); this.shutCd = 3; } } flushed() { if (this.st === 'aim' || this.st === 'spray') { if (this.st === 'spray') this.tell('end'); this.sys.director.release(this); this.set('press'); } }
  onAware() { this.eyeBoost = 1.4; this.repath = 0; this.press.kick(3); }
  cleanup() { if (this.st === 'spray' || this.st === 'shut') this.tell('end'); this.job = null; }
  deathDelay(i) { if (i.type === 'explosive') return 0; this.final = 'kneel'; return this.rng.range(0.7, 1); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['forearm_r', 'upperarm_l', 'head', 'shin_l', 'tank']).slice(0, r.int(1, 2)); o.stiff = 0.5; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; this.down = false; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.body.land(this._sync(), 1); this.crouch = 1; this.sys.impact(this, 1); this.ctx.cameraRig.shake(0.35, { pos: this.centre(new Vector3()), radius: 28 }); } return false; } this.crouch = damp(this.crouch, this.stT > 0.4 ? 0 : 1, 5, dt); return this.stT > 1; }
  landed() { this.body.land(this._sync(), 0.8); this.sys.impact(this, 0.8); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.fYaw = this.yaw; this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, t = this.stT, st = live ? this.st : '', haul = this.mode === 'intro' && this.intr === 'climb'; B.clearPose(); b.air = haul || (this.mode === 'intro' && this.intr === 'drop' && !this.down) || this.airborne; b.tuck = b.air ? 0.3 : 0; b.crouch = this.crouch;
    const know = this.aware && live && this.lostT < 6, at = this.canSee ? T.chest : _v.copy(this.last).setY(this.last.y + 1.2), tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.35, this.id) * 0.7, pt = know ? Math.atan2(at.y - this.pos.y - 1.55, Math.hypot(tx, tz) || 1) : -0.08; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-8 * dt)); this.gazePitch = damp(this.gazePitch, pt, 8, dt);
    const hot = st === 'aim' || st === 'spray' || st === 'shut', goal = hot ? this.sprayDir + (st === 'aim' ? 0 : Math.sin(t * 8.5) * this.def.spray.half * 0.75) : know ? this.yaw + clamp(this.gazeYaw, -0.7, 0.7) : this.yaw; this.fYaw = wrapPi(this.fYaw + clamp(wrapPi(goal - this.fYaw), -7 * dt, 7 * dt)); this.fPitch = damp(this.fPitch, st === 'shut' ? -0.42 : hot ? -0.14 : clamp(this.gazePitch, -0.4, 0.4), 9, dt); this.aim = damp(this.aim, hot ? 1 : st === 'lance' ? 0.7 : live && know && this.dist < 13 && this.stun <= 0 ? 0.45 : 0, hot ? 11 : 5, dt); const lead = clamp(wrapPi(this.fYaw - this.yaw), -0.9, 0.9);
    b.aimYaw = lead; b.aimPitch = clamp(this.gazePitch, -0.4, 0.4); b.aimW = 0.15 + 0.55 * this.aim; b.look.yaw = clamp(this.gazeYaw, -1.2, 1.2); b.look.pitch = clamp(this.gazePitch, -0.7, 0.5); b.look.w = live ? 0.95 : 0.1; const j = this.jolt.update(dt), pr = this.press.update(dt); p.cPitch += j.x * 0.05 + pr * 0.02; p.cYaw += j.y * 0.03 - 0.22 * this.aim; p.cRoll += j.z * 0.05; let jab = 0;
    if (st === 'aim') { const u = clamp01(t / this.windT); p.z += 0.12 * u; p.cPitch += 0.14 * Math.sin(u * Math.PI); } else if (st === 'spray' || st === 'shut') { p.z += 0.05 + noise1(this.t * 22, 3) * 0.008; p.cPitch += noise1(this.t * 18, 4) * 0.016; } else if (st === 'lance') { const u = t / this.windT; jab = keys(u, [[0, 0], [0.7, -0.9], [1.02, 1], [1.4, 0.8], [2.2, 0]]); p.z += keys(u, [[0, 0], [0.7, 0.14], [1.02, -0.24], [2.2, 0]]); p.cYaw += keys(u, [[0, 0], [0.7, -0.45], [1.02, 0.4], [2.2, 0]]); p.sPitch += keys(u, [[0, 0], [0.7, 0.1], [1.02, -0.3], [2.2, 0]]); }
    if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 1.8); if (this.iced) { p.cYaw += noise1(this.t * 5, 7) * 0.2; p.cRoll += noise1(this.t * 6, 8) * 0.12; p.sPitch -= 0.12; } else { this.crouch = damp(this.crouch, 0.7 * k, 9, dt); p.sPitch -= 0.28 * k; p.cRoll += noise1(this.t * 3.4, 7) * 0.16 * k; p.hPitch -= 0.35 * k; } b.look.w *= 1 - 0.7 * k; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 1.4); const u = this.sag; b.crouch = 1.2 * u; p.sPitch -= 0.4 * u; p.hPitch -= 0.6 * u; p.cRoll += noise1(this.t * 9, 3) * 0.1; } B.torso(dt, b); this.arms(lead, jab, b.air); B.finish(b); const tk = this.rig.node('tank'); if (!this.dry) pyr(j.x * 0.02 + noise1(this.t * 9, 5) * (hot ? 0.012 : 0.002), 0, j.z * 0.02, tk.quaternion);
    // The coat: there in a crackle from the joints outwards, gone at one blow.
    const want = this.rimed && live ? 1 : this.rimed ? this.coatK : !this.dry && this.coatT < 0.9 ? 0.55 * (1 - this.coatT / 0.9) : 0; this.coatK = want < this.coatK ? (this.rimed ? want : Math.max(want, this.coatK - dt * 9)) : damp(this.coatK, want, 5, dt); const k = smoothstep(0, 1, this.coatK); for (const n of COATS) this.rig.node(n).scale.setScalar(k < 0.02 ? 0 : 0.82 + 0.18 * k);
  }
  arms(lead, jab, air) {
    const B = this.body, R = B.arms.r, L = B.arms.l, w = clamp01(this.aim * 1.25), grab = this.mode === 'intro' && this.intr === 'climb' ? this.site.grab ?? 0 : 0; pyr(this.fPitch * w - 0.5 * (1 - w), lead * w + 0.5 * (1 - w), 0, _qa); _p.set(-0.04, -0.52, -0.22 - 0.42 * Math.max(jab, -0.5)).applyQuaternion(pyr(0, lead, 0, _q)); _h.set(-0.04, -0.66, -0.12).applyQuaternion(B.CQ); _h.lerp(_p, w).add(R.S); if (air) _h.y += 0.1; if (grab > 0) { this._hold(1, _p); _h.lerp(_p, grab); } _pole.set(0.85, -0.35, 0.55).applyQuaternion(B.CQ); B.arm('r', _h, _qa, _pole);
    if (grab > 0) { _h.set(-0.12, -0.7, -0.06).applyQuaternion(B.CQ).add(L.S); this._hold(-1, _p); _h.lerp(_p, grab); pyr(-0.2, 0, -0.1, _qb).premultiply(B.CQ); } else { _h.copy(this.oGrip).applyQuaternion(R.Q).add(R.H); _qb.copy(R.Q).multiply(pyr(0.1, 0.2, 0.9, _q)); } _pole.set(-0.8, -0.55, 0.35).applyQuaternion(B.CQ); B.arm('l', _h, _qb, _pole);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
}
