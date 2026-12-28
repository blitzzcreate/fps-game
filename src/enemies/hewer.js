// Hewer: a roadheader on tracks, low and broad, with a cutting head on a boom and a floodlight over it. It comes by the shortest way, and salt that has come down across a road is part of the way: it cuts through, and is busy the while. Its lamp finds
// people in the dark. Break the lamp and it is as blind as the rest, and in more of a hurry; bring the roof down on it and it needs three seconds to find out which way is up.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, dampAngle, noise1, wrapPi } from '../core/math.js';
import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _v = new Vector3(), _w = new Vector3(), _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _r = new Vector3(), _u = new Vector3(), _q = new Quaternion(), UP = new Vector3(0, 1, 0);
/** Distance between two lugs of a track, radius of a sprocket, half the distance between the sprockets. */
const PITCH = 0.18, WHEEL = 0.27, BASE = 0.95;
/** What a metre of a shut road costs it on top of walking it: about three seconds for all of it. */
const THROUGH = 1.5;

export class Hewer extends Robot {
  build() {
    this.tokenKind = 'heavy'; this.body = null; this.def = { ...this.def, route: { bias: null } }; this.repath = 0; this.gunCd = this.rng.range(0.4, 1.2); this.swingCd = 0; /** The fall it is cutting: {shape, bay, pos}. */ this.wall = null; this.dust = null; this.beam = null; /** The light it throws: a handle of ctx.render.pit. */ this.light = null; /** The floodlight: what it still takes, and whether it burns. */ this.lampHp = this.lampMax = this.def.lamp.health * this.ctx.difficulty.health; this.lamp = true; this.lampK = 0; this.spotT = 0; this.onPlayer = false; this.haste = 1;
    this.roll = { l: 0, r: 0 }; this.head = 0; this.headV = 0; this.turn = 0; this.lift = 0; this.reach_ = 0; this.sweep = 0; this.tilt = 0; this.lampP = -0.1; this.floorY_ = this.pos.y; this.pitch = 0; this.lean = new Spring(70, 9); this.bank = new Spring(70, 9); this.bob = new Spring(150, 11); this.jolt = new SpringV(110, 9); this.pv = new Vector3(); this.final = null; this.flash = 0; this.sag = 0;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), armor = (name, c, s, o = {}) => ({ node: n(name), type: 'box', c, s, zone: 'body', mult: 0.7, surface: 'armor', ...o }); this.lampBox = { node: n('lamp'), type: 'box', c: [0, 0, 0], s: [0.5, 0.3, 0.26], zone: 'lamp', mult: 2, surface: 'glass' };
    return [this.lampBox, { node: n('eye'), type: 'sphere', c: [0, 0, 0.05], r: 0.12, zone: 'head', mult: 1.4 }, armor('body', [0, 0.2, 0.1], [1.0, 0.62, 2.3]), armor('turret', [0, 0.14, 0.05], [0.8, 0.42, 0.9]), armor('boom', [0, 0, -0.62], [0.42, 0.4, 1.3]), { node: n('cutter'), type: 'capsule', c: [0, 0, 0], r: 0.34, h: 0.7, zone: 'limb', mult: 0.35, surface: 'armor' }, armor('body', [0, 0, 0], [0.8, 0.62, 0.8]), ...['l', 'r'].map((s) => armor(`track_${s}`, [0, 0, 0], [0.4, 0.6, 2.4], { zone: 'limb', mult: 0.5 }))];
  }
  mid() { return 0.8; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.05, this.pos.z).applyMatrix4(this.platform.matrix); }
  eyeAt(out) { return out.set(this.pos.x, this.pos.y + this.def.eye, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.face ?? (this.going && this.want !== undefined ? this.want : null); }
  turnRate() { return this.st === 'swing' ? 0.4 : this.st === 'cutting' ? 0.6 : this.def.turn * (this.haste > 1 ? 1.3 : 1); }
  tele(kind, time, o) { this.ctx.events.emit('enemy:telegraph', { enemy: this, kind, time, ...o }); }
  /** It is up to something that it cannot let go of: cutting a road free. */
  get busy() { return this.st === 'cut' || this.st === 'cutting'; }

  // ── the lamp
  /** Does its floodlight lie on the player? Thirty metres, forty degrees, nothing in between. */
  lights() {
    if (!this.lamp || !this.alive || this.mode !== 'live' || this.stun > 0) return false; const now = this.ctx.time.now; if (now < this.spotT) return this.onPlayer; this.spotT = now + 0.08; const L = this.def.lamp, p = this.sys.player, e = this.rig.node('lamp').matrixWorld; _a.setFromMatrixPosition(e); _d.subVectors(p.chest, _a); const l = _d.length(); this.onPlayer = false; if (l > L.range || l < 0.1) return false; _b.set(0, 0, -1).transformDirection(e); return (this.onPlayer = _d.dot(_b) > l * Math.cos((L.cone / 2) * (Math.PI / 180)) && (this.sys.sight.clear(_a, p.chest) || this.sys.sight.clear(_a, p.eye)));
  }
  /** The lamp goes out for good: blind like the rest, and faster. */
  douse(info = {}) {
    if (!this.lamp) return; this.lamp = false; this.onPlayer = false; this.lampBox.enabled = false; this.haste = this.def.lamp.angry; this._dark_(); const n = this.rig.node('lamp'), pos = new Vector3().setFromMatrixPosition(n.matrixWorld), dir = info.dir ? info.dir.clone().negate() : UP.clone(); this.sys.fx('lamp_break', { pos, normal: dir, dir, node: n, platform: this.platform }); this.ctx.events.emit('enemy:lamp', { enemy: this, on: false, pos: pos.clone() }); this.jolt.kick(3, 0, 1.5); this.eyeBoost = 2; this.gunCd = Math.min(this.gunCd, 0.6);
  }

  _dark_() { this.beam?.stop?.(); this.beam = null; if (this.light) { this.light.level = 0; this.light.off?.(); this.light = null; } }
  /** Real light on the walls comes from the renderer, which has no three.js lights down here; the cone in the dust is an effect. */
  _shine() {
    if (!this.lamp || !this.nav.pit) return; const node = this.rig.node('lamp'), L = this.def.lamp, R = this.ctx.render?.pit; if (!this.beam) this.beam = this.sys.fx('lamp_beam', { node, pos: new Vector3().setFromMatrixPosition(node.matrixWorld), length: L.range * 0.6, range: L.range, angle: L.cone, color: LIGHT, platform: this.platform });
    if (!R?.add) return; if (this.light && R.lamps && !R.lamps.includes(this.light) && R.reset && !this.ctx.headless) this.light = null; /* render.reset() has let go of it */ this.light ??= R.add({ node, length: L.range, angle: L.cone, color: LIGHT, power: 6 }); if (this.light) this.light.level = this.lampK;
  }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.2; this.gunCd -= dt; this.swingCd -= dt; this.repath -= dt; if (!this.aware) { this.face = null; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'idle': this.set('press'); break;
      case 'press': { // at the player, whatever lies on the road
        const w = this._ahead(); if (w) { this.wind(w); break; }
        if (this.dist < d.swing.range - 0.2 && level && off < 0.9 && this.swingCd <= 0 && this.canHit && !this.astray && D.ask(this, 'heavy')) { this.halt(); this.set('swing'); this.struck = false; this.side = r.sign(); this.windT = d.swing.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.tele('melee', this.windT); break; }
        if (this.dist > d.gun.min && this.dist < d.gun.range && this.canHit && off < 0.5 && this.gunCd <= 0 && D.ask(this, 'heavy')) { this.set('gun'); this.fired = false; this.windT = d.gun.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1; this.tele('fire', this.windT); break; }
        if (this.repath <= 0) { this.repath = r.range(0.4, 0.7); if (this.dist < 2.2 && level && this.canSee) this.halt(); else if (this.sys.reach(this, T.feet, 3)) this.go(T.feet.x, T.feet.y, T.feet.z, d.walk); else if (!this.going) this._near(); }
        this.speed = this.going ? (this.dist > 9 || !this.canSee ? d.run : d.walk) * this.haste : 0; this.face = this.going ? null : this.bearing; break; }
      case 'gun': this.speed = this.going ? d.walk * 0.3 : 0; this.face = this.bearing; if (!this.fired && this.stT >= this.windT) { this.fired = true; this.spit(); } if (this.stT > this.windT + 0.4) { D.release(this); this.gunCd = r.range(...d.gun.rest) / tempo / this.haste; this.set('press'); } break;
      case 'swing': { this.speed = 0; this.face = this.stT < this.windT * 0.7 ? this.bearing : this.face; if (!this.struck && this.stT >= this.windT) { this.struck = true; const m = new Vector3().setFromMatrixPosition(this.rig.node('cutter').matrixWorld); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'cutter', muzzle: m, dir: this.platform.dirToWorld(_v.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), new Vector3()) }); if (this.sys.strike(this, { range: d.swing.range + 0.25, arc: 1.15, amount: d.swing.damage, knock: d.swing.knock, up: 3, weapon: 'cutter' })) this.ctx.cameraRig.shake(0.45); } if (this.stT > this.windT + 0.75) { D.release(this); this.swingCd = r.range(1.2, 2) / tempo; this.set('press'); } break; }
      case 'cut': case 'cutting': { // the head goes in; it hears and sees nothing else
        const w = this.wall; this.speed = 0; if (!w) { this.set('press'); break; } this.face = Math.atan2(-(w.pos.x - this.pos.x), -(w.pos.z - this.pos.z)); if (!w.shape.on || w.bay.state === 'clearing') { this._stopCut(); this.set('wait'); break; }
        if (this.st === 'cut') { if (this.stT < d.cut.time) break; this.set('cutting'); this.ctx.events.emit('enemy:cut', { enemy: this, on: true, platform: this.platform.id, bay: w.bay.id, pos: this.platform.toWorld(w.pos, new Vector3()) }); this.dust = this.sys.fx('fall_cut', { pos: this.platform.toWorld(w.pos, new Vector3()), normal: this.platform.dirToWorld(_v.set(Math.sin(this.face), 0, Math.cos(this.face)), new Vector3()), node: this.rig.node('cutter'), life: d.cut.seconds, time: d.cut.seconds, platform: this.platform }); break; }
        if (this.dist < 14 && this.rng.chance(dt * 8)) this.ctx.cameraRig.shake(0.04, { pos: this.centre(_w), radius: 14 }); if (this.stT >= d.cut.seconds) { this.ctx.convoyArt?.props?.cut?.(this.platform.id, w.bay.id, 'hewer'); this._stopCut(); this.set('wait'); } break; }
      case 'wait': this.speed = 0; if (!this.wall?.shape.on || this.stT > 3.2) { this.wall = null; this.repath = 0; this.set('press'); } break; // the salt runs off to the sides
    }
  }
  /** Cannot get there, not even through salt: as close as this level allows. */
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; for (const y of [T.y, this.pos.y]) { const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 9, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); return; } } }
  /** Falls that shut a road cost it time, so it takes the way round if there is a short one. */
  plan() {
    const N = this.nav, L = this.cls === 'cut' ? N.dyn.filter((s) => s.shut && s.on) : []; this.def.route.bias = L.length ? (m) => { N.nodePos(m, _r); for (const s of L) if (s.blocks(_r.y, 1.6, _r.z) && s.dist(_r.x, _r.z) < 0.3) return THROUGH; return 0; } : null; super.plan();
  }
  /** Drives where it points: turns first, then goes. */
  steer(out) { const s = Math.hypot(out.x, out.z); if (s < 0.05) { this.want = undefined; return; } this.want = Math.atan2(-out.x, -out.z); if (this.face !== null) return; const e = Math.abs(wrapPi(this.want - this.yaw)); out.multiplyScalar(clamp((Math.cos(e) - 0.35) / 0.5, 0, 1)); }

  // ── salt in the way
  /** The fall across a road that its path runs into within reach of the head, or null. */
  _ahead() {
    const P = this.path, p = this.pos; if (this.cls !== 'cut' || !this.going || !P.n || P.done) return null; const L = this.nav.dyn.filter((s) => s.shut && s.on && s.blocks(p.y, 1.6, p.z) && s.dist(p.x, p.z) < this.def.cut.at); if (!L.length) return null; let ax = p.x, az = p.z, left = 3.2;
    for (let i = P.i; i < P.n && left > 0; i++) { const k = i * 3, bx = P.p[k], bz = P.p[k + 2], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.25)); for (let j = 0; j <= n; j++) { if ((j / n) * l > left) break; const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n; for (const s of L) if (s.dist(x, z) < 0.05) { const bay = this.ctx.convoyArt?.props?.bays?.find((b) => b.platform === this.platform.id && b.fall === s.c); if (!bay || bay.state !== 'down') continue; return { shape: s, bay, pos: new Vector3(clamp(p.x, s.x0 + 0.5, s.x1 - 0.5), p.y + 1, clamp(p.z, s.z0, s.z1)) }; } } left -= l; ax = bx; az = bz; } return null;
  }
  wind(w) { this.wall = w; this.halt(); this.sys.director.release(this); this.set('cut'); this.eyeBoost = 1.2; this.tele('cut', this.def.cut.time, { pos: this.platform.toWorld(w.pos, new Vector3()), bay: w.bay.id }); }
  _stopCut() { this.dust?.stop?.(); this.dust = null; if (this.st === 'cutting' || this.mode === 'dying') this.ctx.events.emit('enemy:cut', { enemy: this, on: false, platform: this.platform.id, bay: this.wall?.bay.id, pos: this.centre(new Vector3()) }); }

  // ── cut salt
  /** Six chips off the head in a cone. */
  spit() {
    const g = this.def.gun, S = this.sys, p = S.player, r = this.rng, from = new Vector3().setFromMatrixPosition(this.rig.node('muzzle').matrixWorld); this.fireFrom(_w); if (!S.sight.clear(_w, from, true)) from.copy(_w); S.target(this, _v); if (!this.astray) _v.addScaledVector(p.vel, (this.dist / g.speed) * r.range(0.2, 0.9)); _v.y += 0.5 * g.gravity * (this.dist / g.speed) ** 2; const dir = new Vector3().subVectors(_v, from).normalize(), err = ((this.astray ? 5 : 1.7) / this.ctx.difficulty.accuracy) * (1 + (p.sliding ? 0.8 : 0) + (p.dashing ? 1.5 : 0)) * (Math.PI / 180); _r.crossVectors(dir, UP).normalize(); _u.crossVectors(_r, dir); dir.addScaledVector(_r, r.range(-1, 1) * err).addScaledVector(_u, r.range(-0.6, 0.6) * err).normalize();
    const c = g.cone * (Math.PI / 180), a0 = r.range(0, 6.28); for (let i = 0; i < g.chips; i++) { const a = a0 + (i / (g.chips - 1)) * Math.PI * 2, k = i === g.chips - 1 ? 0 : c * r.range(0.55, 1), v = dir.clone().addScaledVector(_r, Math.cos(a) * k).addScaledVector(_u, Math.sin(a) * k * 0.6).normalize(); this.ctx.combat.spawnProjectile({ kind: 'chip', pos: from, vel: v.multiplyScalar(g.speed * r.range(0.92, 1.05)), team: 'enemy', damage: g.damage, radius: 0.07, gravity: g.gravity, life: (g.range + 2) / g.speed, source: this }); }
    this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'hewer', muzzle: from.clone(), dir: dir.clone() }); this.jolt.kick(2.4, r.range(-0.8, 0.8), 0); this.bob.kick(-0.5); this.headV = 34; this.ctx.cameraRig.shake(0.1, { pos: from, radius: 20 });
  }

  // ── getting hurt
  /** Half as much again while its head is in the salt. */
  armour() { return this.busy ? this.def.cut.weak : 1; }
  damage(info) { const o = super.damage(info); if (info.zone === 'lamp' && this.lamp && o.dealt > 0 && (this.lampHp -= info.amount) <= 0) this.douse(info); return o; }
  flinch(dir, a, info) { const k = clamp(a / 60, 0.12, 1.4) * force(info); this.jolt.kick(dir.z * 2.4 * k, 0, -dir.x * 2.4 * k); this.bob.kick(-0.3 * k); if (info.weapon === 'roof') return; if (a > 95 || info.type === 'explosive' && a > 45) this.stagger(clamp(0.35 + a / 260, 0.45, 1.1)); }
  cancel() { this._stopCut(); this.wall = null; if (this.st !== 'idle') this.set('press'); this.repath = 0; this.gunCd = Math.max(this.gunCd, 0.4); }
  blocked() { this.repath = 0.4; } flushed() { if (this.st === 'gun' || this.st === 'swing') { this.sys.director.release(this); this.set('press'); } } onAware() { this.eyeBoost = 1.4; this.repath = 0; }
  cleanup() { this._stopCut(); this.wall = null; this._dark_(); this.lamp = false; }
  deathDelay(i) { this.final = 'stall'; if (i.type === 'explosive') return 0; const n = this.rig.node('turret'); this.jet = this.sys.fx('spark_shower', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), normal: UP.clone(), life: 1, scale: 1.1, platform: this.platform }); return this.rng.range(0.8, 1.15); }
  collapse() { this.jet?.stop?.(); this.jet = null; super.collapse(); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['lamp', 'track_l', 'track_r', 'cutter']).slice(0, r.int(1, 2)); o.stiff = 0.4; o.topple = null; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; this.down = false; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.landed(); this.ctx.cameraRig.shake(0.35, { pos: this.centre(new Vector3()), radius: 28 }); } return false; } return this.stT > 0.7; }
  landed() { this.bob.kick(-2.6); this.jolt.kick(1.5, 0, this.rng.range(-1, 1)); this.sys.impact(this, 1); }

  // ── body: a hull on two tracks, a turret that carries the boom and the lamp
  pose0() { this.floorY_ = this.pos.y; this.turn = 0; this.animate(1 / 60); }
  animate(dt) {
    const n = (x) => this.rig.node(x), R = this.rig.root, p = this.pos, live = this.alive, st = live ? this.st : '', t = this.stT, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), N = this.nav, air = this.airborne || (this.mode === 'intro' && ((this.intr === 'climb') || (this.intr === 'drop' && !this.down)) ); const vx = this.real.x, vz = this.real.z, fwd = -vx * sy - vz * cy, side = vx * cy - vz * sy;
    // The hull lies on the floor under its two ends.
    let pt = 0, y = p.y; if (!air) { const f = N.floor(p.x - sy * BASE, p.z - cy * BASE, p.y, 0.8, 1), b = N.floor(p.x + sy * BASE, p.z + cy * BASE, p.y, 0.8, 1), F = f === f && Math.abs(f - p.y) < 0.85 ? f : p.y, B = b === b && Math.abs(b - p.y) < 0.85 ? b : p.y; pt = Math.atan2(F - B, BASE * 2); y = Math.max(p.y - 0.1, (F + B) / 2); } this.floorY_ = air || Math.abs(this.floorY_ - y) > 0.9 ? y : damp(this.floorY_, y, 14, dt); this.pitch = damp(this.pitch, pt, 9, dt);
    const ax = dt > 1e-5 ? (fwd - this.pv.z) / dt : 0; this.pv.z = fwd; this.lean.target = clamp(ax * 0.006, -0.07, 0.07); this.bank.target = clamp(-this.yawRate * fwd * 0.02 - side * 0.02, -0.08, 0.08); const le = this.lean.update(dt), bk = this.bank.update(dt), bo = this.bob.update(dt), j = this.jolt.update(dt), idle = noise1(this.t * 21, this.id) * 0.004 * (live ? 1 : 0); R.position.set(p.x, this.floorY_, p.z); R.quaternion.set(0, Math.sin(this.yaw / 2), 0, Math.cos(this.yaw / 2));
    let bodyY = this.rig.rest('body').y + bo * 0.8 + idle, roll = bk + j.z * 0.035, pit = this.pitch + le + j.x * 0.03; if (this.busy) { bodyY += noise1(this.t * 33, 3) * 0.012; roll += noise1(this.t * 27, 5) * 0.012; pit += 0.02; } if (this.stun > 0 && live) { const u = Math.min(1, this.stun * 1.5); bodyY -= 0.05 * u; roll += noise1(this.t * 5, 7) * 0.05 * u; } if (this.mode === 'dying') { this.sag = Math.min(1, this.sag + dt * 1.6); bodyY -= 0.07 * this.sag; roll += 0.05 * this.sag + noise1(this.t * 17, 2) * 0.03 * (1 - this.sag); } n('body').position.y = bodyY; pyr(pit, 0, roll, n('body').quaternion);
    for (const s of ['l', 'r']) { const v = air ? 0 : fwd + (s === 'l' ? -1 : 1) * this.yawRate * 0.66; this.roll[s] += v * dt; const a = -this.roll[s] / WHEEL, k = ((this.roll[s] % PITCH) + PITCH) % PITCH; pyr(a, 0, 0, n(`wheel_${s}f`).quaternion); pyr(a, 0, 0, n(`wheel_${s}b`).quaternion); n(`lug_${s}`).position.z = this.rig.rest(`lug_${s}`).z - this.rig.rest(`track_${s}`).z + k - PITCH / 2; n(`lug_${s}t`).position.z = this.rig.rest(`lug_${s}t`).z - this.rig.rest(`track_${s}`).z - k + PITCH / 2; }
    // Turret, boom and lamp look for the player: straight at them, or from side to side.
    const know = this.aware && live, T = this.canSee ? this.T.chest : _v.copy(this.last).setY(this.last.y + 1.1), tx = T.x - p.x, tz = T.z - p.z, h = Math.hypot(tx, tz) || 1; let yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : 0, lp = know ? Math.atan2(T.y - p.y - 1.55, Math.max(2, h)) : -0.08; if (!this.canSee || !know) { this.sweep += dt * (know ? 1.5 : 0.7); yw += Math.sin(this.sweep) * (know ? 0.55 : 0.8); } if (this.busy) yw = 0;
    let lift = -0.1, reach = 0, extra = 0; if (st === 'gun') { const u = t / (this.windT || 0.4); lift = keys(u, [[0, -0.1], [0.8, 0.14], [1.1, -0.04], [2, -0.1]]); reach = keys(u, [[0, 0], [0.8, -0.2], [1.05, 0.12], [2, 0]]); } else if (st === 'swing') { const u = t / (this.windT || 0.5), s = this.side ?? 1; extra = keys(u, [[0, 0], [0.8, 0.95 * s], [1.18, -1.05 * s], [1.6, -0.8 * s], [2.4, 0]]); lift = keys(u, [[0, -0.1], [0.8, 0.2], [1.1, -0.12], [2.4, -0.1]]); reach = keys(u, [[0, 0], [0.8, -0.1], [1.1, 0.25], [2.4, 0]]); yw = clamp(yw, -0.5, 0.5); } else if (this.busy) { const u = this.st === 'cutting' ? t : 0; lift = 0.06 + 0.3 * Math.sin(u * 2.6); reach = 0.1 + 0.18 * clamp01(u / 2.5); extra = 0.34 * Math.sin(u * 1.7 + 0.6) * clamp01(u * 2); } else if (Math.abs(fwd) > 0.5) lift = 0.02 + 0.03 * Math.sin(this.t * 3);
    if (this.stun > 0 && live) lift = -0.34; if (this.mode === 'dying') { lift = -0.42; yw = this.turn; } this.turn = dampAngle(this.turn, clamp(yw, -1.2, 1.2) + extra, st === 'swing' ? 22 : this.busy ? 5 : 4.5, dt); this.lift = damp(this.lift, lift, st === 'swing' || st === 'gun' ? 14 : 5, dt); this.reach_ = damp(this.reach_, reach, 12, dt); this.lampP = damp(this.lampP, clamp(lp, -0.5, 0.45), 6, dt);
    pyr(0, this.turn, 0, n('turret').quaternion); pyr(this.lift, 0, 0, n('boom').quaternion); const c = this.rig.rest('cutter'), o = this.rig.rest('boom'); n('cutter').position.z = c.z - o.z - this.reach_; const lampYaw = know && !this.busy ? clamp(wrapPi(yw - this.turn), -0.5, 0.5) : 0; pyr(this.lampP - this.pitch, st === 'swing' ? -extra : lampYaw, 0, n('lamp').quaternion);
    const want = !live ? 0 : this.st === 'cutting' ? 26 : this.busy ? 20 : st === 'gun' ? 24 : st === 'swing' ? 22 : this.aware ? 7 : 0; this.headV = damp(this.headV, want, want ? 7 : 1.6, dt); this.head = (this.head - this.headV * dt) % (Math.PI * 2); pyr(this.head, 0, 0, n('cutter').quaternion);
  }
  late(dt) {
    const k = this.rig.look; this.lampK = damp(this.lampK, this.lamp && this.stun <= 0 ? 1 : this.lamp ? (noise1(this.t * 14, 4) > 0 ? 0.7 : 0.05) : 0, 18, dt); if (k) k.core = this.lampK * (7 + (this.onPlayer ? 4 : 0)) * this.farGlow; this._shine();
  }
}
/** Warm like the player's own; plain white belongs to Number One. */
const LIGHT = [1, 0.72, 0.42];
