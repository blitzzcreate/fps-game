// Verger: an attendant of the minster, and its umbrella is of lead. It goes about with the others and keeps them dry, the mason first, and with them the stones they stand behind: what would fall there runs off. Held before it, it is a shield; behind it, or from below, there is only a thin man in a gown.
// A stream that fills it for as long as a spout runs is too much for it: down on one knee, the lead inside out. It carries no gun. It has a handbell, which hurts, and which somebody always comes to.
import { Vector3, Quaternion } from 'three';
import { SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js'; import { MELT } from '../world/layout.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _pole = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 0.955, crouchDrop: 0.5, stride: (v) => clamp(0.6 + 0.34 * v, 0.66, 2.1), duty: [0.64, 0.46], lift: 0.1, bob: 0.016, sway: 0.035, twist: 0.1, walk: 1.6, run: 4.4, kick: 0.5, hunch: 0.05, crouchHunch: 0.5, toeOut: 0.16, stepTime: 0.3, headMax: 1.35 };
/** Grip to crown of the umbrella; how far its sheets hang below the crown; how far a sheet swings when it turns inside out; how far it is held forward as a shield. */
const SHAFT = 1.15, DROOP = 0.4, TURN = 0.95, SHIELD = 0.76, GORES = Array.from({ length: 8 }, (_, i) => `gore_${i + 1}`);

export class Verger extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => this.sys.step(this, l.pos, 0.14 + 0.2 * k)); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.tokenKind = 'bell';
    /** state: 'up', 'full' (more than it can hold) or 'broken' (inside out); up: is it a roof just now? fill: 0..1. */ this.umbrella = { state: 'up', up: true, fill: 0 }; this.shade = { platform: this.platform.id, x: 0, y: 0, z: 0, r: this.def.umbrella.radius, on: false, enemy: this }; this.tilt = 0.2; this.turnT = 0; this.above = 0;
    this.crouch = 0; this.wantCrouch = 0; this.repath = 0; this.bellCd = this.rng.range(1.2, 2.6); this.callCd = this.rng.range(3, 6); this.calls = 0; this.ward = null; this.wardT = 0; this.wave = null; this.gazeYaw = 0; this.gazePitch = 0; this.jolt = new SpringV(150, 11); this.umb = new SpringV(120, 9); this.swing = 0; this.final = null; this.side = this.rng.sign(); this.rig.node('pool').scale.setScalar(0);
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.8 }); this.lead = { node: n('canopy'), type: 'box', c: [0, -0.2, 0], s: [2.05, 0.4, 2.05], zone: 'umbrella', mult: 1, surface: 'lead' };
    return [{ node: n('umbrella'), type: 'capsule', c: [0, 0.5, 0], r: 0.055, h: 1.0, zone: 'core', mult: 2, surface: 'metal' }, { node: n('hand_r'), type: 'sphere', c: [0, 0, 0], r: 0.1, zone: 'core', mult: 2, surface: 'metal' }, this.lead, { node: n('head'), type: 'sphere', c: [0, 0.1, -0.03], r: 0.16, zone: 'head', mult: 2 }, { node: n('chest'), type: 'box', c: [0, 0.17, 0], s: [0.46, 0.44, 0.3], zone: 'body', mult: 1 }, { node: n('pelvis'), type: 'box', c: [0, -0.1, 0.02], s: [0.36, 0.42, 0.32], zone: 'body', mult: 1 },
      ...['l', 'r'].flatMap((s) => [limb(`upperarm_${s}`, [0, -0.16, 0.03], 0.075, 0.4), limb(`forearm_${s}`, [0, -0.15, -0.05], 0.085, 0.38), limb(`thigh_${s}`, [0, -0.2, -0.04], 0.09, 0.46), limb(`shin_${s}`, [0, -0.2, 0.05], 0.08, 0.5)])];
  }
  mid() { return 0.98 - Math.min(1, this.crouch) * 0.4; }
  set(s) { this.st = s; this.stT = 0; }
  turnRate() { return this.pinned ? 0 : this.def.turn; }
  /** On its knee under a lead bowl of water. */
  get pinned() { return this.st === 'pinned' && this.alive; }
  /** A stream does not throw it over: it has something to hold up against it. */
  get unmoved() { return this.umbrella.up || this.pinned; }

  // ── the umbrella
  tell(state) { this.umbrella.state = state; this.ctx.events.emit('enemy:umbrella', { enemy: this, state, pos: this.crown(new Vector3()) }); }
  /** World place of its crown. */
  crown(out) { return out.setFromMatrixPosition(this.rig.node('canopy').matrixWorld); }
  /** What falls on it, once a tick: called by Minster.tick(). A whole run of a spout is more than it can carry. */
  onWet(w, dt) {
    const U = this.umbrella, D = this.def.umbrella; if (!U.up) { this.above = 0; return; } this.crown(_w); _w.y += 0.3; this.above = this.ctx.physics.melt?.wet?.(_w) || 0; if (this.above === 'stream') { U.fill = Math.min(1, U.fill + dt / (MELT.run * D.full)); this.umb.kick(noise1(this.t * 21, 4) * 0.5, 0, noise1(this.t * 19, 5) * 0.5); this.wadeK = 0.3; if (U.fill >= 1) this.pin(); } else U.fill = Math.max(0, U.fill - dt * D.drain);
  }
  pin() { if (this.pinned || !this.alive) return; this.sys.director.release(this); this.halt(); this.stun = 0; this.set('pinned'); this.umbrella.up = false; this.shade.on = false; this.lead.enabled = false; this.turnT = 0; this.washT = this.def.umbrella.pinned; this.eyeBoost = 1.6; this.body.hs.kick(-3); this.tell('full'); }
  _turned() { this.tell('broken'); this.umb.kick(8, 0, 2); this.jolt.kick(5, 0, 1); this.sys.impact(this, 0.4); }
  _mend() { this.umbrella.up = true; this.umbrella.fill = 0; this.lead.enabled = true; this.umb.kick(-6, 0, 0); this.tell('up'); this.set('escort'); this.bellCd = Math.max(this.bellCd, 1); }
  /** Is a spout about to run over it? That it sees at once: it is what it is there for. */
  _warned() { if (!this.nav.minster || !this.alive) return false; for (const q of this.sys.minster.lanes(this.platform)) if (q.kind === 'stream' && Math.hypot(q.ring[0] - this.pos.x, q.ring[1] - this.pos.z) < q.ring[2] + 0.8) return true; return false; }
  /** The roof it makes, for whoever asks (Minster.shades, physics.melt). */
  _shade() { const s = this.shade, on = this.alive && this.umbrella.up && (this.mode === 'live' || this.mode === 'intro') && !this.toss; this.sys.minster.shadeUp(s); s.on = on; if (!on) return; this.crown(_w); s.x = _w.x; s.z = _w.z; s.y = _w.y - DROOP; }

  // ── brain
  think(dt) {
    const T = this.T, D = this.def, S = this.sys, tempo = this.ctx.difficulty.tempo, B = D.bell, p = this.pos; this.bellCd -= dt; this.callCd -= dt; this.repath -= dt; this.wardT -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 8, dt);
    if (this.st === 'pinned') { this.speed = 0; this.wantCrouch = 1.15; this.turnT += dt; if (this.umbrella.state === 'full' && this.turnT > 0.3) this._turned(); if (this.turnT > D.umbrella.pinned) this._mend(); return; }
    this.wantCrouch = this.above === 'stream' ? 0.25 + 0.35 * this.umbrella.fill : 0; if (!this.aware) { this.face = null; if (this.wardT <= 0) this._ward(); if (this.ward) this._keep(D.walk); else this.speed = this.going ? D.walk : 0; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    if (this.st === 'idle') this.set('escort'); const g = S.danger(this, 4.4); if (g && this.st === 'escort') { this.flee = S.view(this.platform) && this.platform.toLocal(g.pos, _v).clone(); this.fleeT = 0.7; } if ((this.fleeT = (this.fleeT ?? 0) - dt) > 0) { this.face = this.bearing; return; }
    switch (this.st) {
      case 'escort': {
        this.face = this.canSee || this.lostT < 5 ? this.bearing : null; if (this.wardT <= 0) this._ward(); const near = this.dist < B.radius - 0.6 && Math.abs(T.feet.y - p.y) < 1.5; if (this.bellCd <= 0 && near && this.canSee && S.director.ask(this, 'bell')) { this.halt(); this.set('bell'); this.windT = B.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.2; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'bell', time: this.windT, pos: this.centre(new Vector3()), radius: B.radius }); break; }
        if (this.dist < 3.2 && this.canSee) this._back(); else if (this.bellCd <= 0.4 && this.dist < (this.ward ? 14 : 40) && S.reach(this, T.feet, 3)) { if (this.repath <= 0) { this.repath = 0.45; this.go(T.feet.x, T.feet.y, T.feet.z, D.run); } this.speed = this.dist < B.radius - 1.2 ? 0 : D.run * 0.8; } else if (this.ward) this._keep(this.ward.speed > 2 ? D.run : D.walk * 1.3); else this._loiter(); break; }
      case 'bell': this.speed = 0; this.face = this.bearing; if (this.stT >= this.windT) { this.ring(); this.set('rung'); } break;
      case 'rung': this.speed = 0; if (this.stT > 0.55) { S.director.release(this); this.bellCd = this.rng.range(...B.rest) / tempo; this.repath = 0; this.halt(); this.set('escort'); } break;
      default: this.set('escort');
    }
  }
  /** Whom to keep dry: the mason while it has its coat, else whoever is nearest and has no umbrella of his own. Two never keep the same one. */
  _ward() {
    this.wardT = this.rng.range(0.8, 1.4); let best = null, bs = 1e9; const taken = new Set(); for (const r of this.sys.alive) if (r !== this && r.type === 'verger' && r.ward) taken.add(r.ward); for (const r of this.sys.alive) { if (r === this || r.type === 'verger' || r.def.flies || r.platform !== this.platform || r.mode !== 'live' || r.toss || Math.abs(r.pos.y - this.pos.y) > 1.5) continue; const d = r.pos.distanceTo(this.pos); if (d > this.def.keep) continue; const s = d + (taken.has(r) ? 14 : 0) + (r === this.ward ? -3 : 0) - (r.coated ? 12 : 0) - (this.sys.minster.on && r.soaked ? 4 : 0); if (s < bs) { bs = s; best = r; } } this.ward = best;
  }
  /** Beside its ward, a step towards the player, so that the lead is over both and before both. */
  _keep(speed) {
    const w = this.ward; if (!w?.alive || w.platform !== this.platform || w.mode !== 'live') { this.ward = null; this.wardT = 0; return; } const T = this.T.feet, dx = T.x - w.pos.x, dz = T.z - w.pos.z, l = Math.hypot(dx, dz) || 1, k = 0.42 + w.def.gap * 0.5, x = w.pos.x + (dx / l) * k * 0.8 - (dz / l) * k * 0.7 * this.side, z = w.pos.z + (dz / l) * k * 0.8 + (dx / l) * k * 0.7 * this.side, d = Math.hypot(x - this.pos.x, z - this.pos.z);
    if (this.repath <= 0) { this.repath = 0.3; if (d > 0.35) this.go(x, w.pos.y, z, speed); else this.halt(); } this.speed = d > 3 ? this.def.run : d > 0.35 ? Math.max(speed, Math.min(this.def.run, Math.hypot(w.real.x, w.real.z) * 1.15)) : 0;
  }
  _back() { if (this.repath > 0) { this.speed = this.def.run * 0.8; return; } this.repath = 0.5; const N = this.nav, a = Math.atan2(this.pos.x - this.T.feet.x, this.pos.z - this.T.feet.z); for (const o of [0, 0.7, -0.7, 1.4, -1.4]) { const x = this.pos.x + Math.sin(a + o) * 3, z = this.pos.z + Math.cos(a + o) * 3, n = N.nearest(this.cls, x, this.pos.y, z, 0.8); if (n < 0 || !N.straight(this.cls, this.pos.x, this.pos.y, this.pos.z, N.nodePos(n, _v).x, _v.y, _v.z)) continue; this.go(_v.x, _v.y, _v.z, this.def.run); this.speed = this.def.run * 0.8; return; } }
  /** Nobody left to look after: it keeps its distance and waits for the bell. */
  _loiter() { const N = this.nav, T = this.T.feet; if (this.repath <= 0) { this.repath = this.rng.range(0.7, 1.4); if (this.dist > 11 && this.sys.reach(this, T, 3)) this.go(T.x, T.y, T.z, this.def.walk); else { const a = this.bearing + this.side * this.rng.range(1.2, 1.9), n = N.nearest(this.cls, this.pos.x - Math.sin(a) * 2.6, this.pos.y, this.pos.z - Math.cos(a) * 2.6, 0.9); if (this.rng.chance(0.3)) this.side *= -1; if (n >= 0 && N.cost[n] < 3 && N.straight(this.cls, this.pos.x, this.pos.y, this.pos.z, N.nodePos(n, _v).x, _v.y, _v.z)) this.go(_v.x, _v.y, _v.z, this.def.walk); } } this.speed = this.going ? this.def.walk * (this.dist > 11 ? 1.6 : 1) : 0; }
  steer(out) { if (this.fleeT > 0 && this.flee) { out.set(this.pos.x - this.flee.x, 0, this.pos.z - this.flee.z); if (out.lengthSq() < 0.01) out.set(1, 0, 0); out.normalize().multiplyScalar(this.def.run); } }

  // ── the bell
  /** A ring of sound that grows from it: what stands between does not let it through, and a dash goes through it. */
  ring() {
    const at = new Vector3().setFromMatrixPosition(this.rig.node('muzzle').matrixWorld), B = this.def.bell; this.wave = { at, r: 0.3, hit: false }; this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'verger', muzzle: at.clone(), dir: this.platform.dirToWorld(_d.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), new Vector3()) }); this.ctx.events.emit('enemy:bell', { enemy: this, pos: at.clone(), radius: B.radius, speed: B.speed }); if (this.callCd <= 0 && this.calls < B.calls) this._call();
  }
  _sound(dt) {
    const w = this.wave, B = this.def.bell, p = this.sys.player; if (!w) return; const was = w.r; w.r += B.speed * dt; if (w.r > B.radius) this.wave = null; if (w.hit || !p.alive || p.platform !== this.platform || p.dashing) return; const d = Math.hypot(p.chest.x - w.at.x, p.chest.z - w.at.z); if (d > w.r || d > B.radius || (d < was - 0.6) || Math.abs(p.chest.y - w.at.y) > 2) return; w.hit = true; if (!this.sys.sight.clear(w.at, p.chest, true)) return; this.sys.hitPlayer(this, B.damage, _d.subVectors(p.chest, w.at).setY(0).normalize().clone(), 'verger', 'sound');
  }
  /** Somebody comes: one light one, out of the nearest hatch or roof that the player is not standing under. */
  _call() {
    const E = this.ctx.enemies, P = this.platform, f = this.T.feet; if (!E?.spawn) return; let n = 0; for (const r of this.sys.alive) if (r.platform === P) n++; if (n >= this.def.bell.crowd) return; let best = null, bs = 1e9; for (const m of P.markersOf('drop')) { const d = Math.hypot(m.pos.x - f.x, m.pos.z - f.z), s = Math.hypot(m.pos.x - this.pos.x, m.pos.z - this.pos.z) + (d < 5 ? 30 : 0) + (this.sys.minster.on && (this.sys.minster.bad(P, m.pos.x, m.pos.y, m.pos.z) || !this.sys.minster.holds(P, m.pos.x, m.pos.z)) ? 60 : 0); if (s < bs) { bs = s; best = m; } } if (!best || bs > 55) return;
    const r = E.spawn('drudge', { platform: P, marker: best.name, tag: this.tag, delay: 0.7 }); if (!r) return; r.called = this; this.calls++; this.callCd = this.def.bell.call;
  }

  // ── getting hurt
  damage(info) {
    if (!this.alive || this.mode === 'wait') return { dealt: 0 }; const U = this.umbrella; if (info.weapon !== 'spout' && info.weapon !== 'fall' && info.weapon !== 'load' && info.type !== 'script') { let k = 1; if (!U.up) k = this.def.umbrella.weak / (info.hitbox?.zone === 'core' ? 2 : 1); else if (info.dir && info.zone !== 'umbrella') { this.platform.dirToLocal(info.dir, _d); const back = -(_d.x * Math.sin(this.yaw) + _d.z * Math.cos(this.yaw)) > 0.35, low = _d.y > 0.42; if (info.type === 'explosive') k = back ? 1 : 0.5; else if ((back || low) && info.hitbox?.zone !== 'core') k = this.def.umbrella.open; } if (k !== 1) info = { ...info, amount: info.amount * k }; }
    return super.damage(info);
  }
  /** Lead: nothing comes through it. */
  armour(info) { if (info.zone === 'umbrella' && this.umbrella.up) { this.umb.kick(clamp(info.amount / 14, 0.5, 4), 0, (Math.random() - 0.5) * 3); this.jolt.kick(0.6, 0, 0); return null; } return 1; }
  flinch(dir, a, info) { const k = clamp(a / 22, 0.3, 2.8), heavy = info.type === 'explosive' || a > 50; this.body.hit(dir, k * force(info), info.zone, this.sideOf(info.point)); this.umb.kick(k, 0, k * 0.5 * (Math.random() - 0.5)); if (this.pinned) return; if (heavy || a > 30) { this.platform.dirToLocal(info.dir ?? UP, _v); this.shove(_v.x, _v.z, clamp(a / 26, 0.6, 3)); this.stagger(clamp(0.25 + a / 160, 0.3, 0.8)); } }
  stagger(t) { if (this.pinned) return; super.stagger(t); }
  cancel() { if (this.st !== 'idle' && this.st !== 'pinned') this.set('escort'); this.repath = 0; this.bellCd = Math.max(this.bellCd, 0.5); }
  recovered() { this.repath = 0; } blocked() { this.repath = 0.5; } flushed() { if (this.st === 'bell') { this.sys.director.release(this); this.set('escort'); } }
  onAware() { this.eyeBoost = 1.3; this.repath = 0; this.halt(); }
  cleanup() { this.sys.minster.unshade(this.shade); this.wave = null; this.lead.enabled = false; if (this.umbrella.up && this.mode !== 'wait') { this.umbrella.up = false; } }
  deathDelay(i) { if (i.type === 'explosive' || i.weapon === 'longbow' || i.weapon === 'load' || -this.health > this.maxHealth * 0.6) return 0; this.final = 'kneel'; return this.rng.range(0.45, 0.8); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.chance(0.6) ? [r.pick(['head', 'forearm_l', 'shin_r', 'upperarm_r'])] : []; o.stiff = 0.35; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; this.down = false; if (kind === 'drop') { /* it comes down under its umbrella, and takes its time */ this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 13); this.vy = -5; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy = damp(this.vy, -4.6, 3, dt); this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.crouch = 0.7; this.body.land(this._sync(), 0.6); this.sys.impact(this, 0.35); this.umb.kick(5, 0, 0); } return false; } this.crouch = damp(this.crouch, 0, 7, dt); return this.stT > 0.4; }
  landed() { this.body.land(this._sync(), 0.5); this.sys.impact(this, 0.3); this.umb.kick(3, 0, 0); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose1() { return this._sync(); }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, n = (x) => this.rig.node(x), live = this.alive, t = this.stT, st = live ? this.st : '', U = this.umbrella, haul = (this.mode === 'intro' && this.intr === 'climb') || this.haul?.st === 'climb', falls = this.mode === 'intro' && this.intr === 'drop' && !this.down; B.clearPose(); b.air = haul || falls || this.airborne; b.tuck = falls ? 0.15 : b.air ? 0.35 : 0; b.crouch = this.crouch;
    const know = this.aware && live, at = this.canSee ? T.chest : _v.copy(this.last).setY(this.last.y + 1.2), tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.35, this.id) * 0.7, pt = know ? Math.atan2(at.y - this.pos.y - 1.6, Math.hypot(tx, tz) || 1) : -0.08; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-9 * dt)); this.gazePitch = damp(this.gazePitch, pt, 9, dt); b.aimYaw = clamp(this.gazeYaw, -0.7, 0.7); b.aimPitch = 0; b.aimW = know && !this.pinned ? 0.3 : 0; b.look.yaw = clamp(this.gazeYaw + noise1(this.t * 0.6, this.id) * 0.08, -1.3, 1.3); b.look.pitch = clamp(this.gazePitch + (this.above === 'stream' ? 0.5 : 0), -0.7, 0.8); b.look.w = live ? 0.95 : 0.1;
    const j = this.jolt.update(dt), u = this.umb.update(dt); p.cPitch += j.x * 0.04; p.cRoll += j.z * 0.04; const pin = st === 'pinned' ? smoothstep(0, 0.35, this.turnT) * (1 - smoothstep(this.def.umbrella.pinned - 0.35, this.def.umbrella.pinned, this.turnT)) : 0, load = this.above === 'stream' ? 1 : 0; this.strain = damp(this.strain ?? 0, load, 6, dt); const str = this.strain;
    p.sPitch -= 0.16 * str + 0.4 * pin; p.cPitch -= 0.1 * str + 0.25 * pin; p.hPitch -= 0.35 * pin; p.x += noise1(this.t * 15, 2) * 0.016 * str; p.cRoll += noise1(this.t * 12, 3) * 0.05 * (str + pin * 0.4); if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 2.5); p.cPitch += 0.16 * k; p.hPitch += 0.15 * k; p.cRoll += noise1(this.t * 5, 6) * 0.12 * k; }
    // Bell arm: out to the side, under the edge of the lead where it can be seen, then down hard, twice.
    const w = st === 'bell' ? t / this.windT : st === 'rung' ? 1 + t / 0.55 : -1; let ring = 0, lift = 0; if (w >= 0) { lift = keys(w, [[0, 0], [0.45, 1], [0.85, 1.06], [1.02, 0.62], [1.35, 0.8], [1.6, 0.6], [2, 0]]); ring = keys(w, [[0, 0], [0.45, 0.9], [0.62, 0.3], [0.85, 1.3], [1.02, -1.25], [1.3, 0.7], [1.55, -0.6], [2, 0]]); p.cYaw += 0.22 * lift; p.cRoll += -0.08 * lift; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 2); b.crouch = 1.2 * this.sag; p.sPitch -= 0.4 * this.sag; p.hPitch -= 0.6 * this.sag; p.cRoll += noise1(this.t * 9, 3) * 0.16; } B.torso(dt, b);

    // The umbrella: over its head in the wet, before it like a shield when somebody shoots, never quite still.
    const over = this.above === 'stream' || this._warned() || falls || b.air || !know ? 0.1 : this.above === 'rain' && !(this.canSee && this.dist < 26) ? 0.24 : this.stun > 0 ? 0.3 : w >= 0 ? 0.08 : this.canSee || this.lostT < 3 ? SHIELD : 0.4; this.tilt = damp(this.tilt, this.pinned ? 0.35 : over, over < 0.2 ? 11 : 7, dt); const f = clamp01(this.tilt / SHIELD), grab = haul ? 0 : 1, sink = 0.07 * str + 0.42 * pin, yaw = clamp(this.gazeYaw, -0.8, 0.8) * f;
    pyr(-this.tilt - u.x * 0.03 + noise1(this.t * 0.7, 8) * 0.03, yaw, u.z * 0.03 + 0.04 + noise1(this.t * 0.9, 9) * 0.03 + 0.3 * pin, _qa).premultiply(_q.setFromAxisAngle(UP, clamp(B.leanR.x, -0.2, 0.2))); _p.set(0.15 - 0.05 * f, -0.17 - 0.05 * f - sink, -0.27 + 0.02 * f).applyQuaternion(B.CQ).add(B.CP); _p.y += 0.18 + 0.1 * (1 - f) * (1 - pin) + (haul ? -0.5 : 0) + Math.sin(B.phase * 12.566) * 0.012 * clamp01(B.speed / 2); void grab;
    const umb = n('umbrella'); if (!umb.userData.loose) { umb.position.copy(_p); umb.quaternion.copy(_qa); } _pole.set(0.8, -0.8, 0.3).applyQuaternion(B.CQ); if (haul) { this._hold(1, _h); B.arm('r', _h, _qa, _pole); } else B.arm('r', _p, _qa, _pole);
    // Its sheets: heavy with what they carry, or thrown up inside out; and whatever has collected there.
    const inv = pin * smoothstep(0.3, 0.46, this.turnT), sag = -0.1 * U.fill * (1 - inv) - 0.03 * u.x * 0.3; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.3927, g = n(GORES[i]); _v.set(-Math.cos(a), 0, Math.sin(a)); g.quaternion.setFromAxisAngle(_v, inv * (TURN + noise1(this.t * 7, i) * 0.12 - (i % 3) * 0.06) + sag + noise1(this.t * (str > 0.3 ? 16 : 2.2), i + 20) * (0.012 + 0.05 * str)); }
    const pool = n('pool'), k = U.fill * (1 - inv) * 0 + inv * (1 - smoothstep(0.5, this.def.umbrella.pinned - 0.3, this.turnT)); pool.scale.set(k * 0.8, k > 0.01 ? 1 : 0, k * 0.8); if (k <= 0.01) pool.scale.setScalar(0); pool.position.y = -0.1 + 0.08 * k;

    const L = B.arms.l, sw = Math.cos(B.phase * 6.2832) * clamp01(B.speed / 2) * 0.2; if (haul) { this._hold(-1, _h); _qb.identity(); } else { _h.set(-0.09 - 0.42 * lift, -0.52 + 0.64 * lift, -0.1 - sw * 0.8 - 0.2 * lift).applyQuaternion(B.CQ).add(L.S); if (pin > 0) { _w.set(-0.12, 0.05 - B.P.y * 0.0, -0.36); _w.y = 0.42; _h.lerp(_w, pin * 0.9); } pyr(0.25 * sw * 4 + ring * 1.0, 0, -0.12 - 0.5 * lift, _qb).premultiply(_q.copy(B.CQ).slerp(_qa.identity(), 0.4)); } _pole.set(-0.9, -0.4, 0.5).applyQuaternion(B.CQ); B.arm('l', _h, _qb, _pole); pyr(clamp(ring * -0.7 - sw, -0.5, 0.5), 0, noise1(this.t * 1.3, 4) * 0.15, n('clapper').quaternion);
    for (const [s, k2] of SIDES) { const l = B.legs[k2 < 0 ? 0 : 1], y2 = clamp(((l.pos.x - this.pos.x) * Math.sin(this.yaw) + (l.pos.z - this.pos.z) * Math.cos(this.yaw)) * 0.8, -0.1, 0.55); pyr(-Math.max(0, y2) * 0.8 - 0.05 - 0.05 * B.run + b.crouch * 0.5 - (b.air ? 0.35 : 0), 0, noise1(this.t * 1.1, k2 + 5) * 0.05, n(`tail_${s}`).quaternion); } B.finish(b);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  update(dt) { super.update(dt); if (this.alive && this.mode !== 'wait' && dt > 0) { this._shade(); this._sound(dt); } }
}
const SIDES = [['l', -1], ['r', 1]];
