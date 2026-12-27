// Pointsman: a yard hand with a signal lamp for a head. It has no gun. It runs for whatever set of points the player has thrown and throws it back,
// squealing with pleasure; with nothing left to throw it comes over with a shock baton. Get that one first, and the roads stay yours.
import { Vector3, Quaternion } from 'three';
import { SpringV, clamp, clamp01, damp, noise1, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js'; import { leverSpot, onRoad } from './roads.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion();
const GAIT = { hip: 0.725, crouchDrop: 0.32, stride: (v) => clamp(0.5 + 0.3 * v, 0.55, 2.3), duty: [0.6, 0.38], lift: 0.15, bob: 0.024, sway: 0.035, twist: 0.2, walk: 2.2, run: 6.4, kick: 0.6, hunch: 0.12, crouchHunch: 0.6, toeOut: 0.12, stepTime: 0.2, headMax: 1.4, lean: 1.15, runDrop: 0.05 };

export class Pointsman extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => this.sys.step(this, l.pos, 0.08 + 0.16 * k)); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'melee'; /** The set of points it is after, and the place to stand. */ this.job = null; this.spot_ = null; this.jobT = 0; this.cool = this.rng.range(0.2, 0.7); this.batonCd = 0; this.repath = 0; this.side = this.rng.sign(); this.crouch = 0; this.wantCrouch = 0; this.dwell = 0; this.thrown_ = 0; this.beat = this.rng.range(0, 6); this.glee = 0; this.armHp = 26; this.lost = { r: false, head: false }; this.fall = null; this.gazeYaw = 0; this.gazePitch = 0; this.rec = new SpringV(170, 10); this.spark = 0; this.tilt = this.rng.range(-0.08, 0.08); this.beacon = 1; this.final = null;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h, side) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.8, side });
    return [{ node: n('head'), type: 'sphere', c: [0, 0.09, -0.04], r: 0.175, zone: 'head', mult: 2 }, { node: n('chest'), type: 'box', c: [0, 0.11, 0.02], s: [0.36, 0.34, 0.38], zone: 'body', mult: 1 }, { node: n('pelvis'), type: 'box', c: [0, 0.02, 0.01], s: [0.26, 0.26, 0.24], zone: 'body', mult: 1 },
      limb('upperarm_l', [-0.02, -0.11, 0.02], 0.075, 0.32), limb('forearm_l', [0, -0.12, -0.05], 0.07, 0.34), limb('upperarm_r', [0.02, -0.11, 0.02], 0.075, 0.32, 'r'), limb('forearm_r', [0, -0.12, -0.05], 0.07, 0.34, 'r'), limb('thigh_l', [-0.01, -0.12, -0.07], 0.08, 0.36), limb('thigh_r', [0.01, -0.12, -0.07], 0.08, 0.36), limb('shin_l', [0, -0.11, 0.13], 0.075, 0.38), limb('shin_r', [0, -0.11, 0.13], 0.075, 0.38), limb('foot_l', [0, -0.11, -0.07], 0.075, 0.32), limb('foot_r', [0, -0.11, -0.07], 0.075, 0.32)];
  }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.05, this.pos.z).applyMatrix4(this.platform.matrix); }
  mid() { return 0.78 - Math.min(1, this.crouch) * 0.26; }
  set(s) { this.st = s; this.stT = 0; }

  // ── the points
  get points() { return this.ctx.convoyArt?.points ?? null; }
  /** Does this set of points stand the way the player wants it? On the spur: yes, unless the player is standing there. On the main road: only once they have settled down on the spur. */
  wants(d) {
    const T = this.T.feet, spur = d.routes?.[1], on = this.sys.player.platform === this.platform && spur && onRoad(this.platform, spur, T.x, T.z); return d.state === 1 ? !on : on && this.dwell > 1.1;
  }
  /** Nearest set worth throwing that nobody else is running for. */
  choose() {
    const L = this.points?.list; if (!L) return null; let best = null, bd = 1e9; for (const d of L) { if (d.platform !== this.platform.id || d.locked || !this.wants(d)) continue; const o = this.sys.jobs.get(d); if (o && o !== this && o.alive && o.job === d) continue; const m = this.platform.markers.get(d.lever)?.pos; if (!m) continue; const s = Math.hypot(m.x - this.pos.x, m.z - this.pos.z) - (d === this.job ? 2 : 0); if (s < bd) { bd = s; best = d; } } return best;
  }
  take(d) { if (this.job === d) return; this.drop(); this.job = d; if (!d) return; this.sys.jobs.set(d, this); this.spot_ = leverSpot(this.nav, d, this.cls, this.pos); if (!this.spot_) this.drop(); }
  drop() { if (this.job && this.sys.jobs.get(this.job) === this) this.sys.jobs.delete(this.job); this.job = this.spot_ = null; }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, p = this.sys.player; this.cool -= dt; this.batonCd -= dt; this.repath -= dt; this.glee = Math.max(0, this.glee - dt); this.crouch = damp(this.crouch, this.sys.load(this) ? 1.05 : this.wantCrouch, 10, dt);
    // How long the player has been standing on a spur.
    let on = false; if (p.platform === this.platform) for (const q of this.platform.def.points ?? []) if (onRoad(this.platform, q.routes[1], T.feet.x, T.feet.z)) on = true; this.dwell = on ? this.dwell + dt : 0;
    if (!this.aware) { if ((this.jobT -= dt) <= 0) { this.jobT = 0.3; if (this.choose()) this.wake(true); } return this.idle(dt); } if (this.react > 0) { this.react -= dt * 1.6; this.face = this.bearing; return; }
    if (this.st === 'idle') this.set('chase'); const level = Math.abs(T.feet.y - this.pos.y) < 1.1;
    if (this.st !== 'throw' && this.st !== 'baton' && this.st !== 'back') { // look up from time to time: is there something to throw?
      if ((this.jobT -= dt) <= 0) { this.jobT = 0.18; const was = this.job, j = this.cool <= 0 ? this.choose() : null; this.take(j); if (this.job && this.job !== was) { this.set('seek'); this.repath = 0; this.eyeBoost = 1; } else if (!this.job && this.st === 'seek') this.set('chase'); }
      if (!this.lost.r && this.dist < d.baton.range && level && this.canHit && this.batonCd <= 0 && D.ask(this, 'melee')) { this.halt(); this.set('baton'); this.struck = false; this.windT = d.baton.time / Math.sqrt(Math.min(1, tempo)); this.eyeBoost = 1; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'baton', time: this.windT }); }
    }
    switch (this.st) {
      case 'seek': { const s = this.spot_; if (!s) { this.set('chase'); break; } this.wantCrouch = 0; this.face = null; if (Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < 0.32 && Math.abs(this.pos.y - s.y) < 0.4) { this.halt(); this.set('throw'); this.tried = 0; this.windT = d.lever.time; this.eyeBoost = 1.6; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'lever', time: this.windT, pos: this.platform.toWorld(_v.set(s.lx, s.y + 1, s.lz), new Vector3()) }); break; } if (this.repath <= 0 || !this.going) { this.repath = 0.5; this.go(s.x, s.y, s.z, d.run); } this.speed = d.run; break; }
      case 'throw': { // both hands on the lever; hit it now and it lets go
        const s = this.spot_, j = this.job; if (!s || !j) { this.set('chase'); break; } this.speed = 0; this.face = Math.atan2(-(s.lx - this.pos.x), -(s.lz - this.pos.z)); if (!this.wants(j)) { this.drop(); this.set('chase'); break; } if (this.stT < this.windT + this.tried * 0.3) break;
        if (this.points.toggle(this.platform.id, j.id, 'enemy')) { this.thrown_++; this.glee = 0.9; this.eyeBoost = 2; this.sys.sound('pointsman_squeal', { node: this.rig.node('head') }); this.drop(); this.cool = d.lever.rest / tempo; this.jobT = 0; this.set('cheer'); } else if (++this.tried > 6) { this.drop(); this.cool = 0.8; this.set('chase'); } break; } // a wagon is on the blades: try again
      case 'cheer': this.speed = 0; this.face = this.bearing; if (this.stT > 0.45) this.set('chase'); break;
      case 'chase': { // nothing to throw: circle in, never quite straight
        this.wantCrouch = 0; const ready = this.batonCd < 0.25 && !this.lost.r, R = ready ? 0.9 : 5; this.speed = d.run * (this.dist > 7 ? 1 : 0.8); this.face = this.dist < 6 ? this.bearing : null;
        if (this.repath <= 0) { this.repath = r.range(0.2, 0.4); if (!ready && r.chance(0.12)) this.side *= -1; const a = this.bearing + Math.PI + (ready ? 0 : this.side * r.range(0.4, 0.9)); if (!ready || !this.sys.reach(this, T.feet)) { const n = this.nav.nearest(this.cls, T.feet.x - Math.sin(a) * R, this.pos.y, T.feet.z - Math.cos(a) * R, 1.5); if (n >= 0) { this.nav.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, this.speed); } else this.side *= -1; } else this.go(T.feet.x, T.feet.y, T.feet.z, this.speed); } if (ready && this.dist < 1.3) this.halt(); break; }
      case 'baton': { this.speed = 0; if (this.stT < this.windT * 0.7) this.face = this.bearing; const w = this.windT; if (!this.struck && this.stT >= w) { this.struck = true; const hit = this.sys.strike(this, { range: d.baton.range + 0.2, arc: 0.95, amount: d.baton.damage, knock: 2.4, up: 0.6, weapon: 'baton', type: 'shock' }), m = new Vector3().setFromMatrixPosition(this.rig.node('muzzle').matrixWorld); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'baton', muzzle: m, dir: this.platform.dirToWorld(new Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), new Vector3()) }); if (hit) this.glee = 0.6; } if (this.stT > w + 0.38) { D.release(this); this.batonCd = r.range(1.3, 2.1) / tempo; this.set('back'); this.hopT = r.range(0.4, 0.7); this.side = r.sign(); this.repath = 0; } break; }
      case 'back': { this.face = this.bearing; this.speed = d.run * 0.75; if (this.repath <= 0) { this.repath = 0.3; const a = this.bearing + Math.PI + this.side * 0.7, n = this.nav.nearest(this.cls, this.pos.x - Math.sin(a) * 3, this.pos.y, this.pos.z - Math.cos(a) * 3, 1.5); if (n >= 0) { this.nav.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, this.speed); } } if (this.stT > this.hopT) this.set('chase'); break; }
    }
  }
  idle(dt) { if ((this.waitT = (this.waitT ?? this.rng.range(0.5, 3)) - dt) > 0 || this.going) return; this.waitT = this.rng.range(1.5, 4); const n = this.nav.nearest(this.cls, this.home.x + this.rng.range(-3, 3), this.home.y, this.home.z + this.rng.range(-3, 3), 1); if (n >= 0 && this.nav.cost[n] < 2) { this.nav.nodePos(n, _v); if (Math.abs(_v.y - this.pos.y) < 0.6) this.go(_v.x, _v.y, _v.z, this.def.walk); } }
  blocked() { this.repath = 0.3; if (this.st === 'seek') { this.drop(); this.cool = 1.5; this.set('chase'); } }
  cancel() { if (this.st !== 'idle') this.set('chase'); this.drop(); this.jobT = 0; this.batonCd = Math.max(this.batonCd, 0.5); this.repath = 0; } flushed() { if (this.st === 'throw') { this.drop(); this.cool = 0.6; this.set('chase'); } }
  cleanup() { this.drop(); } onAware() { this.eyeBoost = 1.4; this.halt(); }

  // ── getting hurt
  flinch(dir, a, info) {
    const heavy = info.weapon === 'longbow' || info.weapon === 'anvil' || info.type === 'explosive' || a > 30, k = clamp(a / 16, 0.4, 3); this.body.hit(dir, Math.min(4.5, k * force(info)), info.zone, this.sideOf(info.point)); this.rec.kick(1.5 * k, (Math.random() - 0.5) * 3 * k, 0); const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.shove(dir.x * c + dir.z * s, -dir.x * s + dir.z * c, clamp(a / 12, 0.8, 4)); if (info.hitbox?.side === 'r' && !this.lost.r && (this.armHp -= a) <= 0) this.tear(info); if (heavy || a > 18 || this.st === 'throw') this.stagger(heavy ? 0.6 : 0.35);
  }
  /** The baton arm comes off. It can still throw a lever. */
  tear(info) { this.lost.r = true; this.body.arms.r.gone = true; for (const h of this.target.hitboxes) if (h.side === 'r') h.enabled = false; const n = this.rig.node('upperarm_r'), at = new Vector3().setFromMatrixPosition(n.matrixWorld); this.sys.wrecks.add(this, { only: ['upperarm_r', 'forearm_r'], breaks: ['upperarm_r'], impulse: info.dir ? { at: this.platform.toLocal(info.point), dir: this.platform.dirToLocal(info.dir), k: 30 } : null, limp: true }); this.sys.fx('spark_shower', { pos: at, normal: new Vector3(1, 0.4, 0).normalize(), node: this.rig.node('chest'), scale: 0.6, life: 0.8, platform: this.platform }); this.plates.say(at.clone(), new Vector3(0.8, 0.5, 0).normalize(), 0.9); this.plates.stumps.push(this.rig.node('chest')); this.sys.director.release(this); }
  deathDelay(i) { if (i.type === 'explosive' || i.weapon === 'longbow' || -this.health > this.maxHealth * 0.6) return 0; this.final = i.zone === 'head' ? 'lamp' : i.type === 'shock' || i.type === 'fire' ? 'jig' : this.rng.chance(0.5) ? 'jig' : 'fold'; if (this.final === 'lamp') this.loseLamp(i); return { lamp: this.rng.range(0.5, 0.9), jig: this.rng.range(0.45, 0.75), fold: this.rng.range(0.2, 0.4) }[this.final]; }
  /** The signal head pops off its neck; the legs run on for a moment. */
  loseLamp(i) { if (this.lost.head) return; this.lost.head = true; const at = new Vector3().setFromMatrixPosition(this.rig.node('head').matrixWorld); this.sys.wrecks.add(this, { only: ['head'], breaks: ['head'], impulse: i.dir ? { at: this.platform.toLocal(i.point ?? at), dir: this.platform.dirToLocal(i.dir).add(_v.set(0, 0.6, 0)).normalize(), k: 42 } : null, limp: true }); this.plates.say(at, new Vector3(0, 1, 0), 0.9); this.sys.fx('spark_shower', { pos: at.clone(), normal: new Vector3(0, 1, 0), node: this.rig.node('chest'), scale: 0.7, life: 0.7, platform: this.platform }); }
  wreckage(i) { const o = super.wreckage(i); if (o.breaks !== 'all') { const r = this.rng; o.breaks = r.shuffle(['forearm_l', 'upperarm_r', 'shin_l', 'foot_r', 'head', 'thigh_r']).slice(0, r.int(0, 2)); if (i.weapon === 'anvil' || i.weapon === 'longbow') o.breaks.push('chest', 'thigh_l'); o.stiff = 0.25; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 15); this.vy = -8; this.fall = { t: 0, down: false }; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); const f = this.fall; if (!f.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; f.down = true; this.body.land(this._sync(), 1); this.crouch = 0.9; this.sys.impact(this, 0.6); } return false; } f.t += dt; this.crouch = damp(this.crouch, f.t > 0.12 ? 0 : 0.9, 12, dt); return f.t > 0.4; }
  landed() { this.body.land(this._sync(), 0.6); this.sys.impact(this, 0.25); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, st = live ? this.st : '', t = this.stT, haul = this.mode === 'intro' && this.intr === 'climb'; B.clearPose(); b.air = haul || (this.mode === 'intro' && this.intr === 'drop' && !this.fall.down) || this.airborne; b.tuck = b.air ? (haul ? 0.35 + 0.3 * Math.sin(this.t * 9) : 0.5) : 0; b.crouch = this.crouch + (this.hop && this.hop.pre > 0 ? 0.6 : 0);
    // The lamp is always looking for something: the player, a lever, the player again.
    const s = this.spot_, know = this.aware && (this.canSee || this.lostT < 6), job = s && (st === 'throw' || (st === 'seek' && Math.sin(this.t * 2.6 + this.beat) > -0.3)), at = job ? _v.set(s.lx, s.y + 0.9, s.lz) : this.canSee ? T.chest : this.last, tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know || job ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.9, this.id) * 1.2, pt = know || job ? Math.atan2(at.y - this.pos.y - 1.3, Math.hypot(tx, tz) || 1) : noise1(this.t * 0.7, this.id + 5) * 0.3; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-15 * dt)); this.gazePitch = damp(this.gazePitch, pt, 14, dt);
    b.look.yaw = clamp(this.gazeYaw, -1.7, 1.7); b.look.pitch = clamp(this.gazePitch, -0.8, 0.7); b.look.w = live ? 1 : 0.1; b.aimYaw = clamp(this.gazeYaw, -0.6, 0.6); b.aimPitch = 0; b.aimW = know && !job ? 0.35 : 0.05; const rc = this.rec.update(dt); p.hRoll = this.tilt + noise1(this.t * 1.1, this.id + 9) * 0.16; p.cPitch += rc.x * 0.04; p.cYaw += rc.y * 0.04;
    let pull = -1; if (st === 'throw') { pull = clamp01(t / (this.windT || 0.5)); const h = keys(pull, [[0, 0], [0.35, 0.3], [0.8, 1], [1, 0.7]]); p.sPitch -= 0.28 - 0.5 * h; p.z += -0.05 + 0.17 * h; p.y -= 0.05 + 0.05 * h; p.cRoll += 0.25 * h; p.x = Math.sin(this.t * 47) * 0.006 * h; } if (st === 'cheer' || this.glee > 0) { const g = Math.min(1, this.glee * 2); p.y += Math.abs(Math.sin(this.t * 17)) * 0.07 * g; p.hRoll += Math.sin(this.t * 17) * 0.35 * g; p.cPitch += 0.14 * g; }
    const sw = st === 'baton' ? t / (this.windT || 0.35) : -1; if (sw >= 0) { p.cYaw += keys(sw, [[0, 0], [0.8, -0.75], [1.1, 0.7], [2.1, 0]]); p.cPitch += keys(sw, [[0, 0], [0.8, 0.22], [1.1, -0.45], [2.1, 0]]); p.z += keys(sw, [[0, 0], [0.8, 0.07], [1.1, -0.2], [2.1, 0]]); } if (this.stun > 0 && live) { const u = Math.min(1, this.stun * 4); p.cPitch += 0.25 * u; p.hPitch += 0.3 * u; p.cRoll += noise1(this.t * 9, 3) * 0.35 * u; p.y -= 0.05 * u; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 2); const u = this.sag, k = this.final; if (k === 'jig') { p.cYaw += noise1(this.t * 21, 1) * 1.1; p.cPitch += noise1(this.t * 19, 2) * 0.6; p.hYaw += noise1(this.t * 26, 4) * 1.4; p.y += Math.abs(noise1(this.t * 14, 5)) * 0.05; b.crouch = 0.5 * u; } else if (k === 'lamp') { this.vel.x += noise1(this.t * 2.4, this.id) * 30 * dt; this.vel.z += noise1(this.t * 2.4, this.id + 8) * 30 * dt; p.cPitch += 0.3 * u; p.cRoll += noise1(this.t * 6, 6) * 0.5; b.crouch = u * 0.3; } else { b.crouch = u; p.cPitch -= 0.5 * u; p.hPitch -= 0.8 * u; } }
    B.torso(dt, b); this.arms(b.air, pull, sw); B.finish(b); const wag = noise1(this.t * 3, this.id) * 0.05; pyr(clamp(B.af * 0.012, -0.35, 0.35) + wag + B.hs.x * 1.2, 0, clamp(-B.ar * 0.012, -0.3, 0.3) + rc.y * 0.06, this.rig.node('mast').quaternion);
  }
  arms(air, pull, sw) {
    const B = this.body, R = B.arms.r, L = B.arms.l, run = B.run, w = Math.cos(B.phase * Math.PI * 2) * clamp01(B.speed / 2.5), grab = this.mode === 'intro' && this.intr === 'climb' ? this.site.grab ?? 0 : 0;
    for (const [m, s, g] of [[R, 1, R.gone], [L, -1, false]]) {
      if (g) continue; const sg = s * w; _h.set(0.05 * s, -0.40 + Math.abs(sg) * 0.1 + 0.07 * run, -0.05 + sg * (0.22 + 0.08 * run) - 0.05 * run).applyQuaternion(B.CQ).add(m.S); pyr((s > 0 ? 0.35 : -0.1) + sg * -0.9 + 0.5 * run, s > 0 ? 0.25 : 0, 0, _qa).premultiply(B.CQ);
      if (this.glee > 0 && pull < 0 && sw < 0) { const k = Math.min(1, this.glee * 3); _p.set(0.16 * s, 0.30 + 0.06 * Math.sin(this.t * 17 + s), -0.12).applyQuaternion(B.CQ).add(m.S); _h.lerp(_p, k); _qa.slerp(pyr(1.3, 0.3 * s, 0.4 * s, _q), k); }
      if (pull >= 0) { const k = clamp01(pull * 5), h = keys(pull, [[0, 0], [0.35, 0.25], [0.8, 1], [1, 0.8]]); _p.set(0.05 * s + 0.16 * h, 0.98 - 0.10 * h - 0.04 * s, -0.64 + 0.24 * h); _h.lerp(_p, k); _qa.slerp(pyr(0.5, 0.2 * s, 0, _q), k); }
      if (s > 0 && sw >= 0) { _p.set(keys(sw, [[0, 0.05], [0.8, 0.30], [1.1, -0.22], [2.1, 0.05]]), keys(sw, [[0, -0.36], [0.8, 0.26], [1.1, -0.20], [2.1, -0.38]]), keys(sw, [[0, -0.05], [0.8, 0.12], [1.1, -0.42], [2.1, -0.08]])).add(m.S); _h.copy(_p); pyr(keys(sw, [[0, 0.3], [0.8, 1.5], [1.1, -0.25], [2.1, 0.3]]), keys(sw, [[0, 0.2], [0.8, -0.5], [1.1, 0.5], [2.1, 0.2]]), 0, _qa); }
      if (air) _h.y += 0.14; if (grab > 0) { this._hold(s, _p); _h.lerp(_p, grab); _qa.slerp(pyr(1.1, 0, 0, _q), grab); } _pole.set(0.7 * s, -0.6, 0.55).applyQuaternion(B.CQ); _qb.copy(_qa); B.arm(s > 0 ? 'r' : 'l', _h, _qb, _pole);
    }
    const c = pull >= 0 ? 0.02 : 0.25 + 0.2 * noise1(this.t * 2.2, this.id) + (this.glee > 0 ? 0.3 * Math.sin(this.t * 30) : 0); pyr(0, 0, c, this.rig.node('claw_a').quaternion); pyr(0, 0, -c, this.rig.node('claw_b').quaternion);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  /** The beacon on its mast: a lazy blink, frantic when it has a lever in mind. Bright enough to be picked out of a crowd. */
  late(dt) { const k = this.rig.look, busy = this.st === 'seek' || this.st === 'throw'; this.beat += dt * (busy ? 19 : this.aware ? 7 : 3.5); const on = Math.max(0, Math.sin(this.beat)); this.beacon = damp(this.beacon, this.st === 'baton' ? 9 : (busy ? 13 : 7) * on * on + 0.5, 26, dt); if (k) k.core = this.beacon * (0.6 + 0.4 * this.farGlow); }
}
