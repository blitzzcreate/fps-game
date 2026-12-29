// Mender: a repair drone. It never fires a shot. It hangs behind the line and puts health back into whoever needs it most, through a
// green beam that points straight back at it. Pop it first: the robot on the other end of the beam loses its balance.
import { Vector3 } from 'three';
import { clamp, clamp01, damp, dampAngle, noise1, wrapPi } from '../core/math.js';
import { Wasp } from './wasp.js'; import { pyr } from './ik.js';

/** The player's doing: a hit of theirs, or something that blew up (barrels and stokers' tanks have no side). Not the mission, a hammer, slag or the Auditor's own flame. */
const earned = (i) => i?.team === 'player' || i?.type === 'explosive';
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3();

export class Mender extends Wasp {
  build() { super.build(); this.tokenKind = null; this.patient = null; /** Something that is not a robot, see attach(). */ this.part = null; this.beam = null; this.lookT = 0; this.legT = 0; this.high = this.rng.range(2.2, 2.9); this.off = 0; this.glowK = 2; this.reachT = 0; this.linked = 0; this.at = new Vector3(); this.armA = 0; this.fright = 0; this.chirpT = this.rng.range(2, 6); this.over = null; this.spilt = false; }
  hitboxes() { const n = (x) => this.rig.node(x); return [{ node: n('body'), type: 'sphere', c: [0, 0, 0], r: 0.27, zone: 'body', mult: 1 }, { node: n('body'), type: 'capsule', c: [0, 0.17, 0], r: 0.3, h: 0.6, zone: 'body', mult: 1 }, { node: n('core'), type: 'sphere', c: [0, 0.02, 0], r: 0.14, zone: 'core', mult: 1.6 }, { node: n('head'), type: 'sphere', c: [0, 0, -0.06], r: 0.15, zone: 'head', mult: 1.6 }]; }

  /**
   * Point this mender at something that is not a robot, such as a part of a machine: {pos(out) world space, heal(amount), alive()}. It goes
   * there and mends it for as long as alive() is true, before any robot. attach(null) lets go. Returns a function that detaches.
   */
  attach(part = null) { if (part === this.part) return () => {}; this.unlink(); this.part = part; this.patient = null; this.lookT = 0; return () => { if (this.part === part) { this.part = null; this.unlink(); } }; }
  /** What it is working on: a robot, an attached part, or null. */
  get mending() { return this.beam ? this.part ?? this.patient : null; }

  // ── brain
  /** Most damaged robot in reach, never another mender. The present patient is kept unless someone else is clearly worse off. */
  choose() {
    let best = null, bs = -1e9; const R = this.def.mend.range; for (const r of this.sys.alive) { if (r === this || r.type === 'mender' || r.platform !== this.platform || r.mode !== 'live') continue; const hurt = 1 - r.health / r.maxHealth, d = r.pos.distanceTo(this.pos); if (hurt < (r === this.patient ? 0.002 : 0.03) || d > R) continue; const s = hurt + (r === this.patient ? 0.12 : 0) - d * 0.0005; if (s > bs) { bs = s; best = r; } } return best;
  }
  /** Nobody hurt: stay with the nearest one. */
  nearest() { let best = null, bd = 1e9; for (const r of this.sys.alive) { if (r === this || r.type === 'mender' || r.platform !== this.platform || r.mode !== 'live') continue; const d = r.pos.distanceToSquared(this.pos) * (r.def.flies ? 3 : 1); if (d < bd) { bd = d; best = r; } } return best; }
  think(dt) {
    const T = this.T, r = this.rng, tempo = this.ctx.difficulty.tempo, M = this.def.mend; this.dodgeCd -= dt; this.fright = Math.max(0, this.fright - dt); if (!this.aware) this.wake(true); if (this.part && !this.part.alive()) { this.part = null; this.unlink(); }
    if ((this.lookT -= dt) <= 0) { this.lookT = 0.2; if (!this.part) { const p = this.choose(); if (p !== this.patient) { this.unlink(); this.patient = p; if (p) { this.sys.sound('mender_chirp', { node: this.rig.node('body') }); this.legT = 0; } } this.buddy = p ?? this.nearest(); } }
    if (this.patient && (!this.patient.alive || this.patient.health >= this.patient.maxHealth)) { this.unlink(); this.patient = null; this.lookT = 0; }
    // Where the work is, in platform space.
    const job = this.part ?? this.patient; if (this.part) { this.part.pos(this.at); this.platform.toLocal(this.at, this.at); } else if (this.patient) this.spotOn(this.patient, this.at); const from = job ? this.at : this.buddy?.alive ? this.buddy.pos : null;
    // Hover on the far side of it as the player sees it, a little to one side, and never still.
    if ((this.legT -= dt) <= 0) { this.legT = r.range(1, 2.2); this.off = clamp(this.off + r.range(-0.9, 0.9), -1.1, 1.1); this.high = r.range(2.1, 3); }
    if (from) { const dx = from.x - T.feet.x, dz = from.z - T.feet.z, l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) + this.off * 0.7, gap = this.part ? 3.6 : 3; void l; const floor = this.part ? this.platform.size[1] : this.nav.indoor ? from.y : Math.min(from.y, this.pos.y + 1); this.goal.set(from.x + Math.sin(a) * gap, floor + this.high, from.z + Math.cos(a) * gap); }
    else { const a = Math.atan2(this.pos.x - T.feet.x, this.pos.z - T.feet.z) + this.off * 0.3; this.goal.set(T.feet.x + Math.sin(a) * 13, Math.max(this.platform.size[1], T.feet.y - 1) + this.high + 1, T.feet.z + Math.cos(a) * 13); }
    const W = this.nav.W / 2 + 2.5, L = this.nav.L / 2 + 1; this.goal.x = clamp(this.goal.x, -W, W); this.goal.z = clamp(this.goal.z, -L, L);
    if (Math.hypot(this.goal.x - T.feet.x, this.goal.z - T.feet.z) < 4) { const a = this.bearing + Math.PI; this.goal.x = T.feet.x - Math.sin(a) * 7; this.goal.z = T.feet.z - Math.cos(a) * 7; } // pushed into a corner: over the player's head rather than into their hands
    if (this.nav.roofed) this._indoors();
    // Someone holding their aim on it for a while makes it slip sideways.
    const p = this.sys.player; this.platform.toWorld(this.pos, _w); _d.subVectors(_w, p.eye); const D = _d.length(), miss = _d.addScaledVector(p.fwd, -_d.dot(p.fwd)).length(); this.aimedT = miss < 0.6 + D * 0.02 && this.onScreen ? this.aimedT + dt : Math.max(0, this.aimedT - dt * 2); if (this.aimedT > 0.7 / tempo && this.dodgeCd <= 0) { this.dodge(); this.dodgeCd = r.range(2.6, 4) / tempo; this.v3.multiplyScalar(0.8); this.fright = 0.5; }
    // The beam.
    const near = job && this.at.distanceTo(this.pos) < (this.beam ? M.range + 2 : this.part ? M.range : M.range - 1), seen = near && ((this.reachT -= dt) > 0 ? this.sees : ((this.reachT = 0.12), (this.sees = !!this.part || this.nav.sees(this.pos.x, this.pos.y - 0.1, this.pos.z, this.at.x, this.at.y, this.at.z))));
    this.st = job ? 'mend' : 'follow'; if (seen && this.fright <= 0) { this.linked = Math.min(M.spool, this.linked + dt); if (this.linked >= M.spool) { if (!this.beam) this.link(job); job.heal(M.rate * tempo * dt); } } else { this.linked = Math.max(0, this.linked - dt * 2); if (this.linked <= 0 || !near) this.unlink(); }
    if ((this.chirpT -= dt) <= 0) { this.chirpT = r.range(5, 11); this.sys.sound('mender_chirp', { node: this.rig.node('body'), volume: 0.6 }); }
  }
  /** Middle of a robot, platform space. */
  spotOn(r, out) { return out.set(r.pos.x, r.pos.y + r.mid() * (r.def.flies ? 0 : 1), r.pos.z); }
  link(job) { const m = this.rig.node('muzzle'), n = job === this.part ? null : this.patient.rig.node('chest') ?? this.patient.rig.node('body'); this.beam = this.sys.fx('heal_beam', { node: m, to: n ?? this.part.pos(new Vector3()), platform: this.platform }); this.ctx.events.emit('enemy:mend', { enemy: this, target: job, on: true }); }
  unlink() { this.linked = 0; if (!this.beam) return; this.beam.stop(); this.beam = null; this.ctx.events.emit('enemy:mend', { enemy: this, target: this.part ?? this.patient, on: false }); }
  facing() { return this.part || this.patient ? Math.atan2(-(this.at.x - this.pos.x), -(this.at.z - this.pos.z)) : this.bearing; }
  cancel() { this.unlink(); } cleanup() { this.unlink(); }
  onLoss() { this.lookT = 0; }

  // ── getting hurt
  /** Popped in the middle of a repair: the patient takes the surge. */
  die(info) { const p = this.beam && this.alive ? this.patient : null, part = this.beam && this.alive ? this.part : null; super.die(info); if (p?.alive && info?.type !== 'script') { p.stagger(p.def.mass > 1000 ? 1.1 : 1.5); p.eyeBoost = 1; const at = p.centre(new Vector3()); this.sys.fx('electric_arc', { from: this.centre(new Vector3()), to: at.clone(), color: [2, 16, 2], life: 0.25, width: 0.05 }); this.sys.fx('spark_shower', { pos: at, normal: new Vector3(0, 1, 0), scale: 0.8, life: 0.7, platform: this.platform }); } part?.popped?.(this); }
  /** Brought down by the player: its lamp is worth having. It comes loose where the drone hits the deck, or in the air if it is about to miss the deck. */
  /** During the Auditor fight she sends menders without end, so there only one in a pair pays out (one charge every 12 s at most): the fight cannot be lived off. */
  spill() {
    if (this.spilt || this.alive || !earned(this.info) || this.info.weapon === 'overboard' || !this.platform.enabled) return; this.spilt = true; const sys = this.sys, now = sys.ctx.time.now;
    if (sys.ctx.auditor?.active) { if (sys.bossCharge !== undefined && now >= sys.bossCharge && now - sys.bossCharge < 12) return; sys.bossCharge = now; }
    sys.charges.drop(this);
  }
  _fall(dt) { super._fall(dt); const p = this.pos, f = this.nav.floor(p.x, p.z, p.y, 0.4, 30); if (f !== f && p.y < this.platform.size[1] + 1.5) this.spill(); }
  collapse() { this.spill(); super.collapse(); }
  flinch(dir, a, info) { super.flinch(dir, a, info); this.fright = Math.max(this.fright, 0.35); }

  // ── body
  animate(dt) {
    const n = (x) => this.rig.node(x), r = this.rig.root, c = Math.cos(this.yaw), s = Math.sin(this.yaw), A = this.acc, ax = A.x * c - A.z * s, az = A.x * s + A.z * c, t = this.t, vx = this.v3.x * c - this.v3.z * s, vz = this.v3.x * s + this.v3.z * c, dying = this.mode === 'dying', work = this.beam ? 1 : 0; this.pitch = damp(this.pitch, clamp(az * 0.02 + vz * 0.03, -0.5, 0.45), 6, dt); this.roll = damp(this.roll, clamp(-ax * 0.022 - vx * 0.034, -0.6, 0.6), 6, dt); const k = this.kick.update(dt); this.flip = damp(this.flip, 0, 5, dt);
    r.position.copy(this.pos); r.position.y += noise1(t * 1.3, this.id) * 0.09 + noise1(t * 7, this.id + 2) * 0.01; pyr(this.pitch + k.x * 0.16 + (dying ? -0.4 + Math.sin(t * 6) * 0.5 : 0), this.yaw + k.y * 0.12, this.roll + k.z * 0.16 + this.flip * 0.7 + (dying ? Math.sin(t * 7.1) * 0.6 : 0), r.quaternion); this.rpm = damp(this.rpm, dying ? 0.4 : 1 + clamp(this.acc.length() * 0.02, 0, 0.5), 6, dt); this.spinA += this.rpm * 46 * dt; pyr(0, this.spinA, 0, n('fan').quaternion);
    // Emitter on the patient; the arms trail in the wash, and reach forward while it works.
    const has = this.part || this.patient, h = has ? Math.hypot(this.at.x - this.pos.x, this.at.z - this.pos.z) || 0.1 : 1, pt = has ? Math.atan2(this.at.y - this.pos.y + 0.1, h) : -0.35 + noise1(t * 0.8, this.id) * 0.3, yw = has ? wrapPi(Math.atan2(-(this.at.x - this.pos.x), -(this.at.z - this.pos.z)) - this.yaw) : noise1(t * 0.6, this.id + 4) * 0.7; this.gYaw = dampAngle(this.gYaw, clamp(yw, -1.2, 1.2), 9, dt); this.gPitch = damp(this.gPitch, clamp(pt, -1.35, 0.7), 9, dt); pyr(this.gPitch - this.pitch, this.gYaw, -this.roll, n('head').quaternion);
    this.armA = damp(this.armA, work, 5, dt); for (const [i, side, ph] of ARMS) { const w = noise1(t * 1.9, this.id + ph) * 0.18 + (work ? Math.sin(t * 13 + ph) * 0.06 : 0), lag = clamp(this.pitch * -1.1, -0.5, 0.5), rl = clamp(this.roll * -1, -0.5, 0.5); if (side) { pyr(lag + 0.55 * this.armA + w, 0, rl + side * (0.18 + 0.12 * w), n(`upperarm_${i}`).quaternion); pyr(lag * 0.5 + 0.6 * this.armA + w, 0, rl * 0.4 - side * 0.2, n(`forearm_${i}`).quaternion); pyr(0, Math.sin(t * 5 + ph) * 0.3 * work, 0, n(`claw_${i}`).quaternion); } else { pyr(lag - 0.35 + w, 0, rl, n('upperarm_c').quaternion); pyr(lag * 0.5 + 0.3 + w, 0, rl * 0.4, n('forearm_c').quaternion); } }
  }
  late(dt) {
    const k = this.rig.look, f = this.linked / this.def.mend.spool; this.glowK = damp(this.glowK, this.alive ? 3 + 5 * clamp01(f) + (this.beam ? 1.5 * Math.sin(this.t * 22) : 1.2 * Math.max(0, Math.sin(this.t * 3.2))) : 0, 14, dt); if (k) k.core = this.glowK * (0.5 + 0.5 * this.farGlow); /* more would only turn it white */ if (this.beam && this.part) this.beam.set({ to: this.part.pos(_v) });
  }
}
const ARMS = [['l', -1, 1], ['r', 1, 5], ['c', 0, 9]];
