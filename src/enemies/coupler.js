// Coupler: a shunting tractor with a winch on its back. It keeps its distance, spins up the drum, throws a coupling hook down a marked line and hauls
// in whatever it catches: across a road with a wagon on it, if it can. The drum is the way in; a dash, cover in the chain's way or 60 damage there breaks it.
import { Vector3, Quaternion, Matrix4 } from 'three';
import { Spring, clamp, clamp01, damp, dampAngle, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Crawler } from './crawler.js'; import { Robot } from './robot.js'; import { pyr, look } from './ik.js'; import { force } from './parts.js'; import { crosses } from './roads.js';

const _v = new Vector3(), _w = new Vector3(), _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _s = new Vector3(1, 1, 1), UP = new Vector3(0, 1, 0);
const GAIT = { ids: ['fl', 'fr', 'bl', 'br'], phase: [0, 0.5, 0.75, 0.25], body: 'body', hip: 0.7, stride: (v) => clamp(0.6 + 0.3 * v, 0.6, 1.7), duty: 0.66, lift: 0.15, kick: 0.6, stepTime: 0.28, slack: 0.16, together: 1, bob: 0.02, lean: 0.8, lowDrop: 0.2, wag: 0.035, rock: 0.045, springK: 150, springC: 12 };
/** Height above its own feet of the fairlead, and above the player's feet of where the hook takes hold: a stack of sleepers is higher than both. */
const LEAD = 0.8, WAIST = 0.8, REEL = 26, NEAR = 2.6;

const KIT = { hurt: 'hook', tele: 'hook', chain: 'chain' };

export class Coupler extends Robot {
  build() {
    this.body = new Crawler(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.5 + 0.3 * k); const d = this.dist; if (d < 10) this.ctx.cameraRig.shake(0.03 * (1 - d / 10) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, air: false, tuck: 0, quat: null, nav: this.nav, low: 0 }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'hook'; this.cool = this.rng.range(0.3, 1); this.swingCd = 0; this.moveCd = 0; this.low = 0; this.wantLow = 0; this.spinV = 0; this.spinA = 0; this.gYaw = 0; this.gPitch = 0; this.tug = new Spring(120, 9); this.recoil = new Spring(110, 10); this.blindT = 0; this.final = null;
    /** Where the hook is: home, fly, hold (it has the player), reel, swing. pos and dir are platform-local. */ this.hk = { st: 'home', pos: new Vector3(), dir: new Vector3(0, 0, -1), far: 0, max: 0, t: 0 }; this.line = null; this.tele = null; this.chain = null; this.grip = null; this.drumHit = 0; this.why = null; this.cut = 0; this.leadK = 0.5; this.q = new Quaternion();
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), J = (i) => n(`tip_${i}`).position;
    return [{ node: n('drum'), type: 'box', c: [0, 0, 0], s: [0.62, 0.66, 0.66], zone: 'core', mult: 2.5 }, { node: n('head'), type: 'box', c: [0, 0.12, -0.12], s: [0.5, 0.52, 0.5], zone: 'body', mult: 0.7, surface: 'armor' }, { node: n('eye'), type: 'sphere', c: [-0.08, 0, 0.02], r: 0.13, zone: 'head', mult: 1.3 }, { node: n('body'), type: 'box', c: [0, 0.03, 0.06], s: [0.88, 0.36, 1.7], zone: 'body', mult: 0.7, surface: 'armor' }, { node: n('body'), type: 'box', c: [0, 0.38, -0.34], s: [1.04, 0.26, 0.62], zone: 'body', mult: 0.7, surface: 'armor' },
      ...GAIT.ids.map((i) => ({ node: n(`tibia_${i}`), type: 'capsule', c: [J(i).x / 2, -0.47, J(i).z / 2], r: 0.13, h: 1.0, zone: 'limb', mult: 0.5, surface: 'armor' }))];
  }
  /** Height of the fairlead over its feet, and what the hook goes by. The diver has its own (diver.js). */
  get lead() { return LEAD; }
  get kit() { return KIT; }
  /** Where a player on the chain is dragged to. */
  pull(out) { return this.fireFrom(out); }
  tell() {}
  mid() { return 0.82 - this.low * 0.12; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + this.lead, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.face; }
  turnRate() { return this.st === 'wind' ? 2.6 : this.st === 'drag' ? 1.2 : this.st === 'swing' ? (this.stT > this.windT * 0.6 ? 0.2 : 2) : this.def.turn; }
  /** Is the hook on its hook, so to speak? */
  get stowed() { return this.hk.st === 'home'; }
  /** The point the chain runs out of. */
  mouth(out) { return out.setFromMatrixPosition(this.rig.node('muzzle').matrixWorld); }
  /** The part of the player it aims at, platform space. */
  waist(out) { return out.copy(this.T.feet).setY(this.T.feet.y + WAIST); }
  /** Is there a clear line for the chain, low over the ballast? */
  open() { this.fireFrom(_a); return this.sys.sight.clear(_a, _b.copy(this.sys.player.pos).setY(this.sys.player.pos.y + WAIST), true); }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, K = this.def.hook, S = this.def.swing, off = Math.abs(wrapPi(this.bearing - this.yaw)), P = this.ctx.player; this.cool -= dt; this.swingCd -= dt; this.moveCd -= dt; this.low = damp(this.low, this.sys.load(this, 1) ? 1.4 : this.wantLow, 6, dt); if (!this.aware) { this.face = null; this.wantLow = 0.7; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    const level = Math.abs(T.feet.y - this.pos.y) < 1.3;
    switch (this.st) {
      case 'idle': this.set('stalk'); break;
      case 'stalk': { // walk to where it can see along the ground, with a road in between if possible
        this.wantLow = 0; const clear = this.canSee && this.open(); this.blindT = clear ? 0 : this.blindT + dt; this.face = this.dist < 14 || !this.going ? this.bearing : this.vel.lengthSq() > 0.2 ? Math.atan2(-this.vel.x, -this.vel.z) : this.face;
        if (this.dist < S.range - 0.3 && level && off < 0.9 && this.swingCd <= 0 && this.stowed && this.canSee && D.ask(this, 'hook')) { this.swing(S); break; }
        const free = this.sys.player.alive && P.tether && !P.tethered && !P.mounted && this.sys.hookFree <= this.ctx.time.now; if (free && clear && this.stowed && this.dist > K.min && this.dist < K.max && this.cool <= 0 && off < 0.5 && D.ask(this, 'hook')) { this.wind(K); break; }
        if (this.dist < K.min && level) { if (this.moveCd <= 0 || !this.going) { this.moveCd = 0.5; if (this.sys.reach(this, T.feet, 3)) this.go(T.feet.x, T.feet.y, T.feet.z, this.def.run); } this.speed = this.going ? this.def.run : 0; if (this.dist < 1.9) this.halt(); break; }
        if (this.moveCd <= 0 && !this.going) { this.moveCd = r.range(1.2, 2); if (this.blindT > 0.5 || this.dist > K.max - 3 || this.dist < K.min + 1 || r.chance(0.35)) this.relocate(); } this.speed = this.going ? (this.blindT > 0.8 ? this.def.run : this.def.walk) : 0; break; }
      case 'wind': { // the drum spins up; the line on the ground follows the player until the last quarter of a second
        this.wantLow = 1; this.speed = 0; if (this.stT < this.windT - K.lock) { this.face = this.bearing; if (!this.canSee && this.lostT > 0.35) { this.letGo('blind'); this.cool = 0.8; this.set('stalk'); break; } this.aimLine(); } if (this.stT >= this.windT) this.cast(K); break; }
      case 'fly': this.speed = 0; this.wantLow = 0.8; break;
      case 'drag': { // hauling in
        this.wantLow = 1.1; this.speed = 0; this.face = this.bearing; if (this.dist < NEAR) { this.letGo('reeled'); this.swingCd = 0; if (off < 1.1 && level) { D.held.set(this, 'hook'); this.swing(S); } else this.set('stalk'); break; }
        if ((this.cut += dt) > 0.1) { this.cut = 0; if (!this.open()) { this.snap('cut'); break; } } this.pullT += dt; if (this.pullT > 0.7) { if (this.pullD - this.dist < 0.7) { this.snap('snag'); break; } this.pullT = 0; this.pullD = this.dist; } break; }
      case 'reel': this.speed = 0; this.wantLow = 0.4; this.face = this.bearing; if (this.stowed && this.stT > 0.5) { D.release(this); this.set('stalk'); this.moveCd = 0; } break;
      case 'swing': { this.speed = 0; this.wantLow = 0.6; if (this.stT < this.windT * 0.6) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; this.sys.sound('melee_swing', { node: this.root, rate: 0.55, volume: 1.4 }); if (this.sys.strike(this, { range: S.range, arc: 1.25, amount: S.damage, knock: S.knock ?? 7.5, up: 2.6, weapon: this.kit.hurt })) this.ctx.cameraRig.shake(0.4); } if (this.stT > this.windT + 0.75) { this.hk.st = 'reel'; this.stopChain(); D.release(this); this.swingCd = r.range(1.2, 2) / tempo; this.set('stalk'); } break; }
    }
  }
  /** Somewhere 10 to 18 metres away that sees the player's knees, best of all across a road, and better still one that is about to be used. */
  relocate() {
    const T = this.T, N = this.nav, c = this.cls, n0 = N.nearest(c, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; const comp = N.comp[c][n0], hot = new Set(this.sys.hazards.lanes(this.platform).segs.map((s) => s.id)); let best = -1, bs = -1e9;
    for (let i = 0; i < 28; i++) { const n = N.random(c, this.rng, comp); if (n < 0) break; if (N.cost[n] > 2) continue; N.nodePos(n, _v); const d = Math.hypot(_v.x - T.feet.x, _v.z - T.feet.z), w = Math.hypot(_v.x - this.pos.x, _v.z - this.pos.z); if (d < this.def.hook.min + 1 || d > this.def.hook.max - 2 || w > 20) continue; const t = clamp(((T.feet.x - this.pos.x) * (_v.x - this.pos.x) + (T.feet.z - this.pos.z) * (_v.z - this.pos.z)) / (w * w || 1), 0, 1), px = this.pos.x + (_v.x - this.pos.x) * t - T.feet.x, pz = this.pos.z + (_v.z - this.pos.z) * t - T.feet.z;
      let s = -w * 0.28 - Math.abs(d - 14) * 0.25 + this.rng.range(0, 1.5) - (Math.hypot(px, pz) < 3 ? 6 : 0); if (N.sees(_v.x, _v.y + LEAD, _v.z, T.feet.x, T.feet.y + WAIST, T.feet.z, true)) s += 5; const x = crosses(this.platform, _v.x, _v.z, T.feet.x, T.feet.z, hot); if (x) s += hot.has(x) ? 5 : 2.5; if (s > bs) { bs = s; best = n; } }
    if (best >= 0) { N.nodePos(best, _v); this.go(_v.x, _v.y, _v.z, this.def.walk); }
  }

  // ── the hook
  wind(K) { this.halt(); this.set('wind'); this.leadK = this.rng.range(0.15, 1.05); this.windT = K.time / Math.sqrt(Math.min(1.25, this.ctx.difficulty.tempo)); this.eyeBoost = 1.4; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: this.kit.tele, time: this.windT }); this.tele = this.sys.fx('telegraph_strip', { ...this._ground(), width: 0.5, time: this.windT, platform: this.platform }); this.aimLine(); }
  /** Ends of the marked line on the floor (a little ahead of someone who runs, more or less, so running on in a straight line is not safe; turning when it stops moving is), up to the first thing that would stop the hook. */
  _ground() { const T = this.T, K = this.def.hook, v = this.platform.dirToLocal(this.sys.player.vel, _v).multiplyScalar(Math.min(this.sys.player.speed, 7) * this.leadK * (K.lock + this.dist / K.speed)), dx = T.feet.x + v.x - this.pos.x, dz = T.feet.z + v.z - this.pos.z, d = Math.hypot(dx, dz) || 1, l = this.def.hook.max; this.hk.dir.set(dx / d, (T.feet.y + WAIST - this.pos.y - this.lead) / d, dz / d).normalize(); const o = this.fireFrom(_a), h = this.ctx.physics.raycast(o, this.platform.dirToWorld(this.hk.dir, _d), l, {}), L = h ? Math.max(1.5, h.distance) : l; return { from: this.platform.toWorld(_v.set(this.pos.x + (dx / d) * 1.1, this.pos.y, this.pos.z + (dz / d) * 1.1), new Vector3()), to: this.platform.toWorld(_v.set(this.pos.x + (dx / d) * L, this.pos.y, this.pos.z + (dz / d) * L), new Vector3()) }; }
  aimLine() { this.tele?.set(this._ground()); }
  cast(K) {
    const h = this.hk; this.mouth(_a); this.fireFrom(_b); if (!this.sys.sight.clear(_b, _a, true)) _a.copy(_b); this.platform.toLocal(_a, h.pos); this.tell('throw'); h.st = 'fly'; h.far = 0; h.max = K.max + 1; this.set('fly'); this.tele?.stop?.(); this.tele = null; this.rig.cull(false); this.chain ??= this.sys.fx(this.kit.chain, { node: this.rig.node('muzzle'), to: this.rig.node('shackle'), sag: 0.12, platform: this.platform }); const dir = this.platform.dirToWorld(h.dir, new Vector3()); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: this.type, muzzle: _a.clone(), dir }); this.recoil.kick(5); this.body.hs.kick(-0.9);
  }
  /** One tick of the hook's flight: the player, then whatever is in the way. */
  _fly(dt) {
    const h = this.hk, K = this.def.hook, p = this.sys.player, step = K.speed * dt; this.platform.toWorld(h.pos, _a); this.platform.dirToWorld(h.dir, _d); const w = this.ctx.physics.raycast(_a, _d, step + 0.15, {}); let len = w ? Math.min(step, w.distance) : step;
    if (p.alive && !this.ctx.player.tethered) { // closest approach to the upright line through the player
      const dx = p.pos.x - _a.x, dz = p.pos.z - _a.z, hd = Math.hypot(_d.x, _d.z) || 1, s = clamp((dx * _d.x + dz * _d.z) / (hd * hd), 0, len), ex = dx - _d.x * s, ez = dz - _d.z * s, y = _a.y + _d.y * s - p.pos.y, tall = p.sliding ? 0.95 : this.ctx.player.body.height ?? 1.8; if (Math.hypot(ex, ez) < 0.35 + K.radius && y > -0.1 && y < tall + 0.1) { if (p.dashing || (this.ctx.player.invuln ?? 0) > 0) this.missed = true; else return this.caught(); } }
    h.far += len; h.pos.addScaledVector(h.dir, len); if (w && w.distance <= step + 0.15) { this.sys.fx('hook_impact', { pos: w.point.clone(), normal: w.normal.clone(), platform: this.platform }); this.sys.sound('imp_metal', { pos: w.point.clone(), volume: 1.2, rate: 0.7 }); this.ctx.cameraRig.shake(0.12, { pos: w.point, radius: 14 }); this.reelIn(); } else if (h.far >= h.max) this.reelIn();
  }
  reelIn() { if (this.stowed) return; this.hk.st = 'reel'; this.tug.kick(4); if (this.st === 'fly' || this.st === 'drag') { this.set('reel'); this.cool = this.rng.range(...this.def.hook.rest) / this.ctx.difficulty.tempo; } }
  caught() {
    const K = this.def.hook, dir = this.platform.dirToWorld(this.hk.dir, new Vector3()); this.hk.st = 'hold'; this.sys.hitPlayer(this, K.damage, dir, this.kit.hurt, 'melee'); if (!this.sys.player.alive || this.ctx.player.alive === false) return this.reelIn(); this.ctx.cameraRig.shake(0.35);
    const grip = (this.grip = this.ctx.player.tether({ from: (o) => this.pull(o), speed: K.drag, seconds: K.seconds, by: this, onBreak: (why) => { if (this.grip === grip || !this.grip || !grip) this._broke(why); } })); this.set('drag'); this.tell('haul'); this.chain?.set?.({ sag: 0 }); this.drumHit = 0; this.cut = 0; this.pullT = 0; this.pullD = this.dist;
  }
  /** The player tore loose, or time ran out. */
  _broke(why) { this.grip = null; if (this.st !== 'drag' && this.hk.st !== 'hold') return; this._after(why); if (why === 'dash') this._crack(); else this.reelIn(); }
  /** The chain parts: a crack, slack, and it sits back on its haunches. */
  snap(why) { const g = this.grip; this.grip = null; this._after(why); g?.release(why); this._crack(); if (why === 'drum') this.stagger(1.5); }
  _crack() { this.tell('snap'); this.chain?.snap?.(); this.stopChain(); this.platform.toWorld(this.hk.pos, _w); this.sys.fx('sparks', { pos: _w.clone(), normal: UP.clone(), scale: 1.2, platform: this.platform }); this.recoil.kick(7); this.body.fl.kick(3, 0, 0); this.reelIn(); this.hk.st = 'lost'; this.hk.t = 0; this.cool = Math.max(this.cool, 1.8); }
  _after(why) { this.why = why; this.sys.hookFree = this.ctx.time.now + this.def.hook.free; }
  /** Stop whatever the winch is doing without any drama. */
  letGo(why) { this.tele?.stop?.(); this.tele = null; if (this.grip) { this.grip.release(); this.grip = null; this._after(why); } if (!this.stowed && this.hk.st !== 'lost') this.hk.st = 'reel'; this.sys.director.release(this); }
  swing(S) { this.halt(); this.set('swing'); this.struck = false; this.windT = S.time / Math.sqrt(Math.min(1.2, this.ctx.difficulty.tempo)); this.hk.st = 'swing'; this.rig.cull(false); this.chain ??= this.sys.fx(this.kit.chain, { node: this.rig.node('muzzle'), to: this.rig.node('shackle'), sag: 0.02, platform: this.platform }); this.eyeBoost = 1.6; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'melee', time: this.windT }); }
  stopChain() { this.chain?.stop?.(); this.chain = null; }
  /** Moves the hook and puts its joint there. Runs after the skeleton has been posed. */
  late(dt) {
    const h = this.hk, n = this.rig.node('hook'), k = this.rig.look; if (k) k.core = this.farGlow * (1.4 + 7 * clamp01(Math.abs(this.spinV) / 30) + (this.st === 'drag' ? 3 + 2 * Math.sin(this.t * 26) : 0)); if (h.st === 'home') return; if (h.st === 'fly') this._fly(dt);
    this.mouth(_a); this.platform.toLocal(_a, _w); if (h.st === 'hold') { this.waist(_v); _d.subVectors(_v, _w); const l = _d.length() || 1; h.dir.copy(_d).multiplyScalar(1 / l); h.pos.copy(_v).addScaledVector(h.dir, -0.38); }
    if (h.st === 'reel') { _d.subVectors(_w, h.pos); const l = _d.length(), s = REEL * dt; if (l <= s + 0.05) { h.st = 'home'; this.stopChain(); this.recoil.kick(-3); this.rig.cull(true); return; } h.pos.addScaledVector(_d, s / l); const f = this.nav.floor(h.pos.x, h.pos.z, h.pos.y, 0.5, 3); if (f === f && l > 3) h.pos.y = damp(h.pos.y, f + 0.12, 5, dt); }
    if (h.st === 'lost') { const f = this.nav.floor(h.pos.x, h.pos.z, h.pos.y, 0.5, 4); if (f === f) h.pos.y = Math.max(f + 0.08, h.pos.y - 5 * dt); if ((h.t += dt) > 1.1) { h.st = 'home'; this.recoil.kick(-3); this.rig.cull(true); return; } } // a broken chain leaves it where it falls; the drum has another
    if (h.st === 'swing') { const u = this.stT / this.windT, a = this.yaw + (u < 1 ? -1.9 * smoothstep(0, 0.7, u) : -1.9 + 3.9 * smoothstep(1, 1.28, u)) , R = 0.5 + 1.5 * smoothstep(0.1, 1.05, u) * (1 - smoothstep(1.5, 2.2, u)), y = u < 1 ? 0.25 + 0.5 * u : 0.15; h.pos.set(this.pos.x - Math.sin(a) * (R + 0.9), this.pos.y + LEAD + y, this.pos.z - Math.cos(a) * (R + 0.9)); }
    if (h.st === 'lost') _d.copy(h.dir).setY(0); else _d.subVectors(h.pos, _w); if (_d.lengthSq() < 1e-4) _d.copy(h.dir); this.q.slerp(look(_d.normalize(), UP, _q), h.st === 'fly' ? 1 : 1 - Math.exp(-18 * dt)); _m.compose(h.pos, this.q, _s); n.matrixWorld.multiplyMatrices(this.platform.matrix, _m); const s = this.rig.node('shackle'); s.matrixWorld.multiplyMatrices(n.matrixWorld, s.matrix);
  }

  // ── losing it
  cancel() { const had = !!this.grip; if (had) this.why = 'stagger'; this.letGo('stagger'); if (had) this._crack(); if (this.st !== 'idle') this.set('stalk'); this.cool = Math.max(this.cool, 1.2); }
  blocked() { this.moveCd = 0.5; } flushed() { if (this.st === 'wind') { this.letGo('road'); this.set('stalk'); this.cool = 0.8; } }
  onAware() { this.eyeBoost = 1.3; this.recoil.kick(3); }
  cleanup() { this.letGo('dead'); this.stopChain(); if (!this.stowed && this.mode !== 'wait' && this.root.parent) this.sys.wrecks.add(this, { only: ['hook'], breaks: ['hook'], limp: true }); this.hk.st = 'home'; }
  flinch(dir, a, info) {
    this.body.hit(dir, clamp(a / 60, 0.15, 1.3) * force(info)); this.recoil.kick(a * 0.02); if (info.zone === 'core') { this.eyeBoost = Math.max(this.eyeBoost, 0.6); if (this.st === 'drag' && (this.drumHit += a) >= this.def.hook.snap) return this.snap('drum'); } if (a > 90 || info.type === 'explosive' || info.weapon === 'longbow') this.stagger(clamp(0.4 + a / 220, 0.5, 1.3));
  }
  deathDelay(i) { this.final = i.zone === 'core' ? 'drum' : 'fold'; if (i.type === 'explosive') return 0; const n = this.rig.node('drum'); this.jet = this.sys.fx('spark_shower', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), normal: UP.clone(), life: 0.8, scale: this.final === 'drum' ? 1.3 : 0.7, platform: this.platform }); if (this.final === 'drum') this.spinV = 90; return this.final === 'drum' ? 0.7 : this.rng.range(0.5, 0.8); }
  collapse() { this.jet?.stop?.(); this.jet = null; if (this.final === 'drum' && this.info?.weapon !== 'wagon') { const n = this.rig.node('drum'), p = new Vector3().setFromMatrixPosition(n.matrixWorld); this.plates.say(p.clone(), UP.clone(), 1.7); this.sys.sound('coupler_chain_break', { pos: p, volume: 1.3, rate: 0.8 }); this.ctx.cameraRig.shake(0.3, { pos: p, radius: 20 }); } super.collapse(); }
  /** The drum tears out of its bearings and bounds away; otherwise the legs give and it drops on its belly. */
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['cowl_l', 'cowl_r', 'tibia_fl', 'tibia_br', 'femur_fr', 'head']).slice(0, r.int(1, 3)); o.stiff = 0.35; o.topple = null; if (this.final === 'drum') { o.breaks.push('drum'); const p = this.platform.toLocal(_v.setFromMatrixPosition(this.rig.node('drum').matrixWorld), new Vector3()); const a = r.range(0, 6.28); o.impulse = { at: p, dir: new Vector3(Math.sin(a) * 0.5, 0.85, Math.cos(a) * 0.5).normalize(), k: 700 }; } } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (this.pos.y > this.floorY) { this.vy -= 24 * dt; this.pos.y = Math.max(this.floorY, this.pos.y + this.vy * dt); if (this.pos.y === this.floorY) { this.vy = 0; this.body.land(this._sync(), 1.1); this.sys.impact(this, 1); this.low = 1.6; this.stT = 0; } return false; } this.low = damp(this.low, 0.1, 5, dt); return this.stT > 0.7; }
  landed() { this.body.land(this._sync(), 0.9); this.sys.impact(this, 0.8); this.low = 1.3; }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, n = (x) => this.rig.node(x), live = this.alive, st = live ? this.st : '', dying = this.mode === 'dying'; B.clearPose(); b.air = this.airborne || (this.mode === 'intro' && (this.intr === 'climb' || this.pos.y > this.floorY)); b.tuck = b.air ? 0.4 : 0; const rc = this.recoil.update(dt), tg = this.tug.update(dt); p.z += rc * 0.012 + tg * 0.01; p.pitch += rc * 0.012;
    if (st === 'wind') { const u = clamp01(this.stT / this.windT); p.z += 0.12 * u; p.pitch += 0.07 * u; p.x += Math.sin(this.t * 61) * 0.007 * u; p.roll += Math.sin(this.t * 53) * 0.008 * u; } if (st === 'drag') { p.z += 0.14 + 0.03 * Math.sin(this.t * 9); p.pitch += 0.1 + noise1(this.t * 8, 3) * 0.03; p.roll += noise1(this.t * 7, 4) * 0.05; } if (st === 'swing') { const u = this.stT / this.windT; p.yaw += u < 1 ? -0.32 * smoothstep(0, 0.8, u) : -0.32 + 0.75 * smoothstep(1, 1.25, u) - 0.43 * smoothstep(1.5, 2.2, u); p.roll += u < 1 ? 0.12 * u : -0.1 * (1 - smoothstep(1.3, 2, u)); }
    if (this.stun > 0 && live) { p.pitch = -0.1; p.roll += noise1(this.t * 6, 2) * 0.12; } if (dying) { this.low = damp(this.low, 2.4, this.final === 'drum' ? 2 : 4, dt); p.roll += noise1(this.t * 13, 3) * 0.12; p.pitch += noise1(this.t * 11, 4) * 0.08; } b.low = this.low; B.update(dt, b); B.finish(b);
    // The fairlead looks where the chain goes.
    const out = !this.stowed && this.hk.st !== 'swing', know = this.aware && this.lostT < 8, at = out ? this.hk.pos : this.canSee ? this.T.chest : this.last, tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = out || know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.5, this.id) * 0.5, pt = out || know ? Math.atan2(at.y - this.pos.y - LEAD, Math.max(1, Math.hypot(tx, tz))) : -0.1; this.gYaw = dampAngle(this.gYaw, clamp(yw, -0.75, 0.75), 11, dt); this.gPitch = damp(this.gPitch, clamp(pt, -0.35, 0.35), 10, dt); if (live) { _q.copy(B.Q).conjugate(); pyr(this.gPitch + rc * 0.02, this.gYaw + (st === 'swing' ? -p.yaw : 0), 0, n('head').quaternion).premultiply(_q); } else pyr(damp(0, -0.4, 1, dt) - 0.25, this.gYaw, 0, n('head').quaternion);
    const want = st === 'wind' ? 46 * clamp01(this.stT / 0.4) : this.hk.st === 'fly' ? -70 : this.hk.st === 'hold' ? 24 : this.hk.st === 'reel' ? 60 : dying ? (this.final === 'drum' ? 90 : 0) : 0; this.spinV = damp(this.spinV, want, want ? 9 : 3, dt); this.spinA = (this.spinA + this.spinV * dt) % (Math.PI * 2); pyr(this.spinA, 0, 0, n('drum').quaternion);
  }
}
