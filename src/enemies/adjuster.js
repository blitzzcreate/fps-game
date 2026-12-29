// Adjuster: a loss adjuster. It carries a block of the ship's ballast in both arms, nothing gets through that, and it is all that holds it down: it walks bent over it, slowly, and throws it. Then it is as light as an empty suit,
// skips off to the nearest rack for another, and any wind takes it with it.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), UP = new Vector3(0, 1, 0);
const LOADED = { hip: 0.95, crouchDrop: 0.44, stride: (v) => clamp(0.55 + 0.32 * v, 0.6, 1.5), duty: [0.7, 0.55], lift: 0.09, bob: 0.018, sway: 0.13, twist: 0.05, walk: 1.5, run: 5.4, kick: 1.5, hunch: 0.04, crouchHunch: 0.3, toeOut: 0.24, stepTime: 0.5, springK: 150, springC: 11, lean: 0.8, headMax: 0.95, crouchRate: 7 };
/** Without the block: long floating strides on the balls of its feet. */
const BARE = { ...LOADED, stride: (v) => clamp(0.8 + 0.42 * v, 0.9, 3), duty: [0.52, 0.34], lift: 0.24, bob: 0.075, sway: 0.03, twist: 0.2, kick: 0.25, hunch: 0.02, toeOut: 0.08, stepTime: 0.26, springK: 90, springC: 7 };
/** The block in its arms: middle of it, root space. Where the hands are on it. */
const HOLD = new Vector3(0, 1.08, -0.74), GRIP = 0.54;

export class Adjuster extends Robot {
  build() {
    this.gait = { ...LOADED }; this.body = new Biped(this.rig, this.gait, (l, k) => { const b = this.held; this.sys.step(this, l.pos, b ? 0.7 + 0.3 * k : 0.12 + 0.15 * k); const d = this.dist; if (b && d < 12) this.ctx.cameraRig.shake(0.05 * (1 - d / 12) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    /** held (in its arms), gone (thrown, or shot to pieces) */ this.block = 'held'; this.blockHp = this.blockMax = this.def.block.health * this.ctx.difficulty.health; this.tokenKind = 'heavy'; this.crouch = 0; this.wantCrouch = 0; this.repath = 0; this.gunCd = this.rng.range(0.8, 1.8); this.meleeCd = 0; this.gazeYaw = 0; this.gazePitch = 0; this.jolt = new SpringV(140, 10); this.shock = new Spring(170, 11); this.at = new Vector3(); this.struck = false; this.rack = null; this.rackT = 0; this.weight = 1; this.raise = 0; this.strain = this.rng.range(2, 5);
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.6, surface: 'armor' }); this.shield = { node: n('block'), type: 'box', c: [0, 0, 0], s: [0.98, 0.7, 0.7], zone: 'block', mult: 1, surface: 'rocksalt' };
    return [this.shield, { node: n('head'), type: 'sphere', c: [0, 0.09, -0.05], r: 0.18, zone: 'head', mult: 2 }, { node: n('chest'), type: 'box', c: [0, 0.31, -0.01], s: [0.84, 0.6, 0.62], zone: 'body', mult: 0.7, surface: 'armor' }, { node: n('pelvis'), type: 'box', c: [0, 0, 0], s: [0.44, 0.32, 0.38], zone: 'body', mult: 0.7, surface: 'armor' },
      ...['l', 'r'].flatMap((s) => { const k = s === 'l' ? -1 : 1; return [limb(`upperarm_${s}`, [0.05 * k, -0.2, 0.04], 0.13, 0.5), limb(`forearm_${s}`, [-0.03 * k, -0.14, -0.15], 0.13, 0.5), limb(`thigh_${s}`, [0.02 * k, -0.19, -0.05], 0.14, 0.5), limb(`shin_${s}`, [0, -0.2, 0.07], 0.12, 0.6)]; })];
  }
  /** With the block in its arms nothing that blows shifts it. */
  get held() { return this.alive && this.block === 'held'; }
  get floats() { return !this.held; }
  mid() { return 1.12 - this.crouch * 0.35; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.7 - this.crouch * 0.35, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  turnRate() { return this.st === 'melee' ? (this.stT > 0.3 ? 0.5 : 3.5) : this.held ? (this.st === 'heave' ? 2.4 : this.def.turn) : this.def.bare.turn; }
  tele(kind, time, o) { this.ctx.events.emit('enemy:telegraph', { enemy: this, kind, time, ...o }); }
  /** World place of the block, or of where it would be. */
  blockAt(out) { return out.setFromMatrixPosition(this.rig.node('block').matrixWorld); }
  tell(stage, pos = null) { this.ctx.events.emit('enemy:block', { enemy: this, stage, pos: pos ?? this.blockAt(new Vector3()) }); }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, held = this.held, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.2; this.gunCd -= dt; this.meleeCd -= dt; this.repath -= dt; this.rackT -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 7, dt);
    if (!this.aware) { this.wantCrouch = held ? 0.2 : 0; this.face = null; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'idle': this.set('press'); break;
      case 'press': {
        this.wantCrouch = held ? 0.2 : 0; if (this.dist < d.melee.range - 0.3 && level && off < 0.8 && this.meleeCd <= 0 && this.canSee && D.ask(this, 'heavy')) { this.halt(); this.set('melee'); this.struck = false; this.windT = d.melee.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.tele('melee', this.windT); break; }
        if (!held && this.rackT <= 0) { this.rackT = 1.5; this.rack = this._rack(); if (this.rack) { this.set('fetch'); this.go(this.rack.x, this.rack.y, this.rack.z, d.run); break; } }
        if (held && this.gunCd <= 0 && this.dist > d.heave.min && this.dist < d.heave.max && this.canHit && off < 0.4 && this._aim() && D.ask(this, 'heavy')) { this.halt(); this.set('heave'); this.windT = d.heave.time / Math.sqrt(Math.min(1.2, tempo)); this.flight = clamp(0.5 + this.dist * 0.045, 0.7, 1.4); this.eyeBoost = 1.2; const pos = this.mark.P.toWorld(this.at, new Vector3()); this.tele('heave', this.windT, { pos: pos.clone() }); this.ring = this.sys.fx('telegraph_circle', { pos, normal: UP.clone(), radius: d.heave.radius, time: this.windT + this.flight, platform: this.mark.P }); break; }
        if (held && this.gunCd <= 0 && this.canHit && this.dist > d.heave.min && this.dist < 11 && (this.patience = (this.patience ?? 0) + dt) < 2.6) { this.halt(); this.face = this.bearing; this.repath = 0; break; } /* near enough: it waits there for its turn */
        if (this.repath <= 0) { this.repath = r.range(0.35, 0.6); if (this.dist < 1.7 && level) this.halt(); else if (this.sys.reach(this, T.feet, 3)) this.go(T.feet.x, T.feet.y, T.feet.z, d.walk); else if (!this.going) this._near(); }
        this.speed = this.going ? (held ? (this.dist > 14 ? d.walk * 1.35 : d.walk) : d.run * 0.85) : 0; this.face = this.canSee && (held || this.dist < 5) ? this.bearing : this.going ? null : this.lostT < 6 ? this.bearing : this.face; break; }
      case 'heave': { // down with it, and up and over
        const u = this.stT / this.windT; this.speed = 0; this.face = this.bearing; this.wantCrouch = u < 0.55 ? 0.75 : 0; if (!held) { this._unring(); D.release(this); this.set('press'); break; } if (u < 0.6 && this._aim()) this.ring?.set?.({ pos: this.mark.P.toWorld(this.at, _w).clone() }); if (u >= 1) { this.throw(); this.set('after'); } break; }
      case 'after': this.speed = 0; this.wantCrouch = 0; if (this.stT > 0.5) { D.release(this); this.rackT = 0; this.set('press'); } break;
      case 'melee': { this.speed = 0; if (this.stT < this.windT * 0.75) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; this.sys.sound('adjuster_swing', { node: this.root }); if (this.sys.strike(this, { range: d.melee.range + 0.2, arc: 0.9, amount: d.melee.damage, knock: d.melee.knock, up: 3, weapon: held ? 'block' : 'arm' })) this.ctx.cameraRig.shake(0.4); } if (this.stT > this.windT + 0.65) { D.release(this); this.meleeCd = r.range(1, 1.8) / tempo; this.set('press'); } break; }
      case 'fetch': { this.wantCrouch = 0; this.speed = d.run; this.face = null; const k = this.rack; if (Math.hypot(this.pos.x - k.x, this.pos.z - k.z) < 0.45 && Math.abs(this.pos.y - k.y) < 0.5) { this.halt(); this.set('lift'); this.got = false; break; } if (!this.going && !this.needPath) { if (this.stT > 0.5) { this.rackT = 1.5; this.set('press'); } else this.go(k.x, k.y, k.z, d.run); } if (this.stT > 12) { this.rackT = 4; this.set('press'); } break; }
      case 'lift': { const L = d.block.lift, u = this.stT / L; this.speed = 0; this.face = this.rack.yaw; this.wantCrouch = u < 0.5 ? 0.9 : 0.2; if (!this.got && u > 0.45) { this.got = true; this.take(); } if (u >= 1) { this.gunCd = r.range(...d.heave.rest) / tempo; this.set('press'); } break; }
    }
  }
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; for (const y of [T.y, this.pos.y, this.platform.size[1]]) { const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 7, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); return; } } }
  /** Nearest rack it can walk to: where to stand, and which way to face. Null if there is none. */
  _rack() {
    const N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return null; const comp = N.comp[this.cls][n0]; let best = null, bs = 1e9; for (const m of this.platform.markersOf('rack')) { const n = N.nearest(this.cls, m.pos.x, m.pos.y, m.pos.z, 1.6, comp); if (n < 0) continue; N.nodePos(n, _v); let s = _v.distanceTo(this.pos); if (this.nav.ship && this.sys.ship.inLane(this.platform, _v.x, _v.y, _v.z)) s += 20; for (const o of this.sys.alive) if (o !== this && o.type === this.type && o.rack && o.st !== 'press' && Math.hypot(o.rack.x - _v.x, o.rack.z - _v.z) < 1) s += 12; if (s < bs) { bs = s; best = { x: _v.x, y: _v.y, z: _v.z, yaw: m.ry }; } } return best;
  }
  /** Where the block is to come down: a little ahead of the player, on whatever they stand on. */
  _aim() { const p = this.sys.player, P = p.platform ?? (this.mark?.P.enabled ? this.mark.P : this.platform), v = this.sys.view(P), m = (this.mark ??= { P }); if (this.astray) return false; m.P = P; const k = p.platform?.def?.skiff ? 0 : 0.45; this.at.copy(v.feet).addScaledVector(p.vel, k); if (P === this.platform) { const f = this.nav.floor(this.at.x, this.at.z, v.feet.y, 0.5, 2.5); if (f === f) this.at.y = f; else this.at.copy(v.feet); } return true; }
  _unring() { this.ring?.stop?.(); this.ring = null; }

  // ── the block
  throw() {
    this.patience = 0; const from = this.blockAt(new Vector3()), H = this.def.heave, P = this.mark.P, ring = this.ring; this.ring = null; this.tell('throw', from.clone()); this.block = 'gone'; this.shield.enabled = false; this._hide(); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'adjuster', muzzle: from.clone(), dir: P.toWorld(this.at, new Vector3()).sub(from).normalize() });
    const sh = this.sys.hazards.lob(this, { from, P, at: this.at, T: this.flight, gravity: H.gravity, radius: H.radius, damage: H.damage, kind: 'saltblock', ring: ring ?? undefined, land: (pos) => this.land_(pos) }); sh.p.radius = 0.3; this.body.leanP.kick(-2.5); this.body.hs.kick(1.6); /* and up it goes */
  }
  /** It has come down. What it does it does within 2.4 m, less towards the edge, and not through a wall. */
  land_(pos) {
    const H = this.def.heave, p = this.sys.player, c = this.ctx; c.cameraRig.shake(0.35, { pos, radius: 20 }); if (!p.alive) return; const d = Math.max(0, Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) - 0.35); if (d > H.radius || Math.abs(p.pos.y - pos.y) > 2 || !c.physics.clearLine(_v.copy(pos).setY(pos.y + 0.6), p.chest)) return;
    const dir = new Vector3(p.pos.x - pos.x, 0, p.pos.z - pos.z); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize(); c.combat.damage(c.player.target, { amount: H.damage * (1 - 0.45 * (d / H.radius)), point: p.chest.clone(), normal: dir.clone().negate(), dir, zone: 'body', weapon: 'heave', team: 'enemy', source: this, type: 'melee', impulse: 5, origin: pos.clone() }); c.player.knockback?.(dir.clone().multiplyScalar(5).setY(2.5));
  }
  take() { this.block = 'held'; this.blockHp = this.blockMax; this.shield.enabled = true; const n = this.rig.node('block'); n.userData.loose = false; this.raise = 1; this.tell('lift', this.platform.toWorld(_v.set(this.pos.x - Math.sin(this.yaw) * 0.8, this.pos.y + 0.6, this.pos.z - Math.cos(this.yaw) * 0.8), new Vector3())); this.body.hs.kick(-1.4); }
  _hide() { const n = this.rig.node('block'); n.userData.loose = true; n.matrixWorld.makeScale(0, 0, 0); }
  smash() { if (!this.held) return; this.tell('break'); this.block = 'gone'; this.shield.enabled = false; this._hide(); this._unring(); this.jolt.kick(7, 0, 2); this.body.hs.kick(2); this.eyeBoost = 2; this.stagger(1); this.rackT = 0.6; }
  damage(info) {
    if (this.held && this.mode !== 'wait') {
      let k = 0; if (info.zone === 'block') k = info.amount; else if (info.type === 'explosive' && info.origin) { this.platform.toLocal(info.origin, _v); if (Math.abs(wrapPi(Math.atan2(-(_v.x - this.pos.x), -(_v.z - this.pos.z)) - this.yaw)) < 1.1) { k = info.amount * 0.7; info = { ...info, amount: info.amount - k }; } }
      if (k > 0) { this.blockHp -= k; this.shock.kick(clamp(k / 14, 0.4, 3)); this.wake(); if (info.zone === 'block') this.ctx.events.emit('enemy:shield', { enemy: this, point: info.point, block: clamp01(this.blockHp / this.blockMax) }); if (this.blockHp <= 0) this.smash(); if (info.zone === 'block') return { dealt: 0, killed: false, blocked: true }; }
    } return super.damage(info);
  }
  armour() { return this.held ? 1 : this.def.bare.weak; }
  flinch(dir, a, info) { const light = !this.held; this.body.hit(dir, clamp(a / (light ? 28 : 60), 0.12, light ? 2.4 : 1.2) * force(info), info.zone, this.sideOf(info.point)); if (a > 110 || info.type === 'explosive' || (info.weapon === 'longbow' && a > 45)) this.stagger(clamp(0.35 + a / 300, 0.45, 0.9)); else if (info.zone === 'head') this.eyeBoost = Math.max(this.eyeBoost, 0.6); if (light) { this.platform.dirToLocal(info.dir ?? UP, _v); this.shove(_v.x, _v.z, clamp(a / 20, 0.4, 3)); } }
  cancel() { this._unring(); if (this.st !== 'idle') this.set('press'); this.repath = 0; this.gunCd = Math.max(this.gunCd, 0.4); }
  blocked() { this.repath = 0.4; } flushed() { if (this.st !== 'idle' && this.st !== 'press' && this.st !== 'fetch') { this._unring(); this.sys.director.release(this); this.set('press'); } }
  onAware() { this.eyeBoost = 1.4; this.repath = 0; }
  cleanup() { this._unring(); this.shield.enabled = false; }
  deathDelay(i) { if (i.type === 'explosive' || i.type === 'gust') return 0; this.final = i.zone === 'head' ? 'nod' : 'kneel'; return this.rng.range(0.6, 0.9); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['forearm_r', 'upperarm_l', 'shin_l', 'head']).slice(0, r.int(1, 2)); const a = this.yaw + r.range(-0.4, 0.4); if (this.block === 'held') { o.topple = { x: -Math.sin(a), z: -Math.cos(a), k: 1.3 }; o.stiff = 0.4; } /* over it, forwards */ } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; this.down = false; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.body.land(this._sync(), 1); this.crouch = 1; this.sys.impact(this, 1); this.ctx.cameraRig.shake(0.35, { pos: this.centre(new Vector3()), radius: 28 }); } return false; } this.crouch = damp(this.crouch, this.stT > 0.45 ? 0.2 : 1, 5, dt); return this.stT > 1; }
  landed() { this.body.land(this._sync(), this.held ? 0.9 : 0.4); this.sys.impact(this, this.held ? 0.9 : 0.15); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, t = this.stT, st = live ? this.st : '', haul = this.mode === 'intro' && this.intr === 'climb', held = this.block === 'held'; B.clearPose(); const w = (this.weight = damp(this.weight, held ? 1 : 0, 6, dt)), g = w > 0.5 ? LOADED : BARE; for (const k in g) if (this.gait[k] !== g[k]) this.gait[k] = typeof g[k] === 'number' && k !== 'hip' ? damp(this.gait[k], g[k], 8, dt) : g[k];
    b.air = haul || (this.mode === 'intro' && !this.down && this.intr === 'drop') || this.airborne; b.tuck = b.air ? 0.3 : 0; b.crouch = this.crouch; const know = this.aware && live, at = this.canSee ? T.chest : _v.copy(this.last).setY(this.last.y + 1.2), tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.3, this.id) * 0.6, pt = know ? Math.atan2(at.y - this.pos.y - 1.7, Math.hypot(tx, tz) || 1) : -0.1; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-8 * dt)); this.gazePitch = damp(this.gazePitch, pt, 8, dt);
    b.aimYaw = clamp(this.gazeYaw, -0.6, 0.6); b.aimPitch = clamp(this.gazePitch, -0.5, 0.5); b.aimW = know && this.stun <= 0 ? 0.3 * (1 - 0.6 * w) : 0.05; b.look.yaw = clamp(this.gazeYaw, -1.2, 1.2); b.look.pitch = clamp(this.gazePitch, -0.7, 0.6); b.look.w = live ? 0.95 : 0; const j = this.jolt.update(dt); p.cPitch += j.x * 0.05; p.cYaw += j.y * 0.03; p.cRoll += j.z * 0.05;
    // Bent back against the load, knees giving a little at every step, a tremor now and then; bolt upright without it.
    const strain = w * Math.max(0, noise1(this.t * 0.35, this.id + 3)) * (0.6 + 0.4 * Math.sin(this.t * 31)); p.sPitch += 0.16 * w; p.cPitch += 0.05 * w - 0.02 * (1 - w); p.y -= 0.045 * w + strain * 0.012; p.z += 0.09 * w; p.cRoll += strain * 0.02; if (!held && !b.air) { p.hRoll += Math.sin(B.phase * 6.28) * 0.06 * clamp01(B.speed / 3); p.y += 0.02; }
    let lift = 0, push = 0, back = 0; if (st === 'heave') { const u = clamp01(t / this.windT); lift = keys(u, [[0, 0], [0.5, -0.42], [0.86, 1.32], [1, 1.2]]); push = keys(u, [[0, 0], [0.5, -0.12], [0.84, -0.5], [1, 0.25]]); p.sPitch += keys(u, [[0, 0], [0.5, -0.3], [0.84, 0.34], [1, -0.1]]); p.cPitch += keys(u, [[0, 0], [0.5, -0.12], [0.84, 0.2], [1, -0.15]]); b.look.pitch += 0.1; }
    else if (st === 'after') { back = 1 - smoothstep(0.1, 0.5, t); p.sPitch -= 0.35 * back; p.cPitch -= 0.2 * back; p.y += 0.05 * back; }
    else if (st === 'melee') { const u = t / (this.windT || 0.5); p.cYaw += keys(u, [[0, 0], [0.75, 0.62], [1.02, -0.7], [1.5, -0.5], [2.3, 0]]); p.sPitch += keys(u, [[0, 0], [0.75, 0.1], [1.02, -0.26], [2.3, 0]]); lift = keys(u, [[0, 0], [0.75, 0.25], [1.02, 0.12], [2.2, 0]]); push = keys(u, [[0, 0], [0.75, -0.1], [1.02, 0.3], [2.2, 0]]); }
    else if (st === 'lift') { const u = clamp01(t / this.def.block.lift); lift = keys(u, [[0, -0.5], [0.45, -0.55], [1, 0]]); p.sPitch -= keys(u, [[0, 0.1], [0.4, 0.42], [1, 0]]); }
    if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 1.8); this.crouch = damp(this.crouch, (held ? 0.9 : 0.3) * k, 9, dt); p.sPitch += (held ? -0.2 : 0.3) * k; p.cRoll += noise1(this.t * 3.4, 7) * (held ? 0.14 : 0.35) * k; p.hPitch -= 0.3 * k; b.look.w *= 1 - 0.7 * k; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 1.5); const u = this.sag; b.crouch = 1.2 * u; p.sPitch -= 0.38 * u; p.hPitch -= 0.7 * u; p.cRoll += noise1(this.t * 9, 3) * 0.1; }
    B.torso(dt, b); const s = this.shock.update(dt), n = this.rig.node('block'), cy = clamp(p.cYaw + (b.aimW ? this.gazeYaw * 0.15 : 0), -1, 1); // the block goes with the chest
    _p.copy(HOLD); _p.y += (B.P.y - LOADED.hip) * 0.9 + lift * 0.95 + Math.min(0, s * 0.01); _p.z -= push * 0.55 - Math.abs(s) * 0.008; if (lift > 0.3 && st === 'heave') _p.z += (lift - 0.3) * 0.7; _qa.setFromAxisAngle(UP, cy * 0.9); _p.applyQuaternion(_qa); pyr(0.06 - 0.25 * Math.max(0, lift), 0, B.leanR.x * 0.6 + strain * 0.02, _qb); _qa.multiply(_qb); if (held) { n.position.copy(_p); n.quaternion.copy(_qa); }
    const grab = haul ? this.site.grab ?? 0 : 0, near = held ? 1 : st === 'lift' ? smoothstep(0, 0.35, t) : st === 'after' ? back : 0, swing = clamp01(B.speed / 3); for (const [k, side] of SIDES) {
      const S = B.arms[k].S; _h.set(0.16 * side, -0.62, -0.05 - Math.cos(B.phase * 6.28 + (side > 0 ? Math.PI : 0)) * 0.26 * swing).applyQuaternion(B.CQ).add(S); if (!held && st === 'melee') { const u = t / (this.windT || 0.5), e = side > 0 ? 1 : 0.4; _h.x += keys(u, [[0, 0], [0.75, 0.25], [1.02, -0.45], [2.2, 0]]) * e; _h.y += keys(u, [[0, 0], [0.75, 0.5], [1.02, 0.35], [2.2, 0]]) * e; _h.z += keys(u, [[0, 0], [0.75, 0.2], [1.02, -0.6], [2.2, 0]]) * e; } if (b.air && !held) { _h.set(0.55 * side, 0.1 + 0.15 * Math.sin(this.t * 13 + side), -0.1).applyQuaternion(B.CQ).add(S); } _qb.copy(B.CQ).multiply(pyr(0.2, 0, 0.1 * side, _q));
      if (near > 0) { _w.set(GRIP * side, -0.05, 0.06).applyQuaternion(_qa).add(_p); _h.lerp(_w, near); _qb.slerp(_q.copy(_qa), near); } if (grab > 0 && !(held && side > 0)) { this._hold(side, _w); _h.lerp(_w, grab); } _pole.set(0.9 * side, -0.35, 0.5).applyQuaternion(B.CQ); B.arm(k, _h, _qb, _pole);
    } B.finish(b);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  late() {}
}
const SIDES = [['l', -1], ['r', 1]];
