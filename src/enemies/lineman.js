// Lineman: a cable inspection unit. It hangs by one arm from a trolley on a ropeway line, runs along it to wherever it sees the player, stops and fires three rounds. Shoot the
// trolley and it comes down; a cut line, the end of the line or an arm shot off brings it down too, and then it fights on foot, as a drudge does, with the trolley on its back.
import { Vector3, Quaternion } from 'three';
import { Spring, clamp, damp, wrapPi } from '../core/math.js';
import { Drudge } from './drudge.js'; import { look, pyr } from './ik.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _t = new Vector3(), _n = new Vector3(), _c = new Vector3(), _g = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), _qt = new Quaternion(), _flip = pyr(Math.PI, 0, 0, new Quaternion()), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 0.905, crouchDrop: 0.42, stride: (v) => clamp(0.6 + 0.35 * v, 0.68, 2.3), duty: [0.62, 0.42], lift: 0.15, bob: 0.02, sway: 0.04, twist: 0.18, walk: 1.7, run: 4.6, kick: 0.6, hunch: 0.14, crouchHunch: 0.75, toeOut: 0.12, stepTime: 0.28, headMax: 1.4 };
/** Below the cable: the wrist of the hand that holds the trolley (the handle is 0.13 higher). Swung aside for a bucket: how far, radians, and from how near, metres. */
const GRIP = 0.55, ASIDE = 1.3, NEAR = 2.3, G = 20;

export class Lineman extends Drudge {
  get gait() { return GAIT; }
  constructor(sys, type, o) { super(sys, type, o); if (o.rope) this._hang(o.rope, o.from ?? 0); }
  build() { super.build(); /** True while it is on the cable, false from the moment it leaves it. */ this.hanging = false; this.rope = null; this.drop = null; /** on (the cable), stowed (on its back), gone */ this.trolley = 'stowed'; this.trolleyHp = this.def.health * this.ctx.difficulty.health; this.s = 0; this.v = 0; this.sway = new Spring(16, 2.2); this.roll = new Spring(14, 2.4); this.tilt = 0; this.side = 1; this.legs = 0.15; this.cable = new Vector3(); this.spotT = 0; this.moved = true; this.look_ = { yaw: 0, pitch: 0, ok: false }; this.blindT = 0; this.by = null; }
  _hang(rope, s) { this.hanging = true; this.trolley = 'on'; this.rope = rope; this.s = this.goalS = s; this.st = 'ride'; this.target.radius = 2.7; /* the trolley too */ this._place(0); this.yaw = this.bearing0(); }
  bearing0() { const T = this.T.feet; return Math.atan2(-(T.x - this.pos.x), -(T.z - this.pos.z)); }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h, side) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.7, side });
    return [{ node: n('trolley'), type: 'box', c: [0, -0.08, 0], s: [0.3, 0.46, 0.62], zone: 'trolley', mult: 3, surface: 'metal' }, { node: n('head'), type: 'sphere', c: [0, 0.05, -0.05], r: 0.16, zone: 'head', mult: 2.2 }, { node: n('chest'), type: 'box', c: [0, 0.16, 0.02], s: [0.42, 0.42, 0.38], zone: 'body', mult: 1 }, { node: n('pelvis'), type: 'box', c: [0, 0, 0], s: [0.28, 0.26, 0.24], zone: 'body', mult: 1 },
      limb('upperarm_l', [-0.03, -0.17, 0.03], 0.085, 0.42, 'l'), limb('forearm_l', [0, -0.17, -0.05], 0.085, 0.42, 'l'), limb('upperarm_r', [0.03, -0.16, 0.03], 0.085, 0.4, 'r'), limb('forearm_r', [0, -0.15, -0.05], 0.085, 0.4, 'r'), limb('thigh_l', [-0.01, -0.15, -0.08], 0.09, 0.42), limb('thigh_r', [0.01, -0.15, -0.08], 0.09, 0.42), limb('shin_l', [0, -0.14, 0.15], 0.085, 0.44), limb('shin_r', [0, -0.14, 0.15], 0.085, 0.44), limb('foot_l', [0, -0.13, -0.08], 0.085, 0.36), limb('foot_r', [0, -0.13, -0.08], 0.085, 0.36)];
  }
  /** A point of the body k metres above the feet (or that far up towards the cable while it hangs). */
  _up(k, out) { if (this.hanging) out.lerpVectors(this.pos, this.cable, k / this.def.line.drop); else out.set(this.pos.x, this.pos.y + k, this.pos.z); return out.applyMatrix4(this.platform.matrix); }
  eyeAt(out) { return this._up(this.hanging ? 1.5 : this.def.eye - this.crouch * 0.4, out); }
  fireFrom(out) { return this._up(1.3 - (this.hanging ? 0 : this.crouch * 0.46), out); }
  centre(out) { return this._up(this.mid(), out); }
  mid() { return this.hanging ? 1.25 : 0.9 - Math.min(1, this.crouch) * 0.4; }
  get airborne() { return this.hanging || !!this.drop || super.airborne; }

  // ── on the line
  think(dt) {
    if (this.drop) return; if (!this.hanging) return super.think(dt); const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, L = this.def.line, R = this.rope; this.cd -= dt; this.spotT -= dt; this.crouch = 0; this.face = this.bearing; this.wantAim = this.aware && (this.canSee || this.lostT < 3); if (!this.aware) { this.goalS = Math.max(this.goalS, R.s0 + 1.5); if (this.s >= R.s0) this.wake(true); return; }
    if (this.react > 0) { this.react -= dt; if (this.s >= R.s0) return; }
    this.blindT = this.canSee || !this.sys.player.alive || this.s < R.s0 ? 0 : this.blindT + dt;
    switch (this.st) {
      case 'leave': // nothing to be seen from anywhere on this line: to the end of it, and down
        if (this.canHit && this.stT > 0.5) { this.set('ride'); this.spotT = 0; break; } if (Math.abs(this.s - this.goalS) < 0.3) this.leave('end'); break;
      case 'aim': if (this.stT > this.aimT) { this.set('burst'); this.fire(3, 0.11, 1); } else if (!this.canHit && this.stT > 0.25 && this.lostT > 0.3) { D.release(this); this.set('ride'); } break;
      case 'burst': if (this.shots <= 0 && this.shotT <= 0) { D.release(this); this.cd = r.range(...L.rest) / tempo; this.spotT = Math.min(this.spotT, r.range(0.1, 0.5)); this.set('ride'); } break;
      default: { // ride to where the player can be seen from, wait there for its turn
        this.st = 'ride'; if (this.lost.r) return this.leave('arm'); if (this.spotT <= 0) { this.spotT = r.range(1.3, 2.4); this.goalS = this._spot(); this.moved = true; } if (this.blindT > 7 && R.state !== 'held') { this.goalS = Math.abs(R.s1 - this.s) < Math.abs(R.s0 - this.s) || R.at(R.s1, _v).distanceTo(T.feet) < R.at(R.s0, _w).distanceTo(T.feet) ? R.s1 : R.s0; this.set('leave'); break; }
        if (this.canHit && this.cd <= 0.6 && this.s > R.s0) { if (this.cd > 0 || !this.look_.ok) { D.queue(this); break; } if (!D.ask(this, 'rifle')) break; this.moved = false; this.goalS = this.s; this.set('aim'); this.aimT = L.aim / Math.sqrt(tempo); this.eyeBoost = 0.9; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'aim', time: this.aimT }); } }
    }
  }
  /** The best of a dozen places along the line: sees the player, 6 to 14 metres off, not far to go, not on top of a colleague. */
  _spot() {
    const T = this.T, R = this.rope, N = this.nav, r = this.rng; let best = this.s, bs = -1e9; for (let i = 0; i < 14; i++) {
      const s = i ? r.range(R.s0 + 0.8, R.s1 - 0.8) : clamp(this.s, R.s0 + 0.8, R.s1 - 0.8); R.at(s, _v); const d = Math.hypot(_v.x - T.feet.x, _v.z - T.feet.z); let q = -Math.abs(s - this.s) * 0.14 - Math.max(0, 6 - d) * 0.9 - Math.max(0, d - 14) * 0.35 + r.range(0, 1.6) - (!this.moved && Math.abs(s - this.s) < 3 ? 1.8 : 0); if (N.sees(_v.x, _v.y - 1.1, _v.z, T.chest.x, T.chest.y, T.chest.z, true)) q += 7;
      for (const o of this.sys.alive) if (o !== this && o.hanging && o.rope.id === R.id && o.platform === this.platform && (Math.abs(o.s - s) < 4 || (o.s - this.s) * (o.s - s) < 0)) q -= 5; if (q > bs) { bs = q; best = s; } } return best;
  }
  /** Which way the gun has to point, seen by a body that hangs askew. ok: within reach of the arm. */
  bodyward(at) { const o = this.look_, k = 1.35 / this.def.line.drop; _v.lerpVectors(this.pos, this.cable, k); _v.subVectors(at, _v); if (at === this.last) _v.y += 1.2; this.rope.dir(this.s, _t); _n.set(_t.z, 0, -_t.x).normalize(); _v.applyQuaternion(this._lean(this.sway.x, this.roll.x, _q).conjugate()); o.yaw = wrapPi(Math.atan2(-_v.x, -_v.z) - this.yaw); o.pitch = Math.atan2(_v.y, Math.hypot(_v.x, _v.z) || 1); o.ok = Math.abs(o.yaw) < 1.3 && o.pitch > -0.85 && o.pitch < 0.75; return o; }
  /** Which side it swings out to when a bucket comes by: the one with room. */
  _room(t) { _n.set(t.z, 0, -t.x).normalize(); const y = this.cable.y - 0.5, c = this.cable, free = (k) => this.nav.sees(c.x, y, c.z, c.x + _n.x * 2.3 * k, y, c.z + _n.z * 2.3 * k); return free(this.side) ? this.side : free(-this.side) ? -this.side : this.side; }
  locomote(dt) {
    if (this.drop) return this._falling(dt); if (!this.hanging) return super.locomote(dt); if (dt <= 0) return; const L = this.def.line, R = this.rope; if (R.state === 'down') return this.leave('cut');
    const stuck = R.state === 'held' || this.st === 'aim' || this.st === 'burst' || this.stun > 0, d = this.goalS - this.s; let want = stuck ? 0 : clamp(d * 2, -L.speed, L.speed); for (const o of this.sys.alive) if (o !== this && o.hanging && o.rope.id === R.id && o.platform === this.platform) { const g = o.s - this.s; if (Math.abs(g) < 1.5 && (g * want > 0 || Math.abs(g) < 0.8)) want = -Math.sign(g || (this.id > o.id ? 1 : -1)) * (Math.abs(g) < 1.1 && !stuck ? 1 : 0); }
    const was = this.v, a = L.accel * (stuck ? 1.8 : 1) * dt; this.v += clamp(want - this.v, -a, a); if (R.state === 'held') this.v = 0; this.s = clamp(this.s + this.v * dt, 0, R.length); this.sway.target = clamp(((this.v - was) / dt) * -0.035, -0.35, 0.35);
    const b = R.bucket(this.s, 7), closing = b ? Math.max(0, (R.v - this.v) * -Math.sign(b.ds)) : 0, by = b && Math.abs(b.ds) < NEAR + closing * 0.27; if (by && this.tilt < 0.05) { R.dir(this.s, _t); this.side = this._room(_t); } this.tilt = damp(this.tilt, by ? ASIDE : 0, by ? 10 : 6, dt); this.legs = damp(this.legs, by ? 0.95 : 0.12 + 0.06 * Math.sin(this.t * 1.7) + 0.1 * Math.min(1, Math.abs(this.v) / 3), 6, dt);
    const x = this.pos.x, y = this.pos.y, z = this.pos.z; this._place(dt); const k = 1 - Math.exp(-22 * dt); this.real.x += ((this.pos.x - x) / dt - this.real.x) * k; this.real.z += ((this.pos.z - z) / dt - this.real.z) * k; this.vy = (this.pos.y - y) / dt; this.vel.set(0, 0, 0); const e = wrapPi(this.bearing - this.yaw); this.yawRate = damp(this.yawRate, clamp(e * 6, -4.5, 4.5), 10, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
  }
  /** Cable point, tangent and the feet under it. */
  _place(dt) { const R = this.rope; R.at(this.s, this.cable); const sw = this.sway.update(dt), ro = this.roll.update(dt); R.dir(this.s, _t); _n.set(_t.z, 0, -_t.x).normalize(); this._lean(sw, ro, _q); this.pos.copy(_v.set(0, -this.def.line.drop, 0).applyQuaternion(_q)).add(this.cable); }
  /** How the body hangs: swung aside about the cable, swaying along it. Needs _t and _n. */
  _lean(sw, ro, out) { _qa.setFromAxisAngle(_w.copy(_t).setY(0).normalize(), -(this.tilt * this.side + ro)); _qb.setFromAxisAngle(_n, sw); return out.copy(_qa).multiply(_qb); }

  // ── off the line
  /** Lets go by itself: takes the trolley along and leaps to the nearest roof, or whatever there is to stand on. why: end, cut, arm. */
  leave(why) {
    if (!this.hanging) return; const at = this._perch(); this.hanging = false; this.why = why; this.sys.director.release(this); this.shots = 0; this.shotT = 0; this.trolley = 'stowed'; this._off(); if (!at) return this._fall(why); this.vel.set(0, 0, 0); this.halt(); const p = this.pos, far = Math.hypot(at.x - p.x, at.z - p.z), down = Math.max(0, p.y - at.y);
    this.hop = { t: 0, pre: 0, T: clamp(0.42 + far * 0.06 + down * 0.07, 0.45, 1.15), from: p.clone(), to: at, h: 0.35 + Math.max(0, at.y - p.y) * 0.6, yaw: this.yaw }; this.set('decide'); this.aware = true; this.sys.fx('trolley_spark', { pos: this.platform.toWorld(this.cable, new Vector3()), platform: this.platform });
  }
  _off() { this.target.hitboxes[0].enabled = false; this.target.radius = this.def.bounds.r; }
  _perch() {
    const N = this.nav, c = this.cable, y0 = c.y - 1.7; let best = null, bs = 1e9; for (let R = 0; R <= 8; R += 0.8) for (let i = 0; i < (R ? 14 : 1); i++) { const a = (i / 14) * Math.PI * 2 + R, x = c.x + Math.sin(a) * R, z = c.z + Math.cos(a) * R, f = N.floor(x, z, y0, 0, 30); if (f !== f) continue; const n = N.nearest(this.cls, x, f, z, 0.5); if (n < 0 || Math.abs(N.y[n] - f) > 0.2 || N.cost[n] > 3 || N.area[this.cls][N.comp[this.cls][n]] < 40) continue; N.nodePos(n, _v); const s = R + (y0 - f) * 0.9; if (s >= bs || !N.sees(c.x, c.y - 1, c.z, _v.x, _v.y + 0.7, _v.z)) continue; bs = s; best = _v.clone(); } return best;
  }
  /** The trolley has gone: straight down, with whatever speed it had. */
  _fall(why) { this.hanging = false; this.why = why; this.sys.director.release(this); this.shots = 0; this.halt(); this._off(); this.stun = 0; this.drop = { top: this.pos.y, vy: Math.min(0, this.vy) }; this.vel.set(this.real.x, 0, this.real.z); this.set('decide'); }
  breakTrolley(info = {}) {
    if (!this.hanging) return; const at = new Vector3().setFromMatrixPosition(this.rig.node('trolley').matrixWorld); this.by = info; this._loose(info); this.sys.fx('trolley_spark', { pos: at.clone(), platform: this.platform }); this.sys.fx('spark_shower', { pos: at, normal: UP.clone(), scale: 0.9, life: 0.7, platform: this.platform }); this.eyeBoost = 2; this._fall('trolley');
  }
  _loose(info) { if (this.trolley === 'gone') return; this.trolley = 'gone'; this.sys.wrecks.add(this, { only: ['trolley'], breaks: ['trolley'], impulse: info?.dir && info.point ? { at: this.platform.toLocal(info.point), dir: this.platform.dirToLocal(info.dir), k: 40 } : null, limp: true }); }
  _falling(dt) {
    if (dt <= 0) return; const p = this.pos, d = this.drop, y = p.y; d.vy -= G * dt; p.y += d.vy * dt; const W = this.nav.W / 2 - 0.8, L = this.nav.L / 2 - 0.8; p.x = clamp(p.x + this.vel.x * dt, -W, W); p.z = clamp(p.z + this.vel.z * dt, -L, L); this.vy = d.vy; this.real.set(this.vel.x, 0, this.vel.z); this.yaw += 1.6 * dt; const f = this.nav.floor(p.x, p.z, y, 0.05, y - p.y + 0.05); if (f !== f && p.y > this.platform.size[1]) return;
    p.y = f === f ? f : this.platform.size[1]; this.drop = null; const high = d.top - p.y, F = this.def.fall, w = this.platform.toWorld(p, new Vector3()); this.vy = d.vy * 0.25; for (const o of [...this.sys.alive]) if (o !== this && o.platform === this.platform && o.mode === 'live' && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < F.radius && Math.abs(o.pos.y - p.y) < 2.4) this.ctx.combat.damage(o.target, { amount: F.damage, point: o.centre(new Vector3()), normal: UP.clone(), dir: new Vector3(0, -1, 0), zone: 'body', weapon: 'lineman', team: this.by?.team ?? 'neutral', source: this.by?.source ?? 'lineman', type: 'melee', impulse: 5 });
    this.sys.impact(this, 1); if (!this.alive) return; if (high > F.safe) { this.health = Math.min(this.health, 0); return this.die({ type: 'fall', weapon: this.by?.weapon ?? 'fall', team: this.by?.team ?? 'neutral', source: this.by?.source, amount: this.maxHealth, point: this.centre(new Vector3()), dir: new Vector3(0, -1, 0), zone: 'body' }); }
    this.vel.set(0, 0, 0); const n = this.nav.nearest(this.cls, p.x, p.y, p.z, 2.5); if (n >= 0 && !this.nav.fits(this.cls, p.x, p.y, p.z)) { this.nav.nodePos(n, _v); this.startHop(_v.x, _v.y, _v.z); this.hop.pre = 0; } this.body.land(this.pose1(), 1.2); this.crouch = 0.9; this.stagger(1.1);
  }
  landed() { super.landed(); if (this.why && this.st === 'decide') this.crouch = 0.8; }

  // ── being shot
  damage(info) {
    if (this.alive && this.hanging && this.mode !== 'wait' && info.zone === 'trolley') { this.trolleyHp -= info.amount; this.hurtT = 0; this.wake(); this.roll.kick((Math.random() - 0.5) * 2); this.eyeBoost = Math.max(this.eyeBoost, 0.5); this.ctx.events.emit('enemy:hurt', { enemy: this, zone: 'trolley', point: info.point ?? this.centre(new Vector3()) }); if (this.trolleyHp <= 0) this.breakTrolley(info); else if (info.point) this.sys.fx('trolley_spark', { pos: info.point.clone(), platform: this.platform, scale: 0.6 }); return { dealt: info.amount, killed: false, blocked: false }; }
    return super.damage(info);
  }
  flinch(dir, a, info) { super.flinch(dir, a, info); if (!this.hanging) return; const k = clamp(a / 18, 0.3, 3); this.knock.set(0, 0, 0); if (info.dir) { this.platform.dirToLocal(info.dir, _d); this.rope.dir(this.s, _t); this.sway.kick(-(_d.x * _t.x + _d.z * _t.z) * 0.9 * k); this.roll.kick((_d.x * _t.z - _d.z * _t.x) * -0.9 * k); } }
  tear(side, info) { super.tear(side, info); if (this.hanging && this.alive) { if (side === 'l') { this.by = info; this._loose(info); this._fall('arm'); } else this.leave('arm'); } }
  cancel() { super.cancel(); if (this.hanging) { this.set('ride'); this.cd = Math.max(this.cd, 0.5); } }
  /** Three rounds at a time, on the line and off it. */
  fire(n, gap, wide) { super.fire(Math.min(n, 3), gap, wide); }
  cleanup() { this.shots = 0; }
  wreckage(i) { const o = super.wreckage(i); if (o.breaks !== 'all') { if (this.trolley !== 'gone') o.breaks.push('trolley'); if (i.type === 'fall') { const r = this.rng; o.topple = null; o.breaks.push(...r.shuffle(['forearm_r', 'shin_l', 'foot_r', 'head', 'upperarm_l']).slice(0, r.int(1, 3))); o.stiff = 0.1; o.limp = true; } } return o; }
  die(info = {}) { const up = this.hanging || this.drop; if (up) { this.vel.copy(this.real); this.vy = this.drop ? this.drop.vy : 0; } super.die(info); this.hanging = false; this.drop = null; }

  // ── body
  startIntro(kind) { if (kind === 'line') { this.intr = kind; return false; } return super.startIntro(kind); }
  animate(dt) {
    super.animate(dt); const T = this.rig.node('trolley'), B = this.body, r = this.rig.root; if (this.trolley === 'gone') return;
    if (!this.hanging) { _v.set(0.02, 0.10, 0.33).applyQuaternion(B.CQ).add(B.CP); T.position.copy(_v); T.quaternion.copy(B.CQ).multiply(pyr(Math.PI / 2 - 0.12, 0, 0, _q)); return; }
    const R = this.rope; R.dir(this.s, _t); _n.set(_t.z, 0, -_t.x).normalize(); look(_t, UP, _qt); _q.setFromAxisAngle(_t, -(this.tilt * this.side + this.roll.x * 0.5)); _qt.premultiply(_q); this._lean(this.sway.x, this.roll.x, _q); _q.multiply(_qb.set(0, Math.sin(this.yaw / 2), 0, Math.cos(this.yaw / 2)));
    // The hand holds the handle and the body hangs from the hand.
    const S = B.arms.l.S; _g.set(S.x * 0.5, S.y + 0.665, S.z - 0.02); _c.set(0, -GRIP, 0).applyQuaternion(_qt).add(this.cable); r.quaternion.copy(_q); r.position.copy(_g).negate().applyQuaternion(_q).add(_c);
    _qa.copy(_q).conjugate(); T.position.copy(this.cable).sub(r.position).applyQuaternion(_qa); T.quaternion.copy(_qa).multiply(_qt); if (!this.lost.l) { _pole.set(-0.9, 0.1, 0.4); _qb.copy(T.quaternion).multiply(_flip); B.arm('l', _g, _qb, _pole); const g = 0.12; pyr(0, 0, g, this.rig.node('claw_a').quaternion); pyr(0, 0, -g, this.rig.node('claw_b').quaternion); }
  }
}
