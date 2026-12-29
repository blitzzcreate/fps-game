// Legger: the canal's hand. Four long legs on pontoons: it walks on water as on a floor, quickly, stands off in the middle of a pound where nobody can follow and shoots boat hooks from there, one at a time. Take the water from under it and it is
// on the bed, on feet made for something else: slow, unsteady, and with no way out until the water comes back.
import { Vector3, Quaternion } from 'three';
import { Spring, clamp, clamp01, damp, dampAngle, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Crawler } from './crawler.js'; import { Robot } from './robot.js'; import { pyr } from './ik.js'; import { force } from './parts.js';

const _v = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion();
const IDS = ['fl', 'fr', 'bl', 'br'], GAIT = { ids: IDS, phase: [0, 0.5, 0.5, 0], body: 'body', hip: 1.15, stride: (v) => clamp(0.6 + 0.24 * v, 0.6, 2.1), duty: 0.55, lift: 0.2, kick: 0.45, stepTime: 0.24, slack: 0.2, together: 1, bob: 0.022, lean: 1.1, lowDrop: 0.5, wag: 0.05, rock: 0.05, springK: 120, springC: 8 };
/** How far the pontoons press into the water. Seconds until the next dart lies in the trough. */
const DIP = 0.05, LOAD = 0.55, RISE = 0.85;

export class Legger extends Robot {
  build() {
    this.body = new Crawler(this.rig, GAIT, (l, k) => { this.onSheet((N) => this.sys.step(this, l.pos, this.afloat ? 0.2 + 0.2 * k : 0.3 + 0.3 * k), this.nav); }); const N = this.nav; /** The feet ask for the floor here: the surface, as long as it carries it. */ this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, air: false, tuck: 0, flail: 0, quat: null, low: 0, nav: { floor: (x, z, y, up, down) => { if (this.afloat) { const s = N.sheetAt(x, z); if (s === s) return s - DIP; } return N.floor(x, z, y, up, down); } } };
    /** Does it stand on water? */ this.afloat = false; this.tokenKind = 'rifle'; this.cd = this.rng.range(0.4, 1.4); this.moveCd = 0; this.shotsHere = 0; this.low = 0; this.loaded = 1; this.gYaw = 0; this.gPitch = 0; this.hYaw = 0; this.hPitch = 0; this.recoil = new Spring(120, 9); this.blindT = 0; this.launchT = 0; this.wave = 0; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
  }
  hitboxes() {
    const n = (x) => this.rig.node(x); return [{ node: n('head'), type: 'sphere', c: [0, 0.13, -0.06], r: 0.17, zone: 'head', mult: 2 }, { node: n('body'), type: 'box', c: [0, 0.03, -0.02], s: [0.44, 0.34, 1.0], zone: 'body', mult: 1 }, { node: n('gun'), type: 'box', c: [0, 0.08, -0.12], s: [0.16, 0.24, 0.9], zone: 'body', mult: 1 },
      ...IDS.map((i) => ({ node: n(`femur_${i}`), type: 'capsule', c: [n(`tibia_${i}`).position.x / 2, 0.24, n(`tibia_${i}`).position.z / 2], r: 0.12, h: 0.6, zone: 'limb', mult: 0.6 })), ...IDS.map((i) => ({ node: n(`tip_${i}`), type: 'box', c: [0, 0.1, 0], s: [0.24, 0.24, 0.72], zone: 'limb', mult: 0.6 }))];
  }
  mid() { return 1.15 - this.low * 0.5; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.5 - this.low * 0.5, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.face; }
  /** Everything the grid says about water holds only while a legger asks. */
  onSheet(fn, N = this.nav) { if (!N.cut) return fn(N); const was = N.skating; N.skating = this.afloat; try { return fn(N); } finally { N.skating = was; } }
  update(dt) { this.onSheet(() => super.update(dt)); }
  plan() { this.onSheet(() => super.plan()); }
  /** Its pound is on its way up or down: it stands still and rides that out. */
  get riding() { const q = this.afloat ? this.nav.pondAt?.(this.pos.x, this.pos.z) : null; return !!q && !q.high; }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def.dart; this.cd -= dt; this.moveCd -= dt; this.launchT -= dt; this.loaded = Math.min(1, this.loaded + dt / LOAD); this.low = damp(this.low, this.riding ? 0.35 : this.st === 'aim' ? 0.22 : 0, 7, dt); if (!this.aware) { this.face = null; if (!this.going && this.moveCd <= 0) { this.moveCd = r.range(2, 5); this._stroll(); } return; }
    if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; } this.blindT = this.canHit ? 0 : this.blindT + dt; this.face = this.dist < 26 || !this.going || this.vel.lengthSq() < 0.3 ? this.bearing : Math.atan2(-this.vel.x, -this.vel.z);
    switch (this.st) {
      case 'aim': this.speed = 0; if (!this.canHit && this.stT > 0.2 && this.lostT > 0.25) { D.release(this); this.cd = 0.4; this.set('stand'); } else if (this.stT >= this.aimT) this.shoot(); break;
      case 'shot': if (this.stT > 0.35) { D.release(this); this.set('stand'); if (this.shotsHere >= r.int(1, 2)) this.moveCd = 0; } break;
      default: {
        this.st = 'stand'; if (this.riding) { if (this.going) this.halt(); } else if (this._beached()) break; else {
          this.speed = this.going ? this._pace() : 0; const near = this.dist < d.near * 0.6; if ((near && this.moveCd < 1) || (!this.going && this.moveCd <= 0 && (this.shotsHere > 0 || this.blindT > 0.6 || this.dist > d.far + 4))) { this.moveCd = r.range(1.4, 2.6) / tempo; this.shotsHere = 0; this.relocate(); } }
        if (this.canHit && this.cd <= 0 && this.loaded >= 1 && this.dist < 45 && Math.abs(wrapPi(this.bearing - this.yaw)) < 0.7 && D.ask(this, 'rifle')) { this.halt(); this.set('aim'); this.aimT = d.aim / Math.sqrt(Math.min(1.25, tempo)); this.leadK = r.range(0.35, 1); this.eyeBoost = 1.1; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'aim', time: this.aimT }); } }
    }
  }
  _pace() { return this.afloat ? this.def.run : this.def.dry.speed; }
  /** Out on the open water: 7 to 20 metres from the player, with a view of them, away from the walls and from each other. */
  relocate() {
    const T = this.T, N = this.nav, c = this.cls, n0 = N.nearest(c, this.pos.x, this.pos.y, this.pos.z, 1.5), d = this.def.dart; if (n0 < 0) return; const comp = N.comp[c][n0]; let best = -1, bs = -1e9;
    for (let i = 0; i < 26; i++) {
      const a = this.rng.range(0, 6.28), R = this.rng.range(2.5, 13), x = i < 18 ? this.pos.x + Math.sin(a) * R : 0, z = this.pos.z + Math.cos(a) * R, n = i < 18 ? N.nearest(c, x, this.pos.y, z, 1.5, comp) : N.random(c, this.rng, comp); if (n < 0 || N.cost[n] > 2) continue; N.nodePos(n, _v); const t = Math.hypot(_v.x - T.feet.x, _v.z - T.feet.z), w = Math.hypot(_v.x - this.pos.x, _v.z - this.pos.z); if (w < 1.6) continue;
      let s = this.rng.range(0, 2) - Math.max(0, d.near - t) * 1.5 - Math.max(0, t - d.far) * 0.5 - w * 0.08 - (N.tight[c][n] ? 1.5 : 0); if (N.sees(_v.x, _v.y + 1.5, _v.z, T.chest.x, T.chest.y, T.chest.z, true)) s += 6; for (const o of this.sys.alive) if (o !== this && o.platform === this.platform && Math.hypot((o.going ? o.dest.x : o.pos.x) - _v.x, (o.going ? o.dest.z : o.pos.z) - _v.z) < 2.6) s -= 4; if (N.cut && this.sys.cut.inLane(this.platform, _v.x, _v.y, _v.z, 0.5)) s -= 8; if (s > bs) { bs = s; best = n; }
    } if (best >= 0) { N.nodePos(best, _v); this.go(_v.x, _v.y, _v.z, this._pace()); }
  }
  _stroll() { const N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5), n = N.nearest(this.cls, this.home.x + this.rng.range(-3, 3), this.pos.y, this.home.z + this.rng.range(-3, 3), 1.5, n0 >= 0 ? N.comp[this.cls][n0] : 0); if (n >= 0) { N.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, this._pace() * 0.35); } }
  /** On a quay with open water beside it: in with it. True while it is on its way there. */
  _beached() {
    const N = this.nav; if (this.afloat || !N.cut || N.pondAt(this.pos.x, this.pos.z)) return false; if (this.shore) { const s = this.shore; if (Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < 0.35) { this.shore = null; if (s.q.high) this.startHop(s.tx, s.q.level, s.tz); return true; } if (this.going || this.needPath) { this.speed = this.def.dry.speed; return true; } this.shore = null; return false; } if (this.launchT > 0) return false; this.launchT = 1.5;
    const p = this.pos, n0 = N.nearest(this.cls, p.x, p.y, p.z, 1.5), comp = n0 >= 0 ? N.comp[this.cls][n0] : -1; let best = null, bs = 12; for (const q of N.ponds) if (q.high && Math.abs(q.level - p.y) < 1.4) for (let i = 0; i < 24; i++) { const [x0, z0, x1, z1] = q.def.box, tx = clamp(p.x + this.rng.range(-7, 7), x0 + 1, x1 - 1), tz = clamp(p.z + this.rng.range(-7, 7), z0 + 1, z1 - 1); N.skating = true; const m = N.node(tx, q.def.high, tz, 0.2), ok = m >= 0 && N.pass[this.cls][m]; N.skating = false; if (!ok) continue; const n = N.nearest(this.cls, tx, p.y, tz, 2.2, comp); if (n < 0) continue; N.nodePos(n, _v); const s = _v.distanceTo(p) + Math.hypot(_v.x - tx, _v.z - tz); if (s < bs) { bs = s; best = { x: _v.x, y: _v.y, z: _v.z, tx, tz, q }; } }
    if (!best) return false; this.shore = best; this.go(best.x, best.y, best.z, this.def.dry.speed); return true;
  }
  shoot() {
    const d = this.def.dart; this.sys.fireAt(this, { muzzle: this.rig.node('muzzle'), kind: 'dart', speed: d.speed, damage: d.damage, spread: d.spread / (this.afloat || !this.nav.cut ? 1 : this.def.dry.steady), lead: this.leadK, weapon: 'legger', radius: 0.08, gravity: 2 }); this.loaded = 0; this.shotsHere++; this.cd = this.rng.range(...d.rest) / this.ctx.difficulty.tempo; this.recoil.kick(7); this.body.hs.kick(-0.6); this.body.lp.kick(2.2); if (this.afloat) this.shove(Math.sin(this.yaw), Math.cos(this.yaw), 1.1); this.set('shot');
  }
  cancel() { if (this.st !== 'idle') this.set('stand'); this.cd = Math.max(this.cd, 0.4); } blocked() { this.moveCd = Math.min(this.moveCd, 0.5); this.shore = null; } flushed() { if (this.st === 'aim') { this.sys.director.release(this); this.set('stand'); } }
  onAware() { this.eyeBoost = 1.3; this.moveCd = 0; }

  // ── on the water, or not
  _wet(on) { if (on === this.afloat) return; this.afloat = on; this.nav.skating = on; this.halt(); this.shore = null; this.ctx.events.emit('enemy:afloat', { enemy: this, on, pos: this.platform.toWorld(this.pos, new Vector3()) }); if (!on) { this.body.hs.kick(-2.2); this.eyeBoost = 1.6; } this.moveCd = Math.min(this.moveCd, 0.6); }
  locomote(dt) {
    const N = this.nav; if (N.cut && !this.hop && dt > 0) { const s = N.sheetAt(this.pos.x, this.pos.z), y = this.pos.y, on = s === s && y < s + 0.35 && y > s - 1.2; if (on) this.pos.y = s; else { const f = N.floor(this.pos.x, this.pos.z, this.pos.y, 0.3, 1.2); if (f === f) this.pos.y = Math.max(f, this.pos.y - 4 * dt); } /* down on the bed, even if it does not take a step */ if (this.pos.y !== y) this.body.carry(0, this.pos.y - y, 0); this._wet(on); if (on && this.riding) this.vel.multiplyScalar(Math.exp(-5 * dt)); } super.locomote(dt);
  }
  landed() { const s = this.nav.cut ? this.nav.sheetAt(this.pos.x, this.pos.z) : NaN; if (s === s && Math.abs(s - this.pos.y) < 0.6) { this.pos.y = s; this._wet(true); } this.body.land(this._sync(), 0.8); this.sys.impact(this, 0.4); }
  flinch(dir, a, info) { this.body.hit(dir, clamp(a / 20, 0.4, 2) * force(info)); this.recoil.kick(a * 0.03); const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.shove(dir.x * c + dir.z * s, -dir.x * s + dir.z * c, clamp(a / 12, 0.6, 3) * (this.afloat ? 1.4 : 0.7)); if (a > 38 || info.type === 'explosive' || info.weapon === 'longbow') this.stagger(clamp(0.3 + a / 160, 0.35, 0.8)); }
  deathDelay(i) { if (i.type === 'explosive' || -this.health > this.maxHealth * 0.6) return 0; this.final = 'splay'; return this.rng.range(0.35, 0.6); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['tibia_fl', 'tibia_fr', 'tibia_bl', 'tibia_br', 'femur_fl', 'femur_br', 'head']).slice(0, r.int(1, 3)); o.topple = null; o.stiff = 0.25; } return o; }

  // ── arriving
  /** Over the water: it has been lying folded under the surface, comes up and shakes itself. On a pound that is down it gets up from the bed. */
  startIntro(kind) {
    this.intr = kind; const N = this.nav, s = N.cut ? N.sheetAt(this.pos.x, this.pos.z) : NaN; if (kind === 'surface' || (kind === 'stand' && s === s && Math.abs(this.pos.y - s) < 1)) { if (s === s) this.pos.y = s; else { const f = N.floor(this.pos.x, this.pos.z, this.pos.y, 0.5, 9); if (f === f) this.pos.y = f; } this.home.copy(this.pos); this.stuckAt.copy(this.pos); this._wet(s === s); if (kind === 'stand') return false; this.floorY = this.pos.y; this.upT = 0; return true; }
    if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 14); this.vy = -8; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false;
  }
  intro(dt) {
    if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (this.intr === 'drop') { this.vy -= 22 * dt; this.pos.y += this.vy * dt; if (this.pos.y > this.floorY) return false; this.pos.y = this.floorY; this.vy = 0; this.body.land(this._sync(), 1); this.sys.impact(this, 0.6); return true; }
    const N = this.nav, s = N.cut ? N.sheetAt(this.pos.x, this.pos.z) : NaN; if (s === s) { this.floorY = s; this._wet(true); } if (!this.upT && this.afloat) this.sys.fx('splash_big', { pos: this.platform.toWorld(_v.set(this.pos.x, this.floorY, this.pos.z), new Vector3()), normal: new Vector3(0, 1, 0), scale: 0.8, platform: this.platform }); this.upT += dt / RISE; const u = clamp01(this.upT); this.pos.y = this.floorY - (this.afloat ? 1.9 * (1 - smoothstep(0, 0.75, u)) : 0); this.low = 1.5 * (1 - smoothstep(0.35, 1, u)); if (u < 1) return false; this.pos.y = this.floorY; this.body.land(this._sync(), 0.4); return true;
  }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y - (this.afloat ? DIP : 0); b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.b.x, this.b.y, this.b.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, n = (x) => this.rig.node(x), live = this.alive, t = this.t, rc = this.recoil.update(dt), water = this.afloat ? 1 : 0; B.clearPose(); b.low = this.low; b.air = this.airborne || (this.mode === 'intro' && (this.intr === 'climb' || this.intr === 'drop')); b.tuck = b.air ? 0.5 : 0; b.flail = this.toss ? 1 : 0; this.wave = damp(this.wave, water, 3, dt);
    // On water nothing about it is ever quite still; on mud every leg gives a little.
    const w = this.wave; p.y += Math.sin(t * 1.7 + this.id) * 0.018 * w; p.pitch += Math.sin(t * 1.3 + this.id * 2) * 0.022 * w + rc * 0.012; p.roll += Math.sin(t * 1.1 + this.id * 3) * 0.028 * w + (1 - w) * noise1(t * 2.6, this.id) * 0.05 * (0.4 + B.speed); p.z += rc * 0.02; if (this.stun > 0 && live) { p.pitch -= 0.14; p.roll += noise1(t * 5, 2) * 0.16; } if (this.mode === 'dying') { this.low = damp(this.low, 1.7, 5, dt); p.roll += noise1(t * 9, 3) * 0.2; } B.update(dt, b); B.finish(b);
    // The pontoons lie flat whatever the shins do, and point the way it is facing.
    for (const l of B.legs) { if (l.gone) continue; _q.copy(B.Q).multiply(l.coxa.quaternion).multiply(l.femur.quaternion).multiply(l.tibia.quaternion).conjugate(); const k = b.air ? 0.35 : 0.22 * Math.sin(Math.PI * (l.planted ? 0 : clamp01(l.t))); pyr(k, 0, 0, _q2); n(`tip_${l.id}`).quaternion.copy(_q.multiply(_q2)); }
    const know = this.aware && live && this.lostT < 6, at = this.canSee ? this.T.chest : this.last, tx = at.x - this.pos.x, tz = at.z - this.pos.z, y = at.y + (this.canSee ? 0 : 1.1) - this.pos.y - 1.5, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(t * 0.4, this.id) * 0.8, pt = know ? Math.atan2(y, Math.max(1, Math.hypot(tx, tz))) : -0.08; _q.copy(B.Q).conjugate();
    this.gYaw = dampAngle(this.gYaw, clamp(yw, -0.9, 0.9), this.st === 'aim' ? 14 : 7, dt); this.gPitch = damp(this.gPitch, clamp(know ? pt : 0.12, -0.5, 0.6), 10, dt); pyr(this.gPitch + rc * 0.03, this.gYaw, 0, n('gun').quaternion).premultiply(_q); n('gun').position.z = this.rig.rest('gun').z - this.rig.rest('body').z + rc * 0.02;
    this.hYaw = dampAngle(this.hYaw, clamp(yw + noise1(t * 0.9, this.id + 4) * 0.1, -1.3, 1.3), 11, dt); this.hPitch = damp(this.hPitch, clamp(pt, -0.6, 0.6), 11, dt); pyr(this.hPitch, this.hYaw, noise1(t * 0.7, this.id + 7) * 0.12, n('head').quaternion).premultiply(_q);
    const dart = n('dart'), u = this.loaded; dart.scale.setScalar(u < 0.35 ? 0 : 1); dart.position.z = this.rig.rest('dart').z - this.rig.rest('gun').z + 0.28 * (1 - smoothstep(0.35, 0.95, u)) + (this.st === 'aim' && live ? 0.05 * clamp01(this.stT * 5) + Math.sin(t * 60) * 0.0025 : 0);
  }
}
