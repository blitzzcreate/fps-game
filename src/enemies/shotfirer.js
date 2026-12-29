// Shotfirer: the pit's blaster. It carries no gun, only charges, and it does not come for you but for the prop that holds the roof over you. Kill it while it plants, shoot the charge off the prop, or be somewhere else. With no prop to use it throws a
// stick. Its satchel is the way in, for whoever is not standing next to it.
import { Vector3, Quaternion } from 'three';
import { SpringV, clamp, clamp01, damp, noise1, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 0.725, crouchDrop: 0.34, stride: (v) => clamp(0.48 + 0.3 * v, 0.55, 2.2), duty: [0.6, 0.38], lift: 0.14, bob: 0.026, sway: 0.04, twist: 0.22, walk: 2.2, run: 6, kick: 0.6, hunch: 0.34, crouchHunch: 0.6, toeOut: 0.1, stepTime: 0.2, headMax: 1.4, lean: 1.2, runDrop: 0.07 };
/** How far a prop may be for it to bother, metres; how close to its bay the player has to be; how hard a stick falls (under a low roof it has to be flat). */
const FAR = 26, NEAR = 3, G = [15, 10, 7];

export class Shotfirer extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => this.sys.step(this, l.pos, 0.08 + 0.16 * k)); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'lob'; /** The bay it is after, the prop, and where to stand: {bay, prop, x, y, z, px, pz}. */ this.job = null; this.jobT = 0; this.rest = this.rng.range(0.1, 0.5); this.cool = this.rng.range(0.8, 1.8); this.repath = 0; this.side = this.rng.sign(); this.crouch = 0; this.wantCrouch = 0; this.fall = null; this.gazeYaw = 0; this.gazePitch = 0; this.rec = new SpringV(170, 10); this.swing = new SpringV(70, 5); this.inHand = false; this.final = null; this.tilt = this.rng.range(-0.08, 0.08); this.shot = { at: new Vector3(), T: 1, g: G[0] }; this.beat = 0; this.has = 1;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.8 });
    return [{ node: n('satchel'), type: 'box', c: [-0.12, -0.13, 0], s: [0.22, 0.32, 0.38], zone: 'satchel', mult: 3 }, { node: n('head'), type: 'sphere', c: [0, 0.07, -0.04], r: 0.17, zone: 'head', mult: 2 }, { node: n('chest'), type: 'box', c: [0, 0.11, 0.02], s: [0.38, 0.36, 0.36], zone: 'body', mult: 1 }, { node: n('pelvis'), type: 'box', c: [0, 0.02, 0.01], s: [0.26, 0.26, 0.24], zone: 'body', mult: 1 },
      limb('upperarm_l', [-0.02, -0.11, 0.02], 0.075, 0.32), limb('forearm_l', [0, -0.12, -0.05], 0.07, 0.34), limb('upperarm_r', [0.02, -0.11, 0.02], 0.075, 0.32), limb('forearm_r', [0, -0.12, -0.05], 0.07, 0.34), limb('thigh_l', [-0.01, -0.12, -0.07], 0.08, 0.36), limb('thigh_r', [0.01, -0.12, -0.07], 0.08, 0.36), limb('shin_l', [0, -0.11, 0.13], 0.075, 0.38), limb('shin_r', [0, -0.11, 0.13], 0.075, 0.38), limb('foot_l', [0, -0.11, -0.07], 0.075, 0.32), limb('foot_r', [0, -0.11, -0.07], 0.075, 0.32)];
  }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.25, this.pos.z).applyMatrix4(this.platform.matrix); }
  mid() { return 0.78 - Math.min(1, this.crouch) * 0.26; }
  set(s) { this.st = s; this.stT = 0; }

  // ── props
  get props() { return this.nav.pit ? this.ctx.convoyArt?.props ?? null : null; }
  /** How much it would like this bay down: the player is under it or about to be, or it shuts the road that they are walking towards. 0: not at all. */
  wants(b) {
    const T = this.T.feet, [x0, z0, x1, z1] = b.rect, floor = b.floor ?? this.pos.y; if (!this.sys.player.alive || Math.abs(T.y - floor) > 1.6) return 0; const v = this.astray ? _u.set(0, 0, 0) : this.platform.dirToLocal(this.sys.player.vel, _u).multiplyScalar(this.sys.player.speed), out = (x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), d = Math.min(out(T.x, T.z), out(T.x + v.x * 0.7, T.z + v.z * 0.7) + 0.4); if (d <= NEAR) return 8 - d * 1.6;
    if (b.kind !== 'road') return 0; const dx = (x0 + x1) / 2 - T.x, dz = (z0 + z1) / 2 - T.z, l = Math.hypot(dx, dz), s = Math.hypot(v.x, v.z); return l < 15 && s > 1.2 && dx * v.x + dz * v.z > 0.7 * l * s ? 6 - l * 0.2 : 0;
  }
  choose() {
    const A = this.props; if (!A) return null; let best = null, bs = 0; const N = this.nav, c = this.cls, p = this.pos, n0 = N.nearest(c, p.x, p.y, p.z, 1.5); if (n0 < 0) return null; const comp = N.comp[c][n0];
    for (const b of A.bays) {
      if (b.platform !== this.platform.id || b.state !== 'up') continue; const o = this.sys.jobs.get(b); if (o && o !== this && o.alive && o.job?.bay === b) continue; if (this.sys.blasts.list.some((q) => q.bay === b)) continue; const w = this.wants(b); if (!w) continue;
      for (const q of A.list) { if (q.platform !== b.platform || q.bay !== b.id || q.state !== 'set' || q.locked) continue; this.platform.toLocal(q.pos, _v); const y = b.floor ?? p.y, far = Math.hypot(_v.x - p.x, _v.z - p.z) + Math.abs(y - p.y) * 2; if (far > FAR) continue; const s = w - far * 0.22 + (this.job?.prop === q ? 1.5 : 0) + 3; if (s <= bs) continue; const at = this._stand(b, _v.x, y, _v.z, comp); if (at) { bs = s; best = { bay: b, prop: q, px: _v.x, pz: _v.z, ...at }; } }
    } return best;
  }
  /** A place at arm's length from the prop, outside its bay if there is one. */
  _stand(b, x, y, z, comp) { const N = this.nav; let best = null, bs = 1e9; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, n = N.nearest(this.cls, x + Math.sin(a) * 0.85, y, z + Math.cos(a) * 0.85, 0.4, comp); if (n < 0 || Math.abs(N.y[n] - y) > 0.4) continue; N.nodePos(n, _w); const d = Math.hypot(_w.x - x, _w.z - z); if (d < 0.6 || d > 1.2) continue; const inn = _w.x > b.rect[0] && _w.x < b.rect[2] && _w.z > b.rect[1] && _w.z < b.rect[3], s = Math.hypot(_w.x - this.pos.x, _w.z - this.pos.z) + (inn ? 2 : 0) + Math.abs(d - 0.85); if (s < bs) { bs = s; best = { x: _w.x, y: _w.y, z: _w.z }; } } return best; }
  take(j) { if (this.job?.bay !== j?.bay) this.drop(); this.job = j; if (j) this.sys.jobs.set(j.bay, this); }
  drop() { if (this.job && this.sys.jobs.get(this.job.bay) === this) this.sys.jobs.delete(this.job.bay); this.job = null; }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def; this.cool -= dt; this.repath -= dt; this.rest -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 11, dt); if (!this.aware) return this.idle(dt); if (this.react > 0) { this.react -= dt * 1.6; this.face = this.bearing; return; } if (this.st === 'idle') this.set('roam');
    if ((this.st === 'roam' || this.st === 'seek') && (this.jobT -= dt) <= 0) { this.jobT = 0.2; const was = this.job?.prop, j = this.rest <= 0 ? this.choose() : null; this.take(j); if (j && j.prop !== was) { this.set('seek'); this.repath = 0; this.eyeBoost = 1; } else if (!j && this.st === 'seek') this.set('roam'); }
    switch (this.st) {
      case 'seek': { const s = this.job; if (!s) { this.set('roam'); break; } this.wantCrouch = 0; this.face = null; this.speed = d.run; if (Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < 0.35 && Math.abs(this.pos.y - s.y) < 0.4) { this.halt(); this.set('plant'); this.windT = d.charge.time; this.eyeBoost = 1.6; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'charge', time: this.windT, pos: s.prop.pos.clone().setY(s.prop.pos.y + 0.7), bay: s.bay.id, prop: s.prop.name }); break; } if (this.repath <= 0 || !this.going) { this.repath = 0.5; this.go(s.x, s.y, s.z, d.run); } break; }
      case 'plant': { // both hands at the prop, back to the world
        const s = this.job; this.speed = 0; this.wantCrouch = 0.65; if (!s || s.bay.state !== 'up' || s.prop.state !== 'set' || s.prop.locked) { this.drop(); this.set('roam'); break; } this.face = Math.atan2(-(s.px - this.pos.x), -(s.pz - this.pos.z)); if (this.stT < this.windT) break; this.sys.blasts.plant(this, s); this.drop(); this.planted = (this.planted ?? 0) + 1; this.rest = r.range(...d.charge.rest) / tempo; this.off = s.bay; this.set('run'); this.repath = 0; break; }
      case 'run': this.wantCrouch = 0; this.face = null; this.speed = d.run; if (this.repath <= 0 && !this.going) { this.repath = 0.6; this._away(this.off); } if (this.stT > 1.7 || (this.stT > 0.6 && !this.going)) { this.off = null; this.set('roam'); } break;
      case 'roam': { // nothing to blow up: at arm's length from the player, never still, looking for a throw
        this.wantCrouch = 0; const S = d.stick; this.speed = d.run * (this.dist > 13 || this.dist < 6 ? 0.95 : 0.55); this.face = this.dist < 15 && this.canSee ? this.bearing : null; if (this.dist < 4.2 && this.canSee) { this.off = null; this.set('run'); this.repath = 0; break; }
        if (this.cool <= 0 && this.canHit && this.dist < S.range && this.dist > 3.5 && this.stT > 0.4 && D.ask(this, 'lob')) { if (this.aim()) { this.halt(); this.set('throw'); this.thrown_ = false; this.windT = S.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.2; break; } D.release(this); this.cool = 0.5; }
        if (this.repath <= 0 && (!this.going || this.stT > 1)) { this.repath = r.range(0.5, 1.1); this.stT = Math.min(this.stT, 1); if (r.chance(0.25)) this.side *= -1; const R = r.range(8, 11.5), a = this.bearing + Math.PI + this.side * r.range(0.25, 0.7), n = this.nav.nearest(this.cls, T.feet.x - Math.sin(a) * R, T.feet.y, T.feet.z - Math.cos(a) * R, 3, this._comp()); if (n >= 0) { this.nav.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, this.speed); } else if (this.sys.reach(this, T.feet)) this.go(T.feet.x, T.feet.y, T.feet.z, this.speed); else this.side *= -1; } break; }
      case 'throw': this.speed = 0; this.face = this.bearing; if (!this.thrown_ && this.stT >= this.windT) { this.thrown_ = true; if (this.aim()) this.lob(); } if (this.stT > this.windT + 0.4) { D.release(this); this.cool = r.range(...d.stick.rest) / tempo; this.repath = 0; this.set('roam'); } break;
    }
  }
  _comp() { const N = this.nav, n = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); return n < 0 ? 0 : N.comp[this.cls][n]; }
  /** Somewhere else in a hurry: out of the bay, and not past the player. */
  _away(b) {
    const N = this.nav, T = this.T.feet, p = this.pos, comp = this._comp(); let best = -1, bs = -1e9; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + this.id, R = i & 1 ? 7 : 4.5, n = N.nearest(this.cls, p.x + Math.sin(a) * R, p.y, p.z + Math.cos(a) * R, 1.5, comp); if (n < 0) continue; N.nodePos(n, _v); const out = b ? Math.hypot(Math.max(b.rect[0] - _v.x, 0, _v.x - b.rect[2]), Math.max(b.rect[1] - _v.z, 0, _v.z - b.rect[3])) : 3; const d = Math.hypot(_v.x - T.x, _v.z - T.z), s = Math.min(d, 12) + Math.min(out, 3) * 3 - (d < this.dist - 1.5 ? 6 : 0) + this.rng.range(0, 1.5); if (s > bs) { bs = s; best = n; } }
    if (best >= 0) { N.nodePos(best, _v); this.go(_v.x, _v.y, _v.z, this.def.run); }
  }
  idle(dt) { if ((this.waitT = (this.waitT ?? this.rng.range(0.5, 3)) - dt) > 0 || this.going) return; this.waitT = this.rng.range(1.5, 4); const n = this.nav.nearest(this.cls, this.home.x + this.rng.range(-3, 3), this.home.y, this.home.z + this.rng.range(-3, 3), 1); if (n >= 0 && this.nav.cost[n] < 2) { this.nav.nodePos(n, _v); if (Math.abs(_v.y - this.pos.y) < 0.6) this.go(_v.x, _v.y, _v.z, this.def.walk); } }

  // ── the stick
  /** An arc onto the player (or the place where it thinks they are) that clears the roof. Writes this.shot; false if there is none. */
  aim() {
    const s = this.shot, S = this.def.stick, T = this.T.feet, p = this.sys.player, dt = 0.28, v = this.astray ? _u.set(0, 0, 0) : this.platform.dirToLocal(p.vel, _u).multiplyScalar(Math.min(p.speed, 6)); let x = T.x + v.x * dt, z = T.z + v.z * dt; if (this.astray) { x += this.rng.range(-2, 2); z += this.rng.range(-2, 2); } let y = this.nav.floor(x, z, T.y, 0.6, 4); if (y !== y) { x = T.x; z = T.z; y = this.nav.floor(x, z, T.y, 0.6, 4); } if (y !== y) return false; s.at.set(x, y, z);
    const h = this.hand(_w), d = Math.hypot(x - h.x, z - h.z); if (d > S.range + 1.5) return false; s.T = clamp(0.62 + d * 0.045, 0.75, 1.25); for (const g of G) if (this._arc(h, s.at, s.T, g)) { s.g = g; return true; } return false;
  }
  hand(out) { return out.set(this.pos.x, this.pos.y + 1.55, this.pos.z); }
  _arc(a, b, T, g) { const N = this.nav, vy = (b.y - a.y) / T + (g * T) / 2, K = 8; let x = a.x, y = a.y, z = a.z; for (let i = 1; i <= K; i++) { const t = (T * i) / K, X = a.x + ((b.x - a.x) * i) / K, Y = a.y + vy * t - (g * t * t) / 2 + (i === K ? 0.3 : 0), Z = a.z + ((b.z - a.z) * i) / K; if (!N.sees(x, y, z, X, Y, Z, true)) return false; x = X; y = Y; z = Z; } return true; }
  lob() {
    const s = this.shot, S = this.def.stick, P = this.platform, from = new Vector3().setFromMatrixPosition(this.rig.node('muzzle').matrixWorld); P.toWorld(this.hand(_v), _v); if (!this.sys.sight.clear(_v, from, true)) from.copy(_v); const pos = P.toWorld(s.at, new Vector3()); this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'stick', time: s.T, pos }); const sh = this.sys.hazards.lob(this, { from, P, at: s.at, T: s.T, gravity: s.g, radius: S.radius, damage: S.damage, kind: 'stick' });
    this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'shotfirer', muzzle: from.clone(), dir: sh.p.vel.clone().normalize() }); this.has = 0; return sh;
  }

  // ── getting hurt
  blocked() { this.repath = 0.3; if (this.st === 'seek') { this.drop(); this.rest = 1.2; this.set('roam'); } }
  cancel() { if (this.st !== 'idle') this.set('roam'); this.drop(); this.jobT = 0; this.rest = Math.max(this.rest, 0.5); this.repath = 0; } flushed() { if (this.st === 'plant' || this.st === 'throw') { this.sys.director.release(this); this.drop(); this.set('run'); this.repath = 0; } }
  cleanup() { this.drop(); this.fizz?.stop?.(); this.fizz = null; } onAware() { this.eyeBoost = 1.4; this.halt(); }
  flinch(dir, a, info) { const heavy = info.weapon === 'longbow' || info.weapon === 'anvil' || info.type === 'explosive' || a > 30, k = clamp(a / 16, 0.4, 3); this.body.hit(dir, Math.min(4.5, k * force(info)), info.zone, this.sideOf(info.point)); this.rec.kick(1.5 * k, (Math.random() - 0.5) * 3 * k, 0); this.swing.kick(dir.z * 6 * k, 0, dir.x * 6 * k); const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.shove(dir.x * c + dir.z * s, -dir.x * s + dir.z * c, clamp(a / 12, 0.8, 4)); if (heavy || a > 18 || this.st === 'plant') this.stagger(heavy ? 0.6 : 0.35); }
  deathDelay(i) {
    this.final = i.zone === 'satchel' ? 'satchel' : i.type === 'explosive' || i.weapon === 'longbow' || -this.health > this.maxHealth * 0.6 ? 'drop' : i.zone === 'head' ? 'lamp' : this.rng.chance(0.5) ? 'jig' : 'fold'; if (this.final === 'satchel') { const n = this.rig.node('satchel'); this.fizz = this.sys.fx('spark_shower', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), normal: UP.clone(), life: 0.4, scale: 0.8, platform: this.platform }); } return { satchel: this.def.satchel.fuse, drop: 0, lamp: this.rng.range(0.4, 0.8), jig: this.rng.range(0.4, 0.7), fold: this.rng.range(0.2, 0.4) }[this.final];
  }
  /** The whole bag at once: whoever stands near it, and every prop within reach. */
  collapse() {
    this.fizz?.stop?.(); this.fizz = null; if (this.final === 'satchel') { this.final = 'gone'; const S = this.def.satchel, p = new Vector3().setFromMatrixPosition(this.rig.node('satchel').matrixWorld); this.info = { ...this.info, type: 'explosive', origin: p.clone().setY(p.y - 0.3) }; this.ctx.combat.explode({ pos: p, radius: S.radius, damage: S.damage, team: 'neutral', source: this, kind: 'medium', weapon: 'satchel', platform: this.platform }); if (this.nav.pit) this.sys.blasts.shake(this.platform, p, S.props); } super.collapse();
  }
  wreckage(i) { const o = super.wreckage(i); if (o.breaks !== 'all') { const r = this.rng; o.breaks = ['satchel', ...r.shuffle(['forearm_l', 'upperarm_r', 'shin_l', 'foot_r', 'head', 'thigh_r']).slice(0, r.int(0, 2))]; if (this.final === 'lamp') o.breaks.push('head'); if (i.weapon === 'anvil' || i.weapon === 'longbow') o.breaks.push('chest', 'thigh_l'); o.stiff = 0.25; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 15); this.vy = -8; this.fall = { t: 0, down: false }; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); const f = this.fall; if (!f.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; f.down = true; this.body.land(this._sync(), 1); this.crouch = 0.9; this.sys.impact(this, 0.6); } return false; } f.t += dt; this.crouch = damp(this.crouch, f.t > 0.12 ? 0 : 0.9, 12, dt); return f.t > 0.4; }
  landed() { this.body.land(this._sync(), 0.6); this.sys.impact(this, 0.25); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, st = live ? this.st : '', t = this.stT, haul = this.mode === 'intro' && this.intr === 'climb'; B.clearPose(); b.air = haul || (this.mode === 'intro' && !this.fall?.down) || this.airborne; b.tuck = b.air ? (haul ? 0.35 + 0.3 * Math.sin(this.t * 9) : 0.5) : 0; b.crouch = this.crouch + (this.hop && this.hop.pre > 0 ? 0.6 : 0);
    const s = this.job, know = this.aware && (this.canSee || this.lostT < 6), work = s && (st === 'plant' || st === 'seek'), at = work ? _v.set(s.px, s.y + 0.8, s.pz) : this.canSee ? T.chest : this.last, tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know || work ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.9, this.id) * 1.2, pt = know || work ? Math.atan2(at.y - this.pos.y - 1.25, Math.hypot(tx, tz) || 1) : noise1(this.t * 0.7, this.id + 5) * 0.3; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-15 * dt)); this.gazePitch = damp(this.gazePitch, pt, 14, dt);
    b.look.yaw = clamp(this.gazeYaw, -1.7, 1.7); b.look.pitch = clamp(this.gazePitch, -0.8, 0.7); b.look.w = live ? 1 : 0.1; b.aimYaw = clamp(this.gazeYaw, -0.6, 0.6); b.aimPitch = 0; b.aimW = know && !work ? 0.35 : 0.05; const rc = this.rec.update(dt); p.hRoll = this.tilt + noise1(this.t * 1.1, this.id + 9) * 0.14; p.cPitch += rc.x * 0.04; p.cYaw += rc.y * 0.04;
    const plant = st === 'plant' ? clamp01(t / (this.windT || 0.8)) : -1, cast = st === 'throw' ? t / (this.windT || 0.5) : -1; if (plant >= 0) { p.sPitch -= 0.3; p.z -= 0.06; p.x = Math.sin(this.t * 41) * 0.006; p.cRoll += 0.12 * Math.sin(this.t * 11); } if (cast >= 0) { p.cYaw += keys(cast, [[0, 0], [0.8, -0.8], [1.1, 0.55], [1.8, 0]]); p.cPitch += keys(cast, [[0, 0], [0.8, 0.34], [1.1, -0.45], [1.8, 0]]); p.z += keys(cast, [[0, 0], [0.8, 0.09], [1.1, -0.16], [1.8, 0]]); }
    if (this.stun > 0 && live) { const u = Math.min(1, this.stun * 4); p.cPitch += 0.25 * u; p.hPitch += 0.3 * u; p.cRoll += noise1(this.t * 9, 3) * 0.35 * u; p.y -= 0.05 * u; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 2); const u = this.sag, k = this.final; if (k === 'fold') { b.crouch = u; p.cPitch -= 0.5 * u; p.hPitch -= 0.8 * u; } else { const m = k === 'satchel' ? 1.5 : 1; p.cYaw += noise1(this.t * 21, 1) * 1.1 * m; p.cPitch += noise1(this.t * 19, 2) * 0.6 * m; p.hYaw += noise1(this.t * 26, 4) * 1.4; b.crouch = 0.5 * u; if (k === 'satchel') p.hYaw -= 0.8; } }
    B.torso(dt, b); this.arms(b.air, plant, cast); B.finish(b);
    const sw = this.swing.update(dt); this.swing.kick(-B.af * dt * 1.4, 0, B.ar * dt * 1.4); pyr(clamp(sw.x * 0.09 + Math.sin(B.phase * Math.PI * 4) * 0.09 * B.run, -0.6, 0.6), 0, clamp(-0.08 - Math.abs(sw.z) * 0.07, -0.6, 0.1), this.rig.node('satchel').quaternion); this.has = Math.min(1, this.has + dt * 2.2); this.rig.node('stick').scale.setScalar(Math.max(0.001, this.has > 0.55 ? (this.has - 0.55) / 0.45 : 0)); // a new one out of the bag
  }
  arms(air, plant, cast) {
    const B = this.body, run = B.run, w = Math.cos(B.phase * Math.PI * 2) * clamp01(B.speed / 2.5), grab = this.mode === 'intro' && this.intr === 'climb' ? this.site.grab ?? 0 : 0;
    for (const [m, s] of [[B.arms.r, 1], [B.arms.l, -1]]) {
      const sg = s * w; _h.set((s < 0 ? -0.13 : 0.05), -0.39 + Math.abs(sg) * 0.1 + 0.08 * run, -0.07 + sg * (0.2 + 0.08 * run) - 0.05 * run).applyQuaternion(B.CQ).add(m.S); pyr((s > 0 ? 0.35 : -0.1) + sg * -0.9 + 0.5 * run, s > 0 ? 0.25 : 0, 0, _qa).premultiply(B.CQ);
      if (this.has < 0.55 && s > 0 && plant < 0 && cast < 0) { _p.set(-0.3, 0.72, 0.02); _h.lerp(_p, Math.sin((this.has / 0.55) * Math.PI)); } // reaches across into the bag
      if (plant >= 0) { const k = clamp01(plant * 6), j = Math.sin(this.t * 23 + s) * 0.03; _p.set(0.1 * s + j, 0.66 + 0.1 * (s > 0 ? 1 : 0) + 0.04 * Math.sin(plant * 9), -0.52 + 0.05 * Math.cos(this.t * 17 + s)); _h.lerp(_p, k); _qa.slerp(pyr(0.2, 0.3 * s, 0, _q), k); }
      if (s > 0 && cast >= 0) { _p.set(keys(cast, [[0, 0.05], [0.8, 0.26], [1.08, -0.04], [1.8, 0.05]]), keys(cast, [[0, -0.36], [0.8, 0.24], [1.08, 0.12], [1.35, -0.3], [1.8, -0.38]]), keys(cast, [[0, -0.05], [0.8, 0.26], [1.08, -0.42], [1.35, -0.34], [1.8, -0.08]])).add(m.S); _h.copy(_p); pyr(keys(cast, [[0, 0.3], [0.8, 1.7], [1.08, -0.1], [1.8, 0.3]]), 0, 0, _qa); }
      if (s < 0 && cast >= 0) { _p.set(-0.12, -0.04, -0.4).applyQuaternion(B.CQ).add(m.S); _h.lerp(_p, keys(cast, [[0, 0], [0.6, 1], [1, 0.4], [1.6, 0]])); }
      if (air) _h.y += 0.14; if (grab > 0) { this._hold(s, _p); _h.lerp(_p, grab); _qa.slerp(pyr(1.1, 0, 0, _q), grab); } _pole.set(0.7 * s, -0.6, 0.55).applyQuaternion(B.CQ); B.arm(s > 0 ? 'r' : 'l', _h, _qa, _pole);
    }
    const c = plant >= 0 ? 0.12 + 0.12 * Math.sin(this.t * 31) : 0.25 + 0.2 * noise1(this.t * 2.2, this.id); pyr(0, 0, c, this.rig.node('claw_a').quaternion); pyr(0, 0, -c, this.rig.node('claw_b').quaternion);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  /** The tell-tale on the satchel: slow, faster when it has a prop in mind, and wild once the bag has been hit. */
  late(dt) { const k = this.rig.look, busy = this.st === 'seek' || this.st === 'plant'; this.beat += dt * (this.final === 'satchel' ? 60 : busy ? 17 : this.aware ? 6 : 3); if (k) k.core = (0.4 + (busy ? 11 : 6) * Math.max(0, Math.sin(this.beat)) ** 2) * (0.6 + 0.4 * this.farGlow); }
}
