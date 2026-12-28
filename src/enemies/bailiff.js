// Bailiff: a repossession machine. It walks at the player by the shortest way there is, and a shut door, a shopfront or a thin wall is part of the way: two thuds with the ram, then
// through, and off balance on the other side for a second and a half. That, or two tonnes of salt from above, is the time to hit it.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _r = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 1.0, crouchDrop: 0.42, stride: (v) => clamp(0.75 + 0.42 * v, 0.85, 2.4), duty: [0.66, 0.5], lift: 0.14, bob: 0.028, sway: 0.075, twist: 0.13, walk: 2, run: 5.6, kick: 0.9, hunch: 0.14, crouchHunch: 0.45, toeOut: 0.15, stepTime: 0.42, springK: 160, springC: 12, lean: 0.9, headMax: 0.9, crouchRate: 7 };
/** The two thuds against the frame, then the big swing: how far the ram is out, 0 to 1 (below 0 it is drawn back). */
const THUD = [[0, 0], [0.1, -0.35], [0.24, 0.75], [0.36, 0], [0.46, -0.35], [0.6, 0.85], [0.74, 0], [1, -0.7]];

export class Bailiff extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.6 + 0.3 * k); const d = this.dist; if (d < 12) this.ctx.cameraRig.shake(0.035 * (1 - d / 12) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'heavy'; this.crouch = 0; this.wantCrouch = 0; this.repath = 0; this.gunCd = this.rng.range(0.4, 1.2); this.ramCd = 0; this.moveCd = 0; /** The panel it is about to go through: {shape, dir}. */ this.door = null; this.slide = 0; this.gazeYaw = 0; this.gazePitch = 0; this.rec = new Spring(120, 11); this.jolt = new SpringV(140, 10); this.final = null; this.struck = false; this.flash = 0; this.salted = 0;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.7, surface: 'armor' });
    return [{ node: n('head'), type: 'sphere', c: [0, 0.07, -0.05], r: 0.17, zone: 'head', mult: 2 }, { node: n('ram'), type: 'box', c: [0, 0, -0.24], s: [0.64, 0.92, 0.2], zone: 'body', mult: 0.8, surface: 'armor' }, { node: n('chest'), type: 'box', c: [0, 0.28, -0.02], s: [0.92, 0.66, 0.66], zone: 'body', mult: 0.8, surface: 'armor' }, { node: n('pelvis'), type: 'box', c: [0, 0, 0], s: [0.52, 0.34, 0.42], zone: 'body', mult: 0.8, surface: 'armor' },
      limb('upperarm_l', [-0.04, -0.18, 0.04], 0.13, 0.5), limb('forearm_l', [0.05, -0.09, -0.16], 0.13, 0.46), limb('upperarm_r', [0.05, -0.18, 0.04], 0.14, 0.5), { node: n('hand_r'), type: 'box', c: [0, 0.02, -0.24], s: [0.28, 0.32, 0.9], zone: 'limb', mult: 0.7, surface: 'armor' }, limb('thigh_l', [-0.02, -0.2, -0.06], 0.15, 0.54), limb('thigh_r', [0.02, -0.2, -0.06], 0.15, 0.54), limb('shin_l', [0, -0.25, 0.08], 0.15, 0.64), limb('shin_r', [0, -0.25, 0.08], 0.15, 0.64)];
  }
  mid() { return 1.15 - this.crouch * 0.3; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.4 - this.crouch * 0.3, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.face ?? (this.vel.lengthSq() > 0.2 ? Math.atan2(-this.vel.x, -this.vel.z) : null); }
  turnRate() { return { wind: 7, burst: 0.5, off: 0.6, ram: this.stT > 0.4 ? 0.5 : 3.6 }[this.st] ?? this.def.turn; }
  tele(kind, time, o) { this.ctx.events.emit('enemy:telegraph', { enemy: this, kind, time, ...o }); }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.2; this.gunCd -= dt; this.ramCd -= dt; this.repath -= dt; this.crouch = damp(this.crouch, this.sys.load(this, 1) ? 1.1 : this.wantCrouch, 7, dt);
    if (!this.aware) { this.wantCrouch = 0.1; return this._listen(); } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'idle': this.set('press'); break;
      case 'press': { // after the player, whatever is in between
        this.wantCrouch = 0; const door = this._door(); if (door) { this.wind(door); break; }
        if (this.dist < d.ram.range - 0.2 && level && off < 0.8 && this.ramCd <= 0 && this.canHit && D.ask(this, 'heavy')) { this.halt(); this.set('ram'); this.struck = false; this.windT = d.ram.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.tele('melee', this.windT); break; }
        if (this.dist > 2 && this.dist < d.gun.range - 1.5 && this.canHit && off < 0.35 && this.gunCd <= 0 && D.ask(this, 'heavy')) { this.set('gun'); this.fired = false; this.windT = d.gun.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1; this.tele('fire', this.windT); break; }
        if (this.repath <= 0) { this.repath = r.range(0.4, 0.7); if (this.dist < 1.7 && level) this.halt(); else if (this.sys.reach(this, T.feet, 3)) this.go(T.feet.x, T.feet.y, T.feet.z, d.walk); else if (!this.going) this._near(); }
        this.speed = this.going ? (this.dist > 9 || !this.canSee ? d.run : d.walk) : 0; this.face = this.canSee && this.dist < 12 ? this.bearing : this.going ? null : this.lostT < 6 ? this.bearing : this.face; break; }
      case 'gun': { this.speed = this.going ? d.walk * 0.35 : 0; this.face = this.bearing; if (!this.fired && this.stT >= this.windT) { this.fired = true; this.pay(); } if (this.stT > this.windT + 0.45) { D.release(this); this.gunCd = r.range(...d.gun.rest) / tempo; this.set('press'); } break; }
      case 'ram': { // draws the shoulder back, then puts everything behind it
        this.speed = 0; if (this.stT < this.windT * 0.75) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'ram', muzzle: new Vector3().setFromMatrixPosition(this.rig.node('ram').matrixWorld), dir: this.ahead(new Vector3()) }); if (this.sys.strike(this, { range: d.ram.range + 0.25, arc: 0.85, amount: d.ram.damage, knock: d.ram.knock, up: 3, weapon: 'ram' })) this.ctx.cameraRig.shake(0.45); } if (this.stT > this.windT + 0.7) { D.release(this); this.ramCd = r.range(1.2, 2) / tempo; this.set('press'); } break; }
      case 'wind': { // two thuds, dust from the frame
        const o = this.door; this.speed = 0; this.wantCrouch = 0.25; if (!o || !o.shape.on) { this.door = null; this.set('press'); break; } this.face = Math.atan2(-o.x, -o.z); if (this.stT >= this.windT) this.breach(); break; }
      case 'burst': this.wantCrouch = 0.2; this.far += Math.hypot(this.real.x, this.real.z) * dt; if (this.far > this.run.len || this.stT > 0.7) { this.run = null; this.jolt.kick(4, r.range(-2, 2), r.sign() * 3); this.sys.impact(this, 0.8); this.set('off'); } break;
      case 'off': this.speed = 0; this.face = null; this.wantCrouch = keys(this.stT / d.breach.off, [[0, 0.3], [0.25, 0.85], [0.7, 0.5], [1, 0]]); if (this.stT > d.breach.off) { this.repath = 0; this.gunCd = Math.max(this.gunCd, 0.3); this.set('press'); } break;
    }
  }
  ahead(out) { return this.platform.dirToWorld(out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), out); }
  /** Not aware of anybody: behind a shut door it hears a person who walks past close by. */
  _listen() { this.face = null; if (!this.sys.player.alive || this.dist > 5.5 || Math.abs(this.T.feet.y - this.pos.y) > 1.5) return; for (const s of this.nav.panels) if (s.on && s.dist(this.pos.x, this.pos.z) < 2.6) return this.wake(true); }
  /** Cannot get there: as close as this piece of ground allows, best of all where it can see. */
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; for (const y of [T.y, this.pos.y, this.platform.size[1]]) { const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 7, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); return; } } }

  // ── doors
  /** An unbroken panel that the path goes through within the next step or two, and the way through it. */
  _door() {
    const P = this.path, p = this.pos; if (!this.nav.panels.length || !this.going || !P.n || P.done) return null; let ax = p.x, az = p.z, y = p.y, left = 2.4; for (let i = P.i; i < P.n && left > 0; i++) {
      const k = i * 3, bx = P.p[k], bz = P.p[k + 2], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.2)); for (let j = 0; j <= n; j++) { const t = j / n; if (t * l > left) break; const x = ax + (bx - ax) * t, z = az + (bz - az) * t; for (const s of this.nav.panels) { if (!s.on || !s.blocks(y, 1.8, z) || s.dist(x, z) > 0.1) continue; const thinX = s.x1 - s.x0 < s.z1 - s.z0, side = thinX ? Math.sign(s.cx - p.x) || 1 : Math.sign(s.cz - p.z) || 1, gap = s.dist(p.x, p.z); return gap < this.def.breach.at ? { shape: s, x: thinX ? side : 0, z: thinX ? 0 : side } : null; } }
      left -= l; ax = bx; az = bz; y = P.p[k + 1]; } return null;
  }
  wind(o) { const s = o.shape, at = this.platform.toWorld(_v.set(s.cx, this.pos.y + 1.3, s.cz), new Vector3()); this.door = o; this.halt(); this.sys.director.release(this); this.set('wind'); this.windT = this.def.breach.time; this.eyeBoost = 1.2; this.tele('breach', this.windT, { pos: at, dir: this.platform.dirToWorld(_v.set(o.x, 0, o.z), new Vector3()), panel: s.name }); this.sys.fx('breach_dust', { pos: at.clone(), normal: this.platform.dirToWorld(_v.set(o.x, 0, o.z), new Vector3()), time: this.windT, platform: this.platform }); }
  breach() {
    const o = this.door, s = o.shape, dir = this.platform.dirToWorld(_v.set(o.x, 0, o.z), new Vector3()), A = this.ctx.convoyArt?.panels; this.door = null; try { A?.breach?.(this.platform.id, s.name, { by: this, dir }); } catch (e) { console.error('[enemies] panels.breach failed', e); } this.nav.refresh();
    if (s.on) { this.jolt.kick(-4, 0, 1); this.repath = 1.5; return this.set('off'); } // it held
    this.run = { x: o.x, z: o.z, len: (o.x ? Math.abs(s.cx - this.pos.x) : Math.abs(s.cz - this.pos.z)) + 1.5 }; this.far = 0; this.set('burst'); this.ctx.cameraRig.shake(0.35, { pos: this.centre(new Vector3()), radius: 18 });
  }
  /** While it winds up it lines itself up with the middle of the panel; once through it cannot stop. */
  steer(out) {
    if (this.st === 'burst' && this.run) { const v = this.def.breach.speed; out.set(this.run.x * v, 0, this.run.z * v); if (this.vel.lengthSq() < v * v * 0.6) this.vel.copy(out); }
    else if (this.st === 'wind' && this.door) { const o = this.door, s = o.shape, m = (a, lo, hi) => clamp(a, Math.min(lo + 0.6, (lo + hi) / 2), Math.max(hi - 0.6, (lo + hi) / 2)) - a, gap = s.dist(this.pos.x, this.pos.z) - 0.8; if (o.x) out.set(o.x * gap * 4, 0, m(this.pos.z, s.z0, s.z1) * 5); else out.set(m(this.pos.x, s.x0, s.x1) * 5, 0, o.z * gap * 4); out.clampLength(0, 2.5); }
    else if (this.st === 'ram' && this.stT > this.windT - 0.1 && this.stT < this.windT + 0.2 && this.dist > 1.1) out.set(-Math.sin(this.yaw) * 5, 0, -Math.cos(this.yaw) * 5);
  }

  // ── the gun
  /** Five slugs in a cone that reaches twelve metres. */
  pay() {
    const g = this.def.gun, S = this.sys, p = S.player, from = new Vector3().setFromMatrixPosition(this.rig.node('muzzle').matrixWorld), r = this.rng; this.fireFrom(_w); if (!S.sight.clear(_w, from, true)) from.copy(_w); S.target(this, _p); if (!this.astray) _p.addScaledVector(p.vel, (this.dist / g.speed) * r.range(0.2, 0.9)); const dir = new Vector3().subVectors(_p, from).normalize(), err = ((this.astray ? 4.6 : 1.6) / this.ctx.difficulty.accuracy) * (1 + (p.sliding ? 0.8 : 0) + (p.dashing ? 1.5 : 0)) * (Math.PI / 180); _r.crossVectors(dir, UP).normalize(); _u.crossVectors(_r, dir); dir.addScaledVector(_r, r.range(-1, 1) * err).addScaledVector(_u, r.range(-0.7, 0.7) * err).normalize();
    const c = g.cone * (Math.PI / 180), a0 = r.range(0, 6.28); for (let i = 0; i < g.slugs; i++) { const a = a0 + (i / (g.slugs - 1)) * Math.PI * 2, k = i === g.slugs - 1 ? 0 : c * r.range(0.6, 1), v = dir.clone().addScaledVector(_r, Math.cos(a) * k).addScaledVector(_u, Math.sin(a) * k * 0.7).normalize(); this.ctx.combat.spawnProjectile({ kind: 'bolt', pos: from, vel: v.multiplyScalar(g.speed), team: 'enemy', damage: g.damage, radius: 0.06, life: g.range / g.speed, source: this }); }
    this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'bailiff', muzzle: from.clone(), dir: dir.clone() }); this.rec.kick(7); this.body.fl.kick(1.2, -1.3, 0); this.body.hs.kick(-0.4); this.flash = 1; this.ctx.cameraRig.shake(0.12, { pos: from, radius: 22 });
  }

  // ── getting hurt
  /** Off balance it takes half as much again. A bucket of salt from above never quite finishes one that was in good health. */
  armour(info) { const k = this.st === 'off' || this.salted > 0 ? this.def.breach.weak : 1; if (info.weapon === 'salt') return Math.min(0.8, (0.8 * this.maxHealth) / Math.max(1, info.amount)); return k; }
  flinch(dir, a, info) {
    if (info.weapon === 'salt') { this.stagger(this.def.salt); this.salted = this.def.salt; this.jolt.kick(8, 0, 2); this.body.hs.kick(-3); this.sys.impact(this, 1); return; } this.body.hit(dir, clamp(a / 60, 0.12, 1.2) * force(info), info.zone, this.sideOf(info.point)); if (a > 110 || info.type === 'explosive' || (info.weapon === 'longbow' && a > 45)) this.stagger(clamp(0.35 + a / 300, 0.45, 0.9)); else if (info.zone === 'head') this.eyeBoost = Math.max(this.eyeBoost, 0.6);
  }
  cancel() { this.door = this.run = null; if (this.st !== 'idle') this.set('press'); this.repath = 0; this.gunCd = Math.max(this.gunCd, 0.4); }
  recovered() { this.salted = 0; } blocked() { this.repath = 0.4; } flushed() { if (this.st === 'gun' || this.st === 'ram') { this.sys.director.release(this); this.set('press'); } }
  onAware() { this.eyeBoost = 1.4; this.repath = 0; }
  deathDelay(i) { if (i.type === 'explosive') return 0; this.final = i.zone === 'head' ? 'nod' : 'kneel'; const n = this.rig.node('chest'); this.jet = this.sys.fx('spark_shower', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), normal: UP.clone(), life: 0.9, scale: 0.9, platform: this.platform }); return this.rng.range(0.75, 1.1); }
  collapse() { this.jet?.stop?.(); this.jet = null; super.collapse(); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['ram', 'forearm_r', 'upperarm_l', 'shin_l']).slice(0, r.int(1, 2)); o.stiff = 0.5; const a = this.yaw + r.range(-0.4, 0.4); o.topple = { x: -Math.sin(a), z: -Math.cos(a), k: 1.2 }; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; this.down = false; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.body.land(this._sync(), 1); this.crouch = 1; this.sys.impact(this, 1); this.ctx.cameraRig.shake(0.35, { pos: this.centre(new Vector3()), radius: 28 }); } return false; } this.crouch = damp(this.crouch, this.stT > 0.35 ? 0 : 1, 5, dt); return this.stT > 0.95; }
  landed() { this.body.land(this._sync(), 0.8); this.sys.impact(this, 0.8); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, t = this.stT, st = live ? this.st : '', haul = this.mode === 'intro' && this.intr === 'climb'; B.clearPose(); b.air = haul || (this.mode === 'intro' && !this.down) || this.airborne; b.tuck = b.air ? 0.3 : 0; b.crouch = this.crouch; this.salted = this.stun > 0 ? this.salted : 0;
    const know = this.aware && live, at = this.canSee ? T.chest : _v.copy(this.last).setY(this.last.y + 1.2), tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.35, this.id) * 0.7, pt = know ? Math.atan2(at.y - this.pos.y - 1.5, Math.hypot(tx, tz) || 1) : -0.08; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-8 * dt)); this.gazePitch = damp(this.gazePitch, pt, 8, dt);
    b.aimYaw = clamp(this.gazeYaw, -0.7, 0.7); b.aimPitch = clamp(this.gazePitch, -0.6, 0.6); b.aimW = know && this.stun <= 0 ? (st === 'gun' ? 0.75 : 0.35) : 0.05; b.look.yaw = clamp(this.gazeYaw, -1.2, 1.2); b.look.pitch = clamp(this.gazePitch, -0.7, 0.6); b.look.w = live ? 0.95 : 0; const j = this.jolt.update(dt); p.cPitch += j.x * 0.05; p.cYaw += j.y * 0.03; p.cRoll += j.z * 0.05;
    let ram = 0; // how far out the plate is
    if (st === 'wind') { const u = clamp01(t / (this.windT || 0.6)); ram = keys(u, THUD); p.z -= 0.16 * Math.max(0, ram) - 0.10 * Math.max(0, -ram); p.cYaw -= 0.5 * clamp01(u * 5) + 0.12 * ram; p.sPitch -= 0.14 + 0.08 * ram; b.aimW *= 0.2; }
    else if (st === 'burst') { ram = 1; p.cYaw -= 0.55; p.sPitch -= 0.3; p.cPitch -= 0.12; p.z -= 0.1; b.aimW = 0; }
    else if (st === 'ram') { const u = t / (this.windT || 0.5); ram = keys(u, [[0, 0], [0.75, -0.7], [1.02, 1], [1.4, 0.8], [2.2, 0]]); p.cYaw += keys(u, [[0, 0], [0.75, 0.55], [1.02, -0.6], [1.5, -0.4], [2.3, 0]]); p.sPitch += keys(u, [[0, 0], [0.75, 0.12], [1.02, -0.34], [2.3, 0]]); p.z += keys(u, [[0, 0], [0.75, 0.12], [1.02, -0.2], [2.3, 0]]); b.aimW *= 0.3; }
    else if (st === 'off') { const u = t / this.def.breach.off, k = 1 - smoothstep(0.7, 1, u); p.sPitch -= 0.34 * k; p.cRoll += (0.16 + noise1(this.t * 4, 5) * 0.22) * k; p.x = noise1(this.t * 2.6, 8) * 0.13 * k; p.hPitch -= 0.35 * k; p.hYaw += Math.sin(t * 9) * 0.25 * k; b.aimW = 0; b.look.w = 1 - k; ram = 0.5 * k; }
    if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 1.8), s = this.salted > 0 ? 1 : 0.45; this.crouch = damp(this.crouch, 1.15 * s * k, 9, dt); p.sPitch -= 0.35 * s * k; p.cPitch -= 0.1 * s * k; p.cRoll += noise1(this.t * 3.4, 7) * 0.16 * k; p.hPitch -= 0.4 * k; b.look.w *= 1 - k; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 1.4); const u = this.sag; b.crouch = 1.25 * u; p.sPitch -= 0.4 * u; p.hPitch -= 0.7 * u; p.cRoll += noise1(this.t * 9, 3) * 0.1; }
    B.torso(dt, b); this.slide = damp(this.slide, ram, 30, dt); const R = this.rig.node('ram'), o = this.rig.rest('ram'), c = this.rig.rest('chest'); R.position.set(o.x - c.x, o.y - c.y, o.z - c.z - 0.26 * this.slide); this.arms(dt, st, t); B.finish(b);
  }
  arms(dt, st, t) {
    const B = this.body, L = B.arms.l, R = B.arms.r, rec = this.rec.update(dt), hold = this.mode === 'intro' && this.intr === 'climb' ? this.site.grab ?? 0 : 0, lame = !this.alive || this.stun > 0 || st === 'off';
    // Left hand on the bar behind the plate. It goes where the plate goes.
    _h.copy(this.rig.node('ram').position).add(_v.set(-0.06, -0.33, 0.12)).applyQuaternion(B.CQ).add(B.CP); _qa.copy(B.CQ).multiply(pyr(0.9, -0.2, 0, _q)); if (hold > 0) { this._hold(-1, _p); _h.lerp(_p, hold); } _pole.set(-0.8, -0.4, 0.6).applyQuaternion(B.CQ); B.arm('l', _h, _qa, _pole);
    // Gun: at the hip, brought up and levelled before it fires.
    const a = st === 'gun' ? clamp01(t * 6) : lame ? 0 : this.aware ? 0.45 : 0.1; pyr(clamp(this.gazePitch, -0.9, 0.8) * a - 0.55 * (1 - a) + rec * 0.055, clamp(this.gazeYaw, -0.9, 0.9) * a, 0, _qb); _p.set(0.05, -0.40, -0.40).applyQuaternion(_qb).lerp(_v.set(0.10, -0.62, -0.10).applyQuaternion(B.CQ), 1 - a).add(R.S); _p.addScaledVector(_v.set(0, 0, 1).applyQuaternion(_qb), rec * 0.09); if (hold > 0) { this._hold(1, _v); _p.lerp(_v, hold); } _pole.set(0.8, -0.3, 0.6); B.arm('r', _p, _qb, _pole);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  /** The blue lamp: steady, and a slow double blink once it is on a case. */
  late(dt) { const k = this.rig.look; this.flash = Math.max(0, this.flash - dt * 6); if (!k) return; const u = (this.t * 0.9) % 1, on = !this.aware || u < 0.16 || (u > 0.28 && u < 0.44) ? 1 : 0.35; k.core = damp(k.core, (this.stun > 0 ? (noise1(this.t * 12, 4) > 0 ? 6 : 0.6) : 9 * on) * this.farGlow, 24, dt); }
}
