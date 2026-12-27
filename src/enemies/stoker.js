// Stoker: a furnace tender with a slag lance. It never hides and never hurries, it just keeps coming, and what is in front of it burns.
// The lance is slow to follow and reaches eight metres. The fuel drum on its back is the way in, and takes its neighbours along.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _m = new Vector3(), _d = new Vector3(), _c = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion();
const GAIT = { hip: 1.0, crouchDrop: 0.42, stride: (v) => clamp(0.7 + 0.4 * v, 0.8, 2.3), duty: [0.67, 0.5], lift: 0.12, bob: 0.03, sway: 0.085, twist: 0.12, walk: 1.55, run: 3.6, kick: 0.9, hunch: 0.2, crouchHunch: 0.45, toeOut: 0.16, stepTime: 0.44, springK: 165, springC: 12, lean: 0.8, headMax: 0.9, crouchRate: 6 };
const RUSH = 4.5, FUSE = 0.75;

export class Stoker extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.42 + 0.3 * k); const d = this.dist; if (d < 9) this.ctx.cameraRig.shake(0.025 * (1 - d / 9) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'flame'; this.cool = this.rng.range(0.2, 0.9); this.repath = 0; this.crouch = 0; this.wantCrouch = 0; this.fYaw = this.yaw; this.fPitch = -0.1; this.aim = 0; this.reach = 0; this.wall = 8; this.wallT = 0; this.pulse = 0; this.patchT = 0; this.stream = null; this.leak = null; this.pilot = 2; this.press = new Spring(140, 9); this.kick = new SpringV(150, 11); this.tankHp = this.def.tank.health * this.ctx.difficulty.health; this.armHp = 60; this.lost = { r: false }; this.fall = null; this.rush = 0; this.gazeYaw = 0; this.gazePitch = 0; this.oGrip = this.rig.rest('hand_ik').clone().sub(this.rig.rest('hand_r')); this.final = null; this.phase = this.rng.range(0, 6); this.ring = null;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h, side) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.6, side });
    return [{ node: n('tank'), type: 'capsule', c: [0, 0.02, 0.03], r: 0.27, h: 0.98, zone: 'core', mult: 3 }, { node: n('head'), type: 'sphere', c: [0, 0.04, -0.06], r: 0.18, zone: 'head', mult: 1.4 }, { node: n('chest'), type: 'box', c: [0, 0.22, -0.04], s: [0.86, 0.62, 0.56], zone: 'body', mult: 0.8 }, { node: n('pelvis'), type: 'box', c: [0, -0.02, 0], s: [0.52, 0.36, 0.42], zone: 'body', mult: 0.8 },
      limb('upperarm_l', [-0.05, -0.18, 0.04], 0.13, 0.5), limb('forearm_l', [0.02, -0.16, -0.09], 0.13, 0.46), limb('upperarm_r', [0.05, -0.18, 0.04], 0.13, 0.5, 'r'), limb('forearm_r', [-0.02, -0.16, -0.09], 0.13, 0.46, 'r'), { node: n('lance'), type: 'box', c: [0, 0.02, -0.42], s: [0.2, 0.24, 1.1], zone: 'limb', mult: 0.6, side: 'r' }, limb('thigh_l', [-0.02, -0.2, -0.07], 0.15, 0.54), limb('thigh_r', [0.02, -0.2, -0.07], 0.15, 0.54), limb('shin_l', [0, -0.22, 0.08], 0.15, 0.56), limb('shin_r', [0, -0.22, 0.08], 0.15, 0.56)];
  }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.3, this.pos.z).applyMatrix4(this.platform.matrix); }
  mid() { return 1.12 - this.crouch * 0.3; }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.face; }
  turnRate() { return this.st === 'burn' ? 0.7 : this.st === 'ignite' ? 1.1 : this.def.turn; }

  // ── brain: come closer, light up, burn, breathe, repeat
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, F = this.def.flame, off = Math.abs(wrapPi(this.bearing - this.yaw)); this.cool -= dt; this.repath -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 7, dt); const over = this.sys.load(this, 1.4); this.aside = over ? Math.sign(this.pos.x - over.cx) || 1 : 0;
    if (!this.aware) { this.face = null; return this.idle(dt); } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; } if (this.lost.r && this.st !== 'rush' && this.st !== 'fuse') { this.douse(); this.set('rush'); }
    switch (this.st) {
      case 'idle': this.set('come'); break;
      case 'come': case 'rest': {
        this.wantCrouch = 0; this._approach(this.st === 'rest' ? this.def.walk * 0.6 : this.def.walk * (this.dist > 14 ? 1.45 : this.dist > 9 ? 1.2 : 1), 2.3); if (this.st === 'rest') { if (this.stT > this.restT) this.set('come'); break; }
        if (this.dist < F.from && this.canHit && this.cool <= 0 && off < 0.7 && D.ask(this, 'flame')) { this.set('ignite'); this.windT = F.ignite / Math.sqrt(tempo); this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'flame', time: this.windT }); this.eyeBoost = 1.2; this.fYaw = this.bearing; this.press.kick(4); } break; }
      case 'ignite': this.speed = 0; this.halt(); this.face = this.bearing; if (this.stT >= this.windT) { this.set('burn'); this.burnT = r.range(F.time[0], F.time[1]); this.light(); } break;
      case 'burn': { // walks on behind the flame; stops early when there has been nothing to burn for a while
        this._approach(this.def.walk * 0.62, 2.6); this.face = this.fYaw; if (this.stT > this.burnT || (this.stT > 0.9 && (this.lostT > 1.1 || this.dist > F.range + 3))) { this.douse(); D.release(this); this.set('rest'); this.restT = r.range(F.rest[0], F.rest[1]) / tempo; this.cool = this.restT * 0.8; const n = this.rig.node('tank'); this.sys.fx('steam_burst', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), dir: new Vector3(0, 1, 0), scale: 0.7, platform: this.platform }); } break; }
      case 'rush': // lance gone, fuel pouring out: it has one thing left to give
        this.rush += dt; this.face = null; this.pilot = 6; if (this.dist > 1.6 && this.sys.reach(this, T.feet)) this.go(T.feet.x, T.feet.y, T.feet.z, this.def.run); else this.halt(); if (this.rush > RUSH || (this.dist < 2.6 && this.canSee && this.rush > 0.6)) { this.halt(); this.set('fuse'); this.eyeBoost = 2; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'flame', time: FUSE }); this.ring = this.sys.fx('telegraph_circle', { pos: this.platform.toWorld(this.pos, new Vector3()), radius: this.def.tank.radius, time: FUSE, platform: this.platform }); } break;
      case 'fuse': this.speed = 0; this.wantCrouch = 0.8; if (this.stT > FUSE) this.die({ ...(this.tornBy ?? { type: 'script' }), zone: 'core', selfMade: true }); break;
    }
  }
  _approach(v, stop) { const T = this.T; if (this.st !== 'burn') this.face = this.dist < 12 || !this.going ? this.bearing : this.vel.lengthSq() > 0.2 ? Math.atan2(-this.vel.x, -this.vel.z) : this.face; const at = this.lostT > 6 && !this.canSee ? this.last : T.feet; if (this.dist < stop && this.canHit) { this.halt(); return; } if (this.repath <= 0) { this.repath = this.rng.range(0.45, 0.8); if (this.sys.reach(this, at, 5)) this.go(at.x, at.y, at.z, v); else { const N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5), n = n0 < 0 ? -1 : N.nearest(this.cls, clamp(at.x, 1 - N.W / 2, N.W / 2 - 1), this.pos.y, clamp(at.z, 1 - N.L / 2, N.L / 2 - 1), 5, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, v); } /* as close as this vehicle allows */ } } if (this.going) this.speed = v; }
  steer(out) { if (this.aside && this.st !== 'rush') out.set(this.aside * 1.8, 0, 0); }
  idle(dt) { if ((this.waitT = (this.waitT ?? this.rng.range(2, 6)) - dt) > 0 || this.going) return; this.waitT = this.rng.range(4, 9); const n = this.nav.nearest(this.cls, this.home.x + this.rng.range(-2, 2), this.home.y, this.home.z + this.rng.range(-2, 2), 1); if (n >= 0 && this.nav.cost[n] < 2) { this.nav.nodePos(n, _v); if (Math.abs(_v.y - this.pos.y) < 0.5) this.go(_v.x, _v.y, _v.z, this.def.walk * 0.6); } }
  cancel() { this.douse(); this.wantCrouch = 0; this.cool = Math.max(this.cool, 0.7); if (this.st !== 'idle' && this.st !== 'rush' && this.st !== 'fuse') this.set('come'); }
  blocked() { this.repath = 0.6; }
  cleanup() { this.douse(); this.ring?.stop?.(); this.ring = null; if (this.mode !== 'dying') { this.leak?.stop?.(); this.leak = null; } }
  onAware() { this.eyeBoost = 1.3; this.press.kick(3); if (this.st === 'idle') this.halt(); }

  // ── the flame. Its sounds follow from enemy:telegraph, enemy:fire and enemy:flame {on: false}
  light() { const m = this.rig.node('muzzle'), F = this.def.flame; this.nozzle(_m, _d); this.reach = 0.5; this.wall = F.range; this.wallT = 0; this.pulse = 0.05; this.patchT = 0.5; this.stream = this.sys.fx('flame_stream', { node: m, dir: _d.clone(), length: F.range, spread: 0.17, platform: this.platform }); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'stoker', muzzle: _m.clone(), dir: _d.clone() }); }
  douse() { if (!this.stream) return; this.stream.stop(); this.stream = null; this.reach = 0; this.ctx.events.emit('enemy:flame', { enemy: this, on: false }); }
  /** Mouth of the lance and the way it points, world space. Pulled back to the body when it pokes through a wall. */
  nozzle(at, dir) { const e = this.rig.node('muzzle').matrixWorld; at.setFromMatrixPosition(e); dir.set(0, 0, -1).transformDirection(e); this.fireFrom(_c); if (!this.sys.sight.clear(_c, at, true)) at.copy(_c); }
  late(dt) {
    const k = this.rig.look; if (k) k.core = this.pilot * this.farGlow; /* the grate and the pilot flame carry it in the dark */ if (!this.stream) return; const F = this.def.flame, S = this.sys, p = S.player; this.nozzle(_m, _d); this.reach = Math.min(F.range, this.reach + 21 * dt);
    if ((this.wallT -= dt) <= 0) { this.wallT = 0.08; const h = this.ctx.physics.raycast(_m, _d, F.range, {}), l = h ? h.distance : F.range; if (Math.abs(l - this.wall) > 0.15) { this.wall = l; this.stream.set({ length: Math.max(0.8, l + 0.2) }); } }
    const L = Math.min(this.reach, this.wall + 0.35); if (p.alive && this.touches(p, L)) { if ((this.pulse -= dt) <= 0) { this.pulse += 0.2; S.hitPlayer(this, F.dps * 0.2, _d.clone(), 'flame', 'fire'); } } else this.pulse = Math.max(0.05, Math.min(0.2, this.pulse));
    if ((this.patchT -= dt) <= 0) { this.patchT = 0.6; const s = clamp(Math.min(L - 0.3, this.dist + this.rng.range(-0.8, 0.8)), 1.8, F.range); this.platform.toLocal(_v.copy(_m).addScaledVector(_d, s), _w); const y = this.nav.floor(_w.x, _w.z, _w.y, 0.3, 2.6); if (y === y && !this.nav.slagAt(_w.x, y, _w.z)) S.hazards.ignite(this, _w.x, y, _w.z); }
  }
  /** Is the player in the cone, with nothing in between? Feet, chest and head are tested, whichever is closest to the axis counts. */
  touches(p, L) { let hit = false; for (let i = 0; i < 3 && !hit; i++) { if (i === 0) _p.copy(p.chest); else if (i === 1) _p.copy(p.eye); else _p.copy(p.pos).setY(p.pos.y + 0.3); _v.subVectors(_p, _m); const s = _v.dot(_d); if (s < -0.2 || s > L + 0.2) continue; const rad = 0.25 + Math.max(0, s) * 0.17 + 0.25; if (_v.lengthSq() - s * s < rad * rad && this.sys.sight.clear(_m, _p, true)) hit = true; } return hit; }

  // ── getting hurt
  /** The drum has its own, smaller health; when that is gone so is everything else. */
  armour(info) { if (info.zone !== 'core') return 1; this.tankHp -= info.amount; return this.tankHp > 0 ? 1 : Math.max(1, (this.health + 1) / Math.max(1e-3, info.amount)); }
  flinch(dir, a, info) {
    const big = a > 60 || info.type === 'explosive' || info.weapon === 'longbow'; this.body.hit(dir, clamp(a / 45, 0.15, 1.5) * force(info), info.zone, this.sideOf(info.point)); this.kick.kick(a * 0.02, 0, 0);
    if (info.zone === 'core') { this.eyeBoost = Math.max(this.eyeBoost, 0.5); this.leaking(clamp(1 - this.tankHp / this.def.tank.health, 0.2, 1)); }
    if (info.hitbox?.side === 'r' && !this.lost.r) { this.armHp -= a; if (this.armHp <= 0) return this.tear(info); } if (big && this.st !== 'fuse') this.stagger(clamp(0.3 + a / 200, 0.35, 0.9));
  }
  leaking(k) { const n = this.rig.node('tank'); if (!this.leak) { this.sys.sound('stoker_tank', { node: n, volume: 0.8 }); this.leak = this.sys.fx('fire', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), scale: 0.35 + 0.4 * k, platform: this.platform }); } else this.leak.set?.({ scale: 0.35 + 0.4 * k }); }
  /** The lance arm comes off. The hose burns; now it runs. */
  tear(info) {
    this.lost.r = true; this.tornBy = { type: info.type, weapon: info.weapon, team: info.team, dir: info.dir, point: info.point, amount: 40 }; this.douse(); this.sys.director.release(this); this.body.arms.r.gone = true; for (const h of this.target.hitboxes) if (h.side === 'r') h.enabled = false;
    this.sys.wrecks.add(this, { only: ['upperarm_r', 'forearm_r'], breaks: ['upperarm_r'], impulse: info.dir ? { at: this.platform.toLocal(info.point), dir: this.platform.dirToLocal(info.dir), k: 90 } : null, limp: true }); const p = this.rig.node('pauldron_r'); this.sys.fx('spark_shower', { pos: new Vector3().setFromMatrixPosition(p.matrixWorld), normal: new Vector3(1, 0.4, 0), node: p, scale: 0.8, life: 1.2, platform: this.platform }); this.plates.say(new Vector3().setFromMatrixPosition(p.matrixWorld), new Vector3(0.8, 0.5, 0).normalize(), 1.4); this.plates.stumps.push(this.rig.node('chest')); this.leaking(1); this.body.hit(new Vector3(-0.7, 0, 0.6), 2); this.stagger(0.8);
  }
  /** The drum takes a moment to go: long enough to see it, and to be somewhere else. */
  deathDelay(i) {
    this.final = i.zone === 'core' || i.weapon === 'wagon' ? 'tank' : i.type === 'explosive' && (i.amount ?? 0) > 45 ? 'tank' : 'fold'; const n = this.rig.node('tank'); if (this.final === 'tank') { this.leaking(1); this.sys.sound('stoker_tank', { node: n, volume: 1.2, rate: 1.15 }); this.jet = this.sys.fx('steam_jet', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), dir: new Vector3(0, 1, 0), scale: 0.9, life: 0.8, platform: this.platform }); return i.selfMade ? 0.05 : 0.5; } this.leak?.stop?.(); this.leak = null; return this.rng.range(0.7, 1);
  }
  collapse() {
    this.leak?.stop?.(); this.jet?.stop?.(); this.leak = this.jet = null; if (this.final === 'tank') { const p = new Vector3().setFromMatrixPosition(this.rig.node('tank').matrixWorld), K = this.def.tank; /* FX draws explosion_tank for it */ this.ctx.combat.explode({ pos: p, radius: K.radius, damage: K.damage, team: 'neutral', source: this, kind: 'medium', weapon: 'tank', platform: this.platform, impulse: 11 }); this.sys.jolt(this.platform, { heave: -0.08 }); const f = this.nav.floor(this.pos.x, this.pos.z, this.pos.y, 0.4, 0.5); if (f === f) this.sys.hazards.ignite(this, this.pos.x, f, this.pos.z, { radius: 1.5, life: 4.5 }); } super.collapse();
  }
  wreckage(i) { const r = this.rng; if (this.final === 'tank') return { breaks: ['tank', 'upperarm_l', 'upperarm_r', 'head', r.chance(0.5) ? 'thigh_l' : 'thigh_r', 'chest'], burst: { at: this.pos.clone().setY(this.pos.y + 1.5), k: 7, up: 3 }, limp: true }; const o = super.wreckage(i); if (o.breaks !== 'all') { o.stiff = 0.7; o.breaks = r.chance(0.35) ? ['tank'] : []; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; this.fall = { down: false, t: 0 }; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); const f = this.fall; if (!f.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; f.down = true; this.body.land(this._sync(), 1.1); this.crouch = 0.9; this.sys.impact(this, 1); this.sys.jolt(this.platform, { heave: -0.1 }); } return false; } f.t += dt; this.crouch = damp(this.crouch, f.t > 0.3 ? 0 : 0.95, f.t > 0.3 ? 5 : 18, dt); return f.t > 0.95; }
  landed() { this.body.land(this._sync(), 0.8); this.sys.impact(this, 0.8); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this.fYaw = this.yaw; this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, st = live ? this.st : '', t = this.stT, haul = this.mode === 'intro' && this.intr === 'climb'; B.clearPose(); b.air = haul || (this.mode === 'intro' && this.intr === 'drop' && !this.fall.down) || this.airborne; b.tuck = b.air ? (haul ? 0.35 + 0.25 * Math.sin(this.t * 7) : 0.35) : 0; b.crouch = this.crouch + (this.hop && this.hop.pre > 0 ? 0.6 : 0);
    const know = this.aware && (this.canSee || this.lostT < 6), at = this.canSee ? T.chest : this.last, tx = at.x - this.pos.x, tz = at.z - this.pos.z, h = Math.hypot(tx, tz) || 1, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.35, this.id) * 0.7, pt = know ? Math.atan2(at.y + (this.canSee ? 0 : 1.1) - this.pos.y - 1.75, h) : -0.1; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-7 * dt)); this.gazePitch = damp(this.gazePitch, pt, 7, dt);
    // The lance follows the player at a walking pace; the sweep on top fills the corridor.
    const hot = st === 'burn' || st === 'ignite', F = this.def.flame, rate = (st === 'burn' ? F.sweep * Math.sqrt(this.ctx.difficulty.accuracy) : 3.5) * dt, goal = know ? Math.atan2(-tx, -tz) + (st === 'burn' ? Math.sin(t * 2.3 + this.phase) * 0.14 : 0) : this.yaw, ty = know ? Math.atan2(at.y - 0.1 - this.pos.y - 1.12, Math.max(1.5, h - 0.8)) : -0.15; this.fYaw = wrapPi(this.fYaw + clamp(wrapPi(goal - this.fYaw), -rate, rate)); const d = wrapPi(this.fYaw - this.yaw); if (Math.abs(d) > 1) this.fYaw = wrapPi(this.yaw + clamp(d, -1, 1)); this.fPitch = damp(this.fPitch, clamp(ty, -0.6, 0.65), st === 'burn' ? 3 : 8, dt); this.aim = damp(this.aim, hot ? 1 : live && know && this.dist < 13 ? 0.55 : 0, hot ? 12 : 5, dt);
    b.aimYaw = clamp(wrapPi(this.fYaw - this.yaw), -0.8, 0.8); b.aimPitch = clamp(this.gazePitch, -0.35, 0.35); b.aimW = live && know ? 0.35 + 0.5 * this.aim : 0.1; b.look.yaw = clamp(this.gazeYaw, -1.3, 1.3); b.look.pitch = clamp(this.gazePitch, -0.6, 0.5); b.look.w = live ? 0.95 : 0.1; const pr = this.press.update(dt), k = this.kick.update(dt); p.cPitch += pr * 0.03 + k.x * 0.05; p.cYaw -= 0.25 * this.aim;
    if (st === 'burn') { p.z += 0.05 + noise1(this.t * 21, 3) * 0.008; p.cPitch += noise1(this.t * 17, 4) * 0.018; p.y -= 0.03; } if (st === 'ignite') { const u = clamp01(t / (this.windT || 0.5)); p.z += 0.09 * u; p.cPitch += 0.12 * Math.sin(u * Math.PI); } if (st === 'rest') p.sPitch -= 0.12 * clamp01(t * 3) * clamp01((this.restT - t) * 3);
    if (st === 'rush') { p.sPitch -= 0.22; p.cRoll += noise1(this.t * 5, 6) * 0.16; p.hYaw += noise1(this.t * 9, 7) * 0.3; } if (st === 'fuse') { p.cPitch += noise1(this.t * 23, 8) * 0.12; p.cRoll += noise1(this.t * 21, 9) * 0.14; } if (this.stun > 0 && live) { const u = Math.min(1, this.stun * 2.5); p.cPitch += 0.2 * u; p.hPitch += 0.2 * u; p.y -= 0.05 * u; p.cRoll += noise1(this.t * 6, 2) * 0.12 * u; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 1.5); const u = this.sag; if (this.final === 'tank') { p.cPitch += 0.3 * u + noise1(this.t * 24, 3) * 0.2; p.cYaw += noise1(this.t * 19, 4) * 0.3; p.cRoll += noise1(this.t * 21, 5) * 0.2; b.crouch = 0.3 * u; } else { b.crouch = u * 0.9; p.cPitch -= 0.3 * u; p.hPitch -= 0.5 * u; } }
    const want = this.mode === 'dying' ? (this.final === 'tank' ? 14 : 0) : st === 'burn' ? 9 + noise1(this.t * 30, 1) * 3 : st === 'ignite' ? 6 + 14 * clamp01(t / (this.windT || 0.5)) : st === 'rush' || st === 'fuse' ? 7 + 5 * Math.sin(this.t * (st === 'fuse' ? 46 : 18)) : this.stun > 0 ? 0.8 : 4.6 + noise1(this.t * 11, this.id) * 1.4; this.pilot = damp(this.pilot, live || this.mode === 'dying' ? want : 0, 20, dt);
    B.torso(dt, b); this.arms(b.air); B.finish(b); const tk = this.rig.node('tank'); pyr(k.x * 0.03 + noise1(this.t * 9, 5) * (st === 'burn' ? 0.012 : 0.003), 0, k.z * 0.03, tk.quaternion);
  }
  arms(air) {
    const B = this.body, R = B.arms.r, L = B.arms.l, w = this.aim, grab = this.mode === 'intro' && this.intr === 'climb' ? this.site.grab ?? 0 : 0;
    pyr(this.fPitch * w - 0.62 * (1 - w), wrapPi(this.fYaw - this.yaw) * w + 0.35 * (1 - w), 0, _qa); if (!R.gone) { _p.set(-0.03, -0.55, -0.3).applyQuaternion(pyr(0, wrapPi(this.fYaw - this.yaw), 0, _q)); _h.set(-0.02, -0.66, -0.16).applyQuaternion(B.CQ); _h.lerp(_p, w).add(R.S); if (air) _h.y += 0.1; if (grab > 0) { this._hold(1, _p); _h.lerp(_p, grab); } _pole.set(0.85, -0.35, 0.55).applyQuaternion(B.CQ); B.arm('r', _h, _qa, _pole); }
    // The other hand holds the lance by its front grip, or hangs when there is nothing left to hold.
    if (R.gone || grab > 0) { const s = Math.cos(B.phase * Math.PI * 2) * 0.2 * clamp01(B.speed / 2); _h.set(-0.12, -0.7, -0.06 - s).applyQuaternion(B.CQ).add(L.S); pyr(-0.2, 0, -0.1, _qb).premultiply(B.CQ); if (grab > 0) { this._hold(-1, _p); _h.lerp(_p, grab); } } else { _h.copy(this.oGrip).applyQuaternion(R.Q).add(R.H); _qb.copy(R.Q).multiply(pyr(0.1, 0.2, 0.9, _q)); } _pole.set(-0.8, -0.55, 0.35).applyQuaternion(B.CQ); B.arm('l', _h, _qb, _pole);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
}
