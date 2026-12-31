// Brass hand: a deckhand cast in brass. No coil moves it and no shot comes round a corner to it, so it has to be hit straight, and it likes to stand where a bend would have helped. It fights as a drudge does, from cover, with a rivet gun, three at a time and always announced; it goes up and down ladders.
// Whoever walks on plating gets a marlinspike from it: that is what it knows about people on walls.
import { Vector3, Quaternion } from 'three';
import { clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Drudge } from './drudge.js'; import { pyr, keys } from './ik.js';

const _v = new Vector3(), _w = new Vector3(), _h = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion();
const GAIT = { hip: 0.965, crouchDrop: 0.46, stride: (v) => clamp(0.6 + 0.35 * v, 0.68, 2.3), duty: [0.64, 0.44], lift: 0.12, bob: 0.024, sway: 0.06, twist: 0.15, walk: 1.7, run: 4.6, kick: 0.9, hunch: 0.08, crouchHunch: 0.75, toeOut: 0.17, stepTime: 0.32, headMax: 1.3 };
/** From the marker of a ladder to its rungs; two of them on; how far below the head of a ladder somebody hangs who begins to climb down, metres. */
const REACH = 0.38, STEP = 0.6, LEDGE = 1.05;

export class Brasshand extends Drudge {
  get gait() { return GAIT; }
  build() { super.build(); /** The ladder it is on: {r (Nav.rungs), up, st: 'go' | 'climb' | 'over', t, from, to (where it gets off)}. */ this.rung = null; this.spikeCd = this.rng.range(0.6, 1.6); this.windT = 0; this.rig.node('spike').scale.setScalar(0); this.wag = 0; this.wagV = 0; }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h, side) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.75, side, surface: 'brass' }); return [{ node: n('head'), type: 'sphere', c: [0, 0.1, -0.01], r: 0.17, zone: 'head', mult: 2, surface: 'brass' }, { node: n('chest'), type: 'box', c: [0, 0.16, 0], s: [0.5, 0.42, 0.4], zone: 'body', mult: 1, surface: 'brass' }, { node: n('pelvis'), type: 'box', c: [0, 0.02, 0], s: [0.36, 0.3, 0.3], zone: 'body', mult: 1, surface: 'brass' },
      ...[['l', -1], ['r', 1]].flatMap(([s, k]) => [limb(`upperarm_${s}`, [0.03 * k, -0.16, 0.03], 0.09, 0.42, s), limb(`forearm_${s}`, [0, -0.16, -0.05], 0.09, 0.42, s), limb(`thigh_${s}`, [0.01 * k, -0.2, -0.03], 0.11, 0.48), limb(`shin_${s}`, [0, -0.2, 0.03], 0.12, 0.54)])];
  }
  get aimKind() { return 'rivet'; } get openTime() { return this.def.rivets.time; } get encore() { return 0; }
  aimTime() { return this.def.rivets.time; }
  /** Three, whatever it is for. */
  fire(n, gap, wide) { super.fire(this.def.rivets.rounds, 0.13, Math.min(wide, 1.4)); }
  /** Covers.pick() asks: near a coil, where the player will try to shoot round the corner. */
  likes(s) { if (!this.nav.lodestar) return 0; let k = 0; for (const c of this.platform.def.coils) if (Math.hypot(s.x - c.at[0], s.y + 1 - c.at[1], s.z - c.at[2]) < 13) k = Math.max(k, this.ctx.physics.magnet.coil(this.platform.id, c.id)?.state === 'on' ? 3 : 1.4); return k; }

  // ── brain
  think(dt) {
    if (this.rung) { this.stT = 0; this.wantAim = false; this.face = null; return; } this.spikeCd -= dt; if (this.st === 'spike') return this._spike(dt); const S = this.def.spike, p = this.sys.player; if (p.plate && this.aware && this.react <= 0 && this.spikeCd <= 0 && !this.lost.l && !this.shots && this.canHit && this.st !== 'melee' && this.st !== 'flee' && this.st !== 'aim' && _v.subVectors(p.chest, this.centre(_w)).length() < S.range && this.sys.director.ask(this, 'spike')) { this.halt(); this.st = 'spike'; this.stT = 0; this.windT = S.time; this.eyeBoost = 1.3; const pos = this.centre(new Vector3()); this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'spike', time: this.windT, pos }); this._tell('warn', pos); return; }
    super.think(dt);
  }
  /** Somebody on another floor: shoot at them from here for a while, or go there, if there is a ladder. */
  decide() { const f = this.T.feet, n = this.nav; if (this.nav.lodestar && !this.astray && !this.lost.r && !this.sys.player.plate && Math.abs(f.y - this.pos.y) > 2.5 && this.sys.player.grounded && (this.bursts > 0 || this.rng.chance(0.5))) { const a = n.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5), b = n.nearest(this.cls, f.x, f.y, f.z, 2); if (a >= 0 && b >= 0 && n.comp[this.cls][a] === n.comp[this.cls][b]) { this.leave(); this.haste = 1; this.bursts = 0; this.again = 0; this.purpose = 'hunt'; this.go(f.x, f.y, f.z, this.def.run); return this.set('move'); } } super.decide(); }
  _tell(stage, pos) { this.ctx.events.emit('enemy:spike', { enemy: this, stage, pos: pos.clone() }); }
  /** Back behind its ear, and at the middle of whoever is on the wall. Who has come down in the first half of that is spared. */
  _spike(dt) {
    const S = this.def.spike; this.crouch = damp(this.crouch, 0, 10, dt); this.speed = 0; this.wantAim = false; this.face = this.bearing; if (!this.sys.player.plate && this.stT < this.windT * 0.5) { this.sys.director.release(this); this.spikeCd = 0.6; return this.set('decide'); }
    if (!this.thrown_ && this.stT >= this.windT) { this.thrown_ = true; const s = this.sys.fireAt(this, { muzzle: this.rig.node('spike'), kind: 'spike', speed: S.speed, damage: S.damage, spread: 0.8, lead: 0.85, weapon: 'spike', radius: 0.12 }); s.onHit = (hit, q) => this._lands(hit, q); this._tell('throw', s.pos); this.body.fl.kick(-1.5, 2, 0); } if (this.stT > this.windT + 0.4) { this.thrown_ = false; this.sys.director.release(this); this.spikeCd = this.rng.range(...S.rest) / this.ctx.difficulty.tempo; this.set(this.spot ? 'cover' : 'decide'); this.hold = 0.4; }
  }
  /** Whoever is hit while they stand on a wall does not go on standing there. */
  _lands(hit, q) { const P = this.ctx.player, me = hit?.target === P.target && hit.result?.dealt > 0; this._tell(me ? 'hit' : 'miss', q.pos); if (!me || !P.plate || !P.alive) return; _v.copy(P.up).multiplyScalar(this.def.spike.knock); if (_v.y < 0.6) _v.y += 0.6; P.knockback?.(_v); P.body.grounded = false; }

  // ── ladders
  get airborne() { return !!this.rung || super.airborne; }
  plan() { if (this.rung) { this.needPath = true; return; } super.plan(); }
  startHop(x, y, z) { const p = this.pos, r = this.nav.rungAt?.(p.x, p.y, p.z, x, y, z); if (!r) return super.startHop(x, y, z); this.shots = 0; this.vel.set(0, 0, 0); this.rung = { r, up: y > p.y, st: 'go', t: 0, from: p.clone(), to: new Vector3(x, y, z), y: p.y, wait: 0 }; }
  locomote(dt) { if (!this.rung) return super.locomote(dt); if (dt > 0) this._rungs(dt); }
  _rungs(dt) {
    const L = this.rung, r = L.r, p = this.pos, x = p.x, y = p.y, z = p.z, face = Math.atan2(-r.dx, -r.dz), v = this.def.rungs; L.t += dt; this.knock.set(0, 0, 0);
    if (L.st === 'go') { // to the foot of it, or over the edge at the head of it and round; one at a time
      if (this.sys.alive.some((o) => o !== this && o.rung?.r === r && o.rung.st !== 'go') && L.wait < 6) { L.wait += dt; L.t = 0; this.real.set(0, 0, 0); return; } const T = L.up ? Math.max(0.12, Math.hypot(r.x - L.from.x, r.z - L.from.z) / 2) : 0.6, u = clamp01(L.t / T), e = u * u * (3 - 2 * u); p.set(L.from.x + (r.x - L.from.x) * e, L.up ? L.from.y : L.from.y - LEDGE * smoothstep(0.35, 1, u) + 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.6)), L.from.z + (r.z - L.from.z) * e); this.yaw = wrapPi(this.yaw + wrapPi(face - this.yaw) * (1 - Math.exp(-11 * dt))); if (u >= 1) { L.st = 'climb'; L.t = 0; }
    } else if (this.stun > 0) { /* it holds on */ } else { this.yaw = wrapPi(this.yaw + wrapPi(face - this.yaw) * (1 - Math.exp(-14 * dt))); const k = Math.floor(p.y / 0.3); p.y += (L.up ? v : -v) * dt; if (Math.floor(p.y / 0.3) !== k) this.sys.step(this, p, 0.22); if (L.up && p.y >= r.y1 - LEDGE) { this.rung = null; super.startHop(L.to.x, L.to.y, L.to.z); this.hop.pre = 0; this.hop.T = 0.55; this.hop.h = 0.35; } else if (!L.up && p.y <= r.y0) { p.y = r.y0; this.rung = null; this.body.land(this.pose1(), 0.4); this.stuckAt.copy(p); } }
    this.real.set((p.x - x) / dt, 0, (p.z - z) / dt); this.vy = (p.y - y) / dt; this.vel.set(0, 0, 0); this.yawRate = 0;
  }
  /** A hard blow takes it off the ladder. */
  stagger(t) { const L = this.rung; if (L && L.st === 'climb' && t > 0.3 && this.nav.lodestar) { this.rung = null; this.sys.lodestar.fall(this, null); this.toss.v.set(-L.r.dx * 1.4, 0, -L.r.dz * 1.4); return; } super.stagger(t); }
  cancel() { this.thrown_ = false; super.cancel(); } landed() { super.landed(); this.needPath = this.going; }
  flushed() { if (this.st === 'spike') { this.sys.director.release(this); this.set('decide'); } }
  cleanup() { this.rung = null; }

  // ── body
  animate(dt) {
    super.animate(dt); const n = (x) => this.rig.node(x), live = this.alive; // two ribbons that lag behind the head
    const want = clamp(Math.hypot(this.real.x, this.real.z) * 0.16 + (this.airborne ? 0.4 : 0), 0, 1.1) + noise1(this.t * 1.7, this.id) * 0.16; this.wagV += ((want - this.wag) * 60 - this.wagV * 7) * dt; this.wag = clamp(this.wag + this.wagV * dt, -0.2, 1.4); if (!n('tally').userData.loose) pyr(-this.wag, 0, noise1(this.t * 2.3, this.id + 4) * 0.2, n('tally').quaternion);
    const t = this.stT, on = live && this.st === 'spike' && !this.thrown_ ? smoothstep(0.05, 0.22, t) : 0; n('spike').scale.setScalar(on > 0.02 ? on : 0);
  }
  arms(dt, mel, air) {
    if (this.rung && this.alive) return this._holds(dt); const B = this.body, s = this.alive && this.st === 'spike' ? this.stT / this.windT : -1; super.arms(dt, mel, air); if (s < 0 || B.arms.l.gone) return;
    // The free arm: down to the belt, back behind the ear with the point ahead, and over.
    const L = B.arms.l; _h.set(keys(s, [[0, -0.02], [0.22, 0.06], [0.6, -0.3], [0.92, -0.32], [1.06, 0.1], [1.5, 0.05]]), keys(s, [[0, -0.5], [0.22, -0.44], [0.6, 0.18], [0.92, 0.24], [1.06, 0], [1.5, -0.5]]), keys(s, [[0, -0.1], [0.22, -0.06], [0.6, 0.2], [0.92, 0.32], [1.06, -0.52], [1.5, -0.2]])).applyQuaternion(B.CQ).add(L.S); pyr(clamp(this.gazePitch, -1, 1.2) + keys(s, [[0, -1.2], [0.22, -1.2], [0.6, 0.12], [0.92, 0.2], [1.06, -0.5], [1.5, -1]]), clamp(this.gazeYaw, -0.8, 0.8), 0, _qa); _pole.set(-0.9, 0.1, 0.5).applyQuaternion(B.CQ); B.arm('l', _h, _qa, _pole);
  }
  /** On a ladder: a hand and the other foot at a time, on rungs that stay where they are. */
  _holds() {
    const B = this.body, L = this.rung, r = L.r, y = this.pos.y - r.y0, b = this.b, cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), at = clamp01(L.st === 'go' ? L.t * 3 - 1 : 1), on = (u) => { const k = Math.floor(u), f = u - k; return k + smoothstep(0.62, 1, f) - u; }; b.air = false; // how far a hold is from where it would be if it moved with the body: +0..1 step
    for (const [s, k, o] of [['l', -1, 0], ['r', 1, 0.5]]) {
      const m = B.arms[s], u = y / STEP + o, h = (on(u) + 1) * STEP; if (!m.gone) { _h.set(0.2 * k, 1.12 + h - (this.pos.y - B.y), -REACH + 0.02 + 0.09 * Math.sin(Math.PI * smoothstep(0.62, 1, u - Math.floor(u)))); if (s === 'r') _h.x += 0.02; _pole.set(k * 0.8, -0.6, 0.3); pyr(s === 'l' ? 0.1 : 1.15, 0, 0, _q); _w.copy(m.H); if (at < 1) _h.lerp(_v.set(0.32 * k, 0.95, -0.12), 1 - at); B.arm(s, _h, _q, _pole); }
      const l = B.legs[k < 0 ? 0 : 1], w = y / STEP + 0.5 - o, d = (on(w) + 1) * STEP - 0.04, lx = 0.13 * k, lz = -REACH + 0.17 + 0.12 * Math.sin(Math.PI * smoothstep(0.62, 1, w - Math.floor(w))), ly = at < 1 ? d * at : d; l.pos.set(b.x + lx * cy + lz * sy, this.pos.y + ly, b.z - lx * sy + lz * cy); l.planted = true; l.t = 0; l.yaw = l.fromYaw = l.toYaw = b.yaw; l.from.copy(l.pos); l.to.copy(l.pos);
    }
  }
}
