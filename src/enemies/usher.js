// Usher: the attendant that works the hoists. It rides a car (or a car of the paternoster) up and down, lets a guard down in front of the car's brake plate, fires three rounds at a time from
// there, steps off at a gallery for a while and on again. The guard only covers the front: from below, or from behind, the plate is as good a target as ever, and the usher goes down with its car.
import { Vector3, Quaternion } from 'three';
import { clamp, damp, wrapPi } from '../core/math.js';
import { Drudge } from './drudge.js'; import { pyr } from './ik.js'; import { carsOf, falls, gone, half, landings } from './passenger.js';

const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 0.868, crouchDrop: 0.36, stride: (v) => clamp(0.55 + 0.32 * v, 0.6, 2.0), duty: [0.62, 0.42], lift: 0.11, bob: 0.018, sway: 0.03, twist: 0.16, walk: 1.7, run: 4.6, kick: 0.5, hunch: 0.02, crouchHunch: 0.7, toeOut: 0.16, stepTime: 0.28, headMax: 1.5 };
/** The guard hangs this far in front of the middle of the plate, its wings swept back round it by so much, and it takes so long to come down. */
const FRONT = 0.34, FOLD = 0.62, SWING = 0.35, SIDES = { f: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] };

export class Usher extends Drudge {
  get gait() { return GAIT; }
  constructor(sys, type, o) { super(sys, type, o); if (o.lift) { /** The hoist it serves: an entry of hoists.list. */ this.lift = o.lift; this._stops(); if (o.car) { this._aboard(o.car); this.gate = 1; this._place(0); this.yaw = Math.atan2(-this.front.x, -this.front.z); } } }
  build() { super.build(); /** The car it stands on, or null. */ this.car = null; this.front = new Vector3(0, 0, -1); this.off = new Vector3(); this.lift = null; this.stops = []; this.rideT = 0; this.footT = 0; this.next = null; this.waits = 0; this.gate = 0; this.by = null; this.guarded = false; this.watch = null; this.guardP = new Vector3(); this.guardQ = new Quaternion(); this.plate = new Vector3(0, -0.55, 0); }
  /** Is it on a car right now? */
  get riding() { return !!this.car; }
  /** Id of the hoist it is riding, else null. */
  get hoist() { return this.car ? this.lift.id : null; }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h, side) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.7, side }), guard = (name, c, s) => ({ node: n(name), type: 'box', c, s, zone: 'guard', mult: 1, surface: 'shield', enabled: false }); this.shutters = [guard('guard', [0, 0.03, 0], [0.4, 0.52, 0.06]), guard('wing_l', [-0.13, 0.03, 0], [0.3, 0.5, 0.06]), guard('wing_r', [0.13, 0.03, 0], [0.3, 0.5, 0.06])];
    return [...this.shutters, { node: n('head'), type: 'sphere', c: [0, 0.08, -0.02], r: 0.15, zone: 'head', mult: 2.2 }, { node: n('chest'), type: 'box', c: [0, 0.14, 0], s: [0.38, 0.42, 0.3], zone: 'body', mult: 1 }, { node: n('pelvis'), type: 'box', c: [0, -0.02, 0], s: [0.32, 0.3, 0.26], zone: 'body', mult: 1 },
      limb('upperarm_l', [-0.025, -0.14, 0.025], 0.08, 0.36, 'l'), limb('forearm_l', [0, -0.15, -0.05], 0.08, 0.38, 'l'), limb('upperarm_r', [0.025, -0.14, 0.025], 0.08, 0.36, 'r'), limb('forearm_r', [0, -0.14, -0.05], 0.08, 0.36, 'r'), limb('thigh_l', [-0.006, -0.19, -0.02], 0.09, 0.44), limb('thigh_r', [0.006, -0.19, -0.02], 0.09, 0.44), limb('shin_l', [0, -0.22, 0.02], 0.085, 0.5), limb('shin_r', [0, -0.22, 0.02], 0.085, 0.5)];
  }
  mid() { return 0.92 - Math.min(1, this.crouch) * 0.36; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.3 - this.crouch * 0.42, this.pos.z).applyMatrix4(this.platform.matrix); }

  // ── the hoist
  /** Where one steps off its cars: the landing of every storey, from the markers of the hall. */
  _stops() { this.stops = landings(this.platform, this.lift.id); }
  /** Which way it stands and hangs its guard for this ride: the open side of the car that the player is on. It stays like that until it gets on again, so there is always a way round. */
  _face() { const d = this.lift.def, f = this.T.feet, S = d.open?.length ? d.open : ['f']; let best = SIDES[S[0]], bs = -1e9; for (const k of S) { const o = SIDES[k], q = o[0] * (f.x - d.x) + o[1] * (f.z - d.z); if (q > bs) { bs = q; best = o; } } this.front.set(best[0], 0, best[1]); }
  _aboard(car) {
    this.car = car; this._face(); this.st = 'ride'; this.rideT = this.rng.range(...this.def.ride.on); this.cd = this.rng.range(0.3, 1); this.next = null; this.hop = null; this.halt(); this.vel.set(0, 0, 0); this.knock.set(0, 0, 0); this.crouch = this.wantCrouch = 0; this.off.copy(this.front).multiplyScalar(half(this.lift) * 0.32);
    const m = car.vehicle.markers.get('plate'); /** A paternoster has no plate, and nothing to guard. */ this.guards = this.lift.kind !== 'paternoster'; if (m) this.plate.copy(m.pos); this.target.radius = this.guards ? 2.6 : this.def.bounds.r; if (this.mode !== 'wait') this._tell(car, true);
  }
  /** The guard is down (or up again): the hoist asks too when the plate is hit. */
  _guard(on) { on = !!on; if (this.guarded === on || !this.lift) return; this.guarded = on; const H = this.ctx.convoyArt?.hoists; if (on) this.watch = this.car; H?.guard?.(this.watch, on ? this.platform.dirToWorld(this.front, _w) : null); }
  _tell(car, on) { this.ctx.events.emit('enemy:ride', { enemy: this, car, hoist: this.lift.id, on }); }
  appear() { if (this.car) { if (gone(this.car) || falls(this.car)) { const s = this.stops[0]; this.car = null; this.target.radius = this.def.bounds.r; if (s) this.pos.set(s.x, s.y, s.z); } else this._place(0); } super.appear(); if (this.car) this._tell(this.car, true); }
  _ashore() { const car = this.car; this.car = null; this.target.radius = this.def.bounds.r; this.footT = this.rng.range(...this.def.ride.off); this.sys.director.release(this); this.shots = 0; if (car) this._tell(car, false); }
  /** The floor of a car under its feet, hall space. */
  _deck(car, out) { this.platform.toLocal(car.vehicle.position, out); return out.set(out.x + this.off.x, out.y + 0.005, out.z + this.off.z); }
  /** The storey this car is level with now, or null. For a chain that never stops: about to be, by the time a step across has been made. */
  _level(car) { const y = this.platform.toLocal(car.vehicle.position, _w).y, up = this.lift.kind === 'paternoster'; if (!up && car.state !== 'dwell') return null; for (const s of this.stops) if (Math.abs(s.y - y) < (up ? 0.5 : 0.12) && Math.hypot(s.x - _w.x, s.z - _w.z) < 3.4) return s; return null; }
  /** Is this car, of whatever kind, level with this landing right now, and will it be a moment longer? */
  _here(c, s) { const y = this.platform.toLocal(c.vehicle.position, _w).y; if (this.lift.kind === 'paternoster') return s.y - y > 0.05 && s.y - y < 0.5 && Math.abs(_w.x - this.lift.def.x) < 0.3; return c.state === 'dwell' && Math.abs(s.y - y) < 0.12 && !(c.t < 0.5); }
  _step(s) { const n = this.nav.nearest(this.cls, s.x, s.y, s.z, 1.2); if (n < 0) return false; this.nav.nodePos(n, _v); this._ashore(); this.startHop(_v.x, _v.y, _v.z); this.hop.pre = 0; this.hop.h = Math.max(this.hop.h, 0.35); this.set('decide'); return true; }
  /** The car has been taken away from under it: to the nearest landing, or straight down. */
  _tossed() { let best = null, bd = 1e9; for (const s of this.stops) { const d = Math.abs(s.y - this.pos.y) + Math.hypot(s.x - this.pos.x, s.z - this.pos.z); if (d < bd && s.y < this.pos.y + 1) { bd = d; best = s; } } if (!best || !this._step(best)) { this._ashore(); this.die({ type: 'script' }); } }

  // ── brain
  think(dt) {
    if (this.car) return this._ride(dt); if (this.st === 'board') { if (this._board(dt)) return; } super.think(dt); if (!this.lift || !this.aware) return; this.footT -= dt;
    if (this.footT <= 0 && !this.shots && !this.lost.r && (this.st === 'cover' || this.st === 'open' || this.st === 'move') && this.dist > 4) { this.footT = 4; const s = this._way(); if (s) { this.leave(); this.sys.director.release(this); this.next = s; this.waits = 0; this.set('board'); this.wantCrouch = 0; this.go(s.x, s.y, s.z, this.def.run); } }
  }
  /** The landing it can walk to soonest, if the hoist runs. */
  _way() {
    const h = this.lift; if (h.state !== 'running' || !carsOf(this.ctx, h).some((c) => !gone(c))) return null; const N = this.nav, c = this.cls, p = this.pos, a = N.nearest(c, p.x, p.y, p.z, 1.5); if (a < 0) return null; let best = null, bs = 1e9;
    for (const s of this.stops) { const n = N.nearest(c, s.x, s.y, s.z, 1); if (n < 0 || N.comp[c][n] !== N.comp[c][a] || (h.kind !== 'paternoster' && !h.def.stops.some((y) => Math.abs(y - s.y) < 0.2))) continue; const d = Math.hypot(s.x - p.x, s.z - p.z) + Math.abs(s.y - p.y) * 3; if (d < bs) { bs = d; best = s; } } return bs < 40 ? best : null;
  }
  /** On its way to a landing, and waiting there for a car. False if it has something better to do. */
  _board(dt) {
    const s = this.next, T = this.T, h = this.lift; this.cd -= dt; this.meleeCd -= dt; this.crouch = damp(this.crouch, 0, 8, dt); this.wantAim = this.canSee; this.reload(dt); this.waits += dt; if (!s || this.waits > 22 || this.lost.r || h.state === 'dead' || (this.dist < 2.4 && Math.abs(T.feet.y - this.pos.y) < 1.2) || this.scare > 0.9 || this.sys.danger(this, 4.6)) { this.footT = this.rng.range(3, 6); this.set('decide'); return false; }
    const d = Math.hypot(s.x - this.pos.x, s.z - this.pos.z); if (d > 0.7 || Math.abs(s.y - this.pos.y) > 0.5) { this.face = null; this.speed = this.def.run; if (!this.going && !this.needPath) { if (this.waits > 14) this.waits = 99; this.go(s.x, s.y, s.z, this.def.run); } return true; }
    this.speed = 0; this.face = this.canSee ? this.bearing : Math.atan2(-(h.def.x - this.pos.x), -(h.def.z - this.pos.z)); for (const c of this.ctx.convoyArt.hoists.cars) {
      if (c.hoist !== h || gone(c) || falls(c) || c.state === 'winding' || this.sys.player.platform === c.vehicle || this.sys.alive.some((r) => r !== this && (r.car === c || r.onto === c))) continue; if (!this._here(c, s)) continue; /* nor one that is about to leave */
      this.onto = c; this._deck(c, _v); this.startHop(_v.x, _v.y, _v.z); this.hop.pre = 0; this.hop.h = Math.max(this.hop.h, 0.35); return true; } return true;
  }
  _hopping(dt) { const c = this.onto; if (c) { if (gone(c) || falls(c)) { this.onto = null; this.hop.to.copy(this.hop.from); } else this._deck(c, this.hop.to); } super._hopping(dt); }
  landed() { const c = this.onto; this.onto = null; if (c && !gone(c) && !falls(c)) { this._aboard(c); this.crouch = 0.4; } super.landed(); }
  /** On the car: stands at its front, fires three rounds when it has a line, gets off where it can be of more use. */
  _ride(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, R = this.def.ride, c = this.car; this.cd -= dt; this.meleeCd -= dt; if (falls(c)) { this.wantCrouch = 1.1; this.crouch = damp(this.crouch, 1.1, 14, dt); this.shots = 0; this.wantAim = false; this.face = null; return; }
    this.crouch = damp(this.crouch, 0, 8, dt); this.reload(dt); this.face = this.aware ? this.bearing : Math.atan2(-this.front.x, -this.front.z); this.wantAim = this.aware && !this.lost.r && (this.canSee || this.lostT < 3); if (!this.aware) return; if (this.react > 0) { this.react -= dt; return; } this.rideT -= dt * (this.canSee ? 1 : 2.5);
    const near = this.dist < 1.7 && Math.abs(T.feet.y - this.pos.y) < 1.1; if (near && this.meleeCd <= 0 && this.st !== 'melee' && !this.lost.l && this.canSee && D.ask(this, 'melee')) { this.shots = 0; this.set('melee'); this.struck = false; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'melee', time: 0.42 }); this.eyeBoost = 1; }
    switch (this.st) {
      case 'aim': if (this.stT > this.aimT) { this.set('burst'); this.fire(3, 0.12, 1); } else if (!this.canHit && this.stT > 0.25 && this.lostT > 0.3) { D.release(this); this.set('ride'); } break;
      case 'burst': if (this.shots <= 0 && this.shotT <= 0) { D.release(this); this.cd = r.range(...R.rest) / tempo; if (this.ammo <= 0 && !this.rel && !this.lost.l) this.rel = 1e-3; this.set('ride'); } break;
      case 'melee': { const t = this.stT; if (!this.struck && t > 0.5) { this.struck = true; this.sys.sound('melee_swing', { node: this.root, rate: 0.9 }); this.sys.strike(this, { range: this.def.melee.range, arc: 0.9, amount: this.def.melee.damage, knock: 6, weapon: 'claw' }); } if (t > 0.98) { this.meleeCd = r.range(1.1, 2); D.release(this); this.set('ride'); } break; }
      default: {
        this.st = 'ride'; const low = this.lift.kind === 'paternoster' && this.pos.y < this.lift.def.y0 + 0.9 && c.dir < 0; if (this.rideT <= 0 || this.lost.r || low || this.sys.player.platform === c.vehicle) { const s = this._level(c); if (s && Math.hypot(s.x - T.feet.x, s.z - T.feet.z) > 1.2 && this._step(s)) return; if (low && this.pos.y < this.lift.def.y0 - 0.2) return this._tossed(); }
        if (this.canHit && this.cd <= 0 && !this.rel && !this.lost.r && D.ask(this, 'rifle')) { this.set('aim'); this.aimT = R.aim / Math.sqrt(tempo); this.eyeBoost = 0.9; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'aim', time: this.aimT }); } }
    }
  }
  locomote(dt) {
    const c = this.car; if (!c) return super.locomote(dt); if (dt <= 0) return; if (gone(c)) return this._tossed(); this._place(dt); if (this.alive && c.state === 'fallen') return this.die({ type: 'melee', weapon: 'lift', team: this.by === 'player' ? 'player' : 'neutral', source: 'lift', amount: this.maxHealth, point: this.centre(new Vector3()), dir: new Vector3(0, -1, 0), zone: 'body' }); // nobody survives that, whatever the hoist made of it
    const f = this.face, e = f === null ? 0 : wrapPi(f - this.yaw); this.yawRate = damp(this.yawRate, clamp(e * 7, -this.def.turn, this.def.turn), 13, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
  }
  /** Goes where the car goes, feet and all. */
  _place(dt) { const p = this.pos; this._deck(this.car, _v); const dx = _v.x - p.x, dy = _v.y - p.y, dz = _v.z - p.z; if (dt > 0) { this.body.carry(dx, dy, dz); this.vy = dy / dt; } else this.body.reset(_v.x, _v.y, _v.z, this.yaw); p.copy(_v); this.vel.set(0, 0, 0); this.real.set(0, 0, 0); this.knock.set(0, 0, 0); this.push.set(0, 0, 0); }

  // ── being shot
  armour(info) { return info.zone === 'guard' ? null : 1; }
  flinch(dir, a, info) { super.flinch(dir, a, info); this.knock.set(0, 0, 0); }
  cancel() { const on = !!this.car; super.cancel(); if (on) { this.set('ride'); this.cd = Math.max(this.cd, 0.4); } else if (this.next) { this.next = null; this.footT = 4; } }
  tear(side, info) { super.tear(side, info); if (this.car) { this.set('ride'); if (side === 'r') this.rideT = 0; } }
  /** Three rounds at a time, on the car and off it. */
  fire(n, gap, wide) { super.fire(Math.min(n, 3), gap, wide); }
  cleanup() { this.shots = 0; this.onto = null; this._guard(false); for (const s of this.shutters) s.enabled = false; }
  deathDelay(i) { return this.car && falls(this.car) ? 0 : super.deathDelay(i); }
  wreckage(i) { const o = super.wreckage(i); if (o.breaks !== 'all') { o.breaks.push('guard'); if (i.weapon === 'lift') { const r = this.rng; o.topple = null; o.breaks.push(...r.shuffle(['forearm_r', 'shin_l', 'head', 'upperarm_l', 'thigh_r']).slice(0, r.int(2, 4))); o.stiff = 0.1; o.limp = true; } } return o; }
  die(info = {}) { if (this.car && this.alive) this.vel.set(0, 0, 0); super.die(info); }

  // ── body
  startIntro(kind) { if (kind === 'lift') { this.intr = kind; return false; } return super.startIntro(kind); }
  animate(dt) {
    super.animate(dt); const r = this.rig.root, B = this.body, G = this.rig.node('guard'), on = this.car && this.guards && this.alive; this.gate = clamp(this.gate + (on ? dt : -dt) / SWING, 0, 1); const k = this.gate * this.gate * (3 - 2 * this.gate);
    // Folded on its back like a tray, or hung in front of the plate under the car, square to it whichever way the usher turns.
    _v.set(0, 0.06, 0.215).applyQuaternion(B.CQ).add(B.CP); _q.copy(B.CQ).multiply(pyr(0.06, 0, 0, _qa)); if (k > 0) {
      if (on) { this.platform.toLocal(this.car.vehicle.position, _w).add(this.plate).addScaledVector(this.front, FRONT).setY(_w.y + 0.05); this.guardP.copy(_w); this.guardQ.setFromAxisAngle(UP, Math.atan2(-this.front.x, -this.front.z)); } _qa.copy(r.quaternion).conjugate(); _w.copy(this.guardP).sub(r.position).applyQuaternion(_qa); _v.lerp(_w, k); _q.slerp(_qa.multiply(this.guardQ), k); }
    G.position.copy(_v); G.quaternion.copy(_q); pyr(0, FOLD * k + 2.9 * (1 - k), 0, this.rig.node('wing_l').quaternion); pyr(0, -FOLD * k - 2.9 * (1 - k), 0, this.rig.node('wing_r').quaternion); const live = on && this.gate > 0.9; for (const s of this.shutters) s.enabled = live; this._guard(live);
  }
}
