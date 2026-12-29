// Packer: the store's hand. It used to run blocks from the tip to the stacks, on a pair of runners a yard long with a spike between them to push off with, and on ice nothing else in the works comes near it: it goes round the player in long arcs, never stands still, and fires as it passes.
// Off the ice its runners bite nothing. Grit, salt or a hole in the right place, and it is a machine in tight shoes.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, lerp, noise1, smoothstep, wrapPi, TAU } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion();
const GAIT = { hip: 0.93, crouchDrop: 0.36, stride: (v) => clamp(0.3 + 0.2 * v, 0.34, 0.9), duty: [0.7, 0.6], lift: 0.09, bob: 0.02, sway: 0.09, twist: 0.1, walk: 2.2, run: 9, kick: 0.5, hunch: 0.14, crouchHunch: 0.7, toeOut: 0.05, stepTime: 0.24, headMax: 1.5 };
/** Ways it tries, away from the one it is going; metres it looks ahead; how hard it can brake for what it sees there. */
const TURNS = [0, 0.22, -0.22, 0.5, -0.5, 0.9, -0.9, 1.4, -1.4, 2.1, -2.1, 3.1], AHEAD = 7.5, BRAKE = 8;
const _opt = {};

/** A biped on skates: the torso is the biped's, the feet glide with it and push off one after the other. */
class Skater extends Biped {
  /** drive: how hard it pushes, 0 coasting .. 1; ph: where in the stroke; low: how deep it sits. */
  glide(dt, b, { ph, drive, af, ar }) {
    const vx = b.vx, vz = b.vz, yr = b.yawRate; b.vx = b.vz = b.yawRate = 0; this.moving = false; const p = this.pose; p.pitch -= clamp(af * 0.012, -0.2, 0.24); p.roll -= clamp(ar * 0.026, -0.42, 0.42); p.x += Math.cos(TAU * ph) * -0.07 * drive; this.torso(dt, b); b.vx = vx; b.vz = vz; b.yawRate = yr;
    const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw); for (const l of this.legs) { const u = (ph + (l.side > 0 ? 0.5 : 0)) % 1, push = u < 0.5 ? smoothstep(0.08, 0.5, u) : 1 - smoothstep(0.5, 0.94, u), up = u > 0.5 ? Math.sin(((u - 0.5) / 0.5) * Math.PI) : 0, x = l.home.x * 1.15 + l.side * 0.24 * push * drive, z = l.home.z - 0.08 + 0.4 * push * drive + l.side * 0.1 * (1 - drive); l.pos.set(b.x + x * cy + z * sy, b.y + 0.1 * up * drive, b.z - x * sy + z * cy); l.yaw = b.yaw - l.side * 0.42 * push * drive; l.planted = true; l.t = 0; l.lift = 0; l.from.copy(l.pos); l.to.copy(l.pos); l.fromYaw = l.toYaw = l.yaw; }
  }
}

export class Packer extends Robot {
  build() {
    this.body = new Skater(this.rig, GAIT, (l, k) => this.sys.step(this, l.pos, 0.2 + 0.25 * k)); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'rifle'; this.crouch = 0; this.wantCrouch = 0; this.cd = this.rng.range(0.5, 1.4); this.shots = 0; this.shotT = 0; this.aimT = 0; this.leadK = 0.8; this.side = this.rng.sign(); this.ring = this.rng.range(...this.def.ring); this.turnT = this.rng.range(5, 9); this.headT = 0; this.head = this.yaw; this.free = 2; this.pace = 0; this.homeT = 0; this.phase = 0; this.drive = 0; this.kickT = 0; this.spikeK = 0; this.af = 0; this.ar = 0; this.lvx = 0; this.lvz = 0; this.lx = this.pos.x; this.lz = this.pos.z; this.gazeYaw = 0; this.gazePitch = 0; this.aimW = 0; this.rec = new SpringV(260, 21); this.jolt = new Spring(130, 9); this.oGrip = this.rig.rest('hand_ik').clone().sub(this.rig.rest('hand_r')); this.final = null; this.onRun = false; /** Seconds it has been somewhere it cannot see the player from. */ this.blindT = 0;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.7 });
    return [{ node: n('head'), type: 'sphere', c: [0, 0.08, -0.03], r: 0.16, zone: 'head', mult: 2 }, { node: n('chest'), type: 'box', c: [0, 0.16, 0.02], s: [0.44, 0.46, 0.36], zone: 'body', mult: 1 }, { node: n('pelvis'), type: 'box', c: [0, -0.02, 0], s: [0.34, 0.32, 0.3], zone: 'body', mult: 1 },
      limb('upperarm_l', [-0.03, -0.14, 0.03], 0.085, 0.38), limb('forearm_l', [0, -0.14, -0.06], 0.085, 0.4), limb('upperarm_r', [0.03, -0.14, 0.03], 0.085, 0.38), limb('forearm_r', [0, -0.13, -0.06], 0.085, 0.38), ...['l', 'r'].flatMap((s) => [limb(`thigh_${s}`, [0, -0.19, -0.05], 0.1, 0.46), limb(`shin_${s}`, [0, -0.18, 0.05], 0.09, 0.44), { node: n(`foot_${s}`), type: 'box', c: [0, -0.08, -0.04], s: [0.14, 0.18, 1.1], zone: 'limb', mult: 0.7 }])];
  }
  mid() { return 0.95 - this.crouch * 0.22; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.36 - this.crouch * 0.24, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  /** It would rather go the long way round on ice than straight over stone. */
  get route() { const N = this.nav; if (!N.works) return this.def.route; _opt.bias = this.bias_ ??= (n) => (N.icy[n] ? -0.45 : 1.6); _opt.leap = 30; return _opt; }

  // ── brain
  think(dt) {
    const D = this.sys.director, r = this.rng, B = this.def.burst, tempo = this.ctx.difficulty.tempo; this.cd -= dt; this.turnT -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 8, dt); if (this.st === 'idle' && this.aware) this.set('run'); if (!this.aware) { this.face = null; this.wantCrouch = 0.25; if (!this.onIce && !this.going && this.stT > 3) { this.stT = 0; this._stroll(); } return; } if (this.react > 0) this.react -= dt;
    this.blindT = this.canHit ? 0 : this.blindT + dt; this.wantCrouch = this.onIce ? 0.55 + (this.st === 'aim' ? 0.2 : 0) : 0.12; if (this.turnT <= 0) { this.turnT = r.range(5, 10); this.side *= -1; this.ring = r.range(...this.def.ring); }
    switch (this.st) {
      case 'aim': if (!this.canHit && this.stT > 0.15 && this.lostT > 0.3) { this._rest(0.4); break; } if (this.stT >= this.aimT) { this.set('burst'); this.shots = B.rounds; this.shotT = 0; this.leadK = r.range(0.45, 1.05); } break;
      case 'burst': if (this.shots <= 0 && this.shotT <= 0) this._rest(); break;
      default: this.st = 'run'; if (this.react <= 0 && this.canHit && this.cd <= 0 && this.dist < B.range && this.seeT > 0.15 && Math.abs(wrapPi(this.bearing - this.yaw)) < 1.9 && D.ask(this, 'rifle')) { this.set('aim'); this.aimT = B.aim / Math.sqrt(Math.min(1.25, tempo)); this.eyeBoost = 1; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'aim', time: this.aimT }); }
    }
    this.face = this.onIce ? null : this.canSee ? this.bearing : null; if (this.onIce) { if (this.blindT > 5 && !this.cross) this._cross(); } else this._ashore(dt); if (this.cross) this._crossing(dt);
  }
  _rest(t = this.rng.range(...this.def.burst.rest)) { this.sys.director.release(this); this.cd = t / this.ctx.difficulty.tempo; this.shots = 0; this.set('run'); }
  /** Off the ice: back to the nearest of it. Where there is none it shuffles about like anybody else. */
  _ashore(dt) {
    this.speed = this.def.dry.speed; if (this.cross) return; if ((this.homeT -= dt) > 0) return; this.homeT = this.rng.range(1.2, 1.8); const n = this._ice(this.pos.x, this.pos.z); if (n >= 0) { this.nav.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, this.def.dry.speed); return; }
    if (this.going) return; if (this.dist > 12 && this.sys.reach(this, this.T.feet, 3)) return this.go(this.T.feet.x, this.T.feet.y, this.T.feet.z, this.def.dry.speed); this._stroll();
  }
  _stroll() { const N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5), n = N.nearest(this.cls, this.pos.x + this.rng.range(-3, 3), this.pos.y, this.pos.z + this.rng.range(-3, 3), 1.2, n0 >= 0 ? N.comp[this.cls][n0] : 0); if (n >= 0 && N.cost[n] < 3) { N.nodePos(n, _v); this.go(_v.x, _v.y, _v.z, this.def.dry.speed * 0.8); } }
  /** The nearest cell of ice to a point that it can get to and has room round it, or -1. far: only what lies at least so far from where it is. */
  _ice(x, z, far = 0) {
    const N = this.nav, k = this.cls; if (!N.works) return -1; const n0 = N.nearest(k, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return -1; const comp = N.comp[k][n0], L = N.iceList && N.iceBuilt === N.built ? N.iceList : ((N.iceBuilt = N.built), (N.iceList = Int32Array.from({ length: N.N }, (_, i) => i).filter((i) => N.icy[i]))); let best = -1, bs = 1e9;
    for (let i = this.rng.int(0, 2); i < L.length; i += 3) { const n = L[i]; if (!N.pass[k][n] || N.comp[k][n] !== comp || N.tight[k][n]) continue; N.nodePos(n, _w); const s = Math.hypot(_w.x - x, _w.z - z) + Math.abs(_w.y - this.pos.y) * 2; if (s >= bs || (far && Math.hypot(_w.x - this.pos.x, _w.z - this.pos.z) < far) || this.sys.works.bad(this.platform, _w.x, _w.z)) continue; bs = s; best = n; } return best;
  }
  /** It has gone round for a while without seeing anybody: over to the ice that is nearest to them, on foot if it has to. */
  _cross() { this.blindT = 0; const T = this.T.feet, n = this._ice(T.x, T.z, 4); if (n < 0) return; this.nav.nodePos(n, _v); if (Math.hypot(_v.x - T.x, _v.z - T.z) > Math.hypot(this.pos.x - T.x, this.pos.z - T.z) - 2) return; this.cross = { x: _v.x, z: _v.z, t: 0 }; this.go(_v.x, _v.y, _v.z, 6); }
  _crossing(dt) { const c = this.cross; c.t += dt; this.speed = this.onIce ? 6 : this.def.dry.speed; if (Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < 1 || (this.onIce && this.canHit && this.stT > 0.3) || c.t > 14 || (!this.going && !this.needPath)) { this.cross = null; this.halt(); } }

  // ── on the ice
  /** Metres of ice ahead that will carry it, up to `max`. */
  _run(a, max) { const N = this.nav, k = this.cls, sx = -Math.sin(a), sz = -Math.cos(a); let y = this.pos.y; for (let d = 0.5; d <= max; d += 0.5) { const x = this.pos.x + sx * d, z = this.pos.z + sz * d, n = N.node(x, y, z, 0.3); if (n < 0 || !N.pass[k][n] || !N.icy[n] || this.sys.works.bad(this.platform, x, z, 0.5) || this._salted(x, z, N.y[n])) return d - 0.5; y = N.y[n]; } return max; }
  _salted(x, z, y) { for (const g of this.ctx.physics.ice.grit) if (g.platform === this.platform && Math.abs(g.y - y) < 0.5 && (g.x - x) ** 2 + (g.z - z) ** 2 < (g.r + 0.3) ** 2) return true; return false; }
  /** Which way to go on: round the player at its distance, or where there is the most room. */
  _choose() {
    const T = this.T.feet, p = this.pos, dx = p.x - T.x, dz = p.z - T.z, d = Math.hypot(dx, dz) || 1, sp = Math.hypot(this.vel.x, this.vel.z), h = sp > 0.8 ? Math.atan2(-this.vel.x, -this.vel.z) : this.head, know = this.aware, k = clamp((d - this.ring) / 3.5, -1.2, 1.6), rx = -dx / d, rz = -dz / d, wx = know ? -rz * this.side + rx * k : -Math.sin(h), wz = know ? rx * this.side + rz * k : -Math.cos(h), want = Math.atan2(-wx, -wz); let bs = -1e9, best = h, free = 0;
    for (const t of TURNS) { const a = h + t, f = this._run(a, AHEAD); let s = Math.cos(a - want) * 1.1 + (Math.min(f, 6) / 6) * 1.7 - Math.abs(t) * (0.12 + sp * 0.045); if (f < 1) s -= 3; if (f < (sp * sp) / (2 * BRAKE)) s -= 0.8; if (s > bs) { bs = s; best = a; free = f; } } this.head = best; this.free = free; if (know && Math.cos(best - want) < -0.2 && this.turnT > 1.2) this.turnT = Math.min(this.turnT, 1.2);
  }
  steer(out, dt) {
    this.onRun = false; if (this.mode !== 'live' || !this.alive || !this.nav.works || !this.onIce || this.cross || this.stun > 0 || !(dt > 0)) return; if (this.going) this.halt(); this.onRun = true; if ((this.headT -= dt) <= 0) { this.headT = 0.09; this._choose(); } const top = this.aware ? this.def.run : 2.4, v = Math.min(top, Math.sqrt(2 * BRAKE * Math.max(0, this.free - 0.4)) + 0.5); this.pace = v; out.set(-Math.sin(this.head) * v, 0, -Math.cos(this.head) * v);
  }
  heading() { if (!this.onRun) return this.face ?? (this.vel.lengthSq() > 0.2 ? Math.atan2(-this.vel.x, -this.vel.z) : null); const h = Math.atan2(-this.vel.x, -this.vel.z); if (this.st !== 'aim' && this.st !== 'burst') return this.vel.lengthSq() > 0.4 ? h : this.head; const e = wrapPi(this.bearing - h); return h + (Math.abs(e) > 1.2 ? e - Math.sign(e) * 1.2 : 0); /* no further round than its hips allow: then it goes sideways, or backwards */ }
  bumped() { if (this.onRun) { this.headT = 0; this.vel.multiplyScalar(0.5); } }
  blocked() { this.homeT = Math.min(this.homeT, 0.6); this.cross = null; }
  flushed() { this.headT = 0; if (this.st === 'aim') this._rest(0.5); }
  cancel() { this.shots = 0; this.cross = null; if (this.st !== 'idle') { this.set('run'); this.cd = Math.max(this.cd, 0.5); } }
  onAware() { this.eyeBoost = 1.3; this.headT = 0; }
  late(dt) {
    if (this.shotT > 0) this.shotT -= dt; if (this.st !== 'burst' || this.shots <= 0 || this.shotT > 0) return; const B = this.def.burst; this.shots--; this.shotT = B.gap; this.sys.fireAt(this, { muzzle: this.rig.node('muzzle'), kind: 'burst', speed: B.speed, damage: B.damage, spread: B.spread / (this.onIce || !this.nav.works ? 1 : this.def.dry.steady), lead: this.leadK, weapon: 'packer', radius: 0.06 }); this.rec.kick(2.6, (Math.random() - 0.5) * 3, 2.8); this.body.fl.kick(0.25, -0.25, 0); this.eyeBoost = Math.max(this.eyeBoost, 0.3);
  }

  // ── getting hurt
  flinch(dir, a, info) { this.body.hit(dir, clamp(a / 22, 0.35, 2) * force(info), info.zone, this.sideOf(info.point)); this.jolt.kick(a * 0.03); if (a > 42 || info.type === 'explosive' || info.weapon === 'longbow') this.stagger(clamp(0.3 + a / 160, 0.35, 0.8)); }
  deathDelay(i) { if (i.type === 'explosive' || -this.health > this.maxHealth * 0.6) return 0; this.final = 'sprawl'; return this.rng.range(0.3, 0.55); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['forearm_r', 'shin_l', 'shin_r', 'head', 'spike', 'upperarm_l']).slice(0, r.int(1, 2)); o.stiff = 0.2; } return o; }

  // ── arriving
  /** In at a skate marker: out of the white, already under way. */
  startIntro(kind) {
    this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 15); this.vy = -8; this.down = false; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } if (kind !== 'skate') return false;
    const N = this.nav, sx = Math.sin(this.yaw), sz = Math.cos(this.yaw); let back = 0; for (let d = 0.5; d <= 5; d += 0.5) { const n = N.node(this.pos.x + sx * d, this.pos.y, this.pos.z + sz * d, 0.3); if (n < 0 || !N.pass[this.cls][n]) break; back = d; } this.inn = { back, d: 0 }; this.pos.x += sx * back; this.pos.z += sz * back; this.lx = this.pos.x; this.lz = this.pos.z; this._fade(1); return true;
  }
  _fade(k) { for (const m of this.rig.mats) m.fade = k; }
  intro(dt) {
    if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (this.intr === 'skate') { const I = this.inn, v = 5.5, s = v * dt; I.d += s; this.crouch = 0.7; const go = Math.min(s, Math.max(0, I.back - (I.d - s))); this.pos.x -= Math.sin(this.yaw) * go; this.pos.z -= Math.cos(this.yaw) * go; this.vel.set(-Math.sin(this.yaw) * v, 0, -Math.cos(this.yaw) * v); if (go <= 0) this.vel.set(0, 0, 0); this.real.copy(this.vel); this._fade(clamp01(1 - I.d / 2.4)); if (this.nav.works) this.foot = 'ice'; if (I.d < Math.max(I.back, 2.5)) return false; this._fade(0); this.head = this.yaw; return true; }
    if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.body.land(this._sync(), 1); this.crouch = 0.9; this.sys.impact(this, 0.6); } return false; } this.crouch = damp(this.crouch, 0.3, 6, dt); return this.stT > 0.5;
  }
  landed() { this.body.land(this._sync(), 0.7); this.sys.impact(this, 0.4); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.lx = this.pos.x; this.lz = this.pos.z; this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, sp = Math.hypot(this.real.x, this.real.z), haul = this.mode === 'intro' && this.intr === 'climb', skates = (this.onIce || (this.mode === 'intro' && this.intr === 'skate')) && !this.airborne && this.mode !== 'wait' && !(this.iced && !this.iced.q); B.clearPose(); b.air = haul || (this.mode === 'intro' && this.intr === 'drop' && !this.down) || this.airborne; b.tuck = b.air ? 0.3 + 0.25 * Math.sin(this.t * 9) : 0; b.crouch = this.crouch;
    const know = this.aware && (this.canSee || this.lostT < 6), at = this.canSee ? T.chest : this.last, tx = at.x - this.pos.x, tz = at.z - this.pos.z, ty = at.y + (this.canSee ? 0 : 1.2) - this.pos.y - 1.4 + this.crouch * 0.25, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.4, this.id) * 0.8, pt = know ? Math.atan2(ty, Math.hypot(tx, tz) || 1) : -0.05; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-14 * dt)); this.gazePitch = damp(this.gazePitch, pt, 14, dt);
    const hot = live && (this.st === 'aim' || this.st === 'burst') && this.stun <= 0; this.aimW = damp(this.aimW, hot ? 1 : live && know && this.stun <= 0 ? 0.35 : 0, hot ? 14 : 6, dt); b.aimYaw = clamp(this.gazeYaw, -1.5, 1.5); b.aimPitch = clamp(this.gazePitch, -0.7, 0.7); b.aimW = know ? 0.2 + 0.75 * this.aimW : 0.1; b.look.yaw = clamp(this.gazeYaw, -1.9, 1.9); b.look.pitch = clamp(this.gazePitch, -0.8, 0.6); b.look.w = live ? 1 : 0.1; p.cYaw = -0.28 * this.aimW; const j = this.jolt.update(dt); p.cRoll += j * 0.05; p.hRoll += noise1(this.t * 0.8, this.id + 5) * 0.08;
    if (dt > 1e-5) { const ax = (this.real.x - this.lvx) / dt, az = (this.real.z - this.lvz) / dt, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); this.af = damp(this.af, clamp(-ax * sy - az * cy, -20, 20), 8, dt); this.ar = damp(this.ar, clamp(ax * cy - az * sy, -20, 20), 8, dt); this.lvx = this.real.x; this.lvz = this.real.z; }
    if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 2.5); p.cPitch += 0.16 * k; p.hPitch += 0.2 * k; p.cRoll += noise1(this.t * 6, 2) * 0.2 * k; } if (this.iced) { p.cYaw += noise1(this.t * 7, 3) * 0.5; p.cPitch += noise1(this.t * 8, 4) * 0.25 - 0.1; p.cRoll += noise1(this.t * 9, 6) * 0.2; } /* it pulls */ if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 2.2); b.crouch = this.sag * 1.1; p.cPitch -= 0.4 * this.sag; p.cRoll += noise1(this.t * 14, 3) * 0.4; p.hPitch -= 0.4 * this.sag; }
    B.carry(this.pos.x - this.lx, 0, this.pos.z - this.lz); if (!skates) B.carry(this.lx - this.pos.x, 0, this.lz - this.pos.z); this.lx = this.pos.x; this.lz = this.pos.z;
    if (skates) { // strokes while it gains speed or keeps it up, long glides while it aims
      const push = live && this.onRun && !hot && this.stun <= 0 ? clamp01(0.35 + (this.pace - sp) * 0.4) : this.mode === 'intro' ? 0.6 : 0; this.drive = damp(this.drive, push, 5, dt); const was = this.phase; this.phase = (this.phase + dt * (0.75 + 0.5 * this.drive + sp * 0.03)) % 1; if (this.drive > 0.25 && Math.floor(was * 2) !== Math.floor(this.phase * 2)) { this.kickT = 0.22; this.sys.step(this, _v.set(this.pos.x + Math.sin(this.yaw) * 0.35, this.pos.y, this.pos.z + Math.cos(this.yaw) * 0.35), 0.35 + 0.3 * this.drive); }
      p.sPitch -= 0.1 + 0.022 * Math.min(sp, 9); B.glide(dt, b, { ph: this.phase, drive: this.drive, af: this.af, ar: this.ar });
    } else { this.drive = 0; if (this.nav.works && !b.air && live) p.cRoll += noise1(this.t * 3.1, 8) * 0.12 * clamp01(sp); B.torso(dt, b); }
    this.arms(b.air, dt); B.finish(b); this.kickT = Math.max(0, this.kickT - dt); this.spikeK = damp(this.spikeK, this.kickT > 0.08 ? 1 : 0, this.kickT > 0.08 ? 40 : 14, dt);
    // The spike hangs from the hips but stands on the ice: whatever the pelvis does, it points down and back.
    const S = this.rig.node('spike'); _q.copy(B.Q).conjugate(); pyr(-0.2 - 0.55 * this.spikeK * (1 - clamp01(this.kickT * 8)), 0, 0, _qa); S.quaternion.copy(_q).multiply(_qa); const o = this.rig.rest('spike_tip'), h = this.rig.rest('spike'); this.rig.node('spike_tip').position.set(o.x - h.x, o.y - h.y - 0.17 * this.spikeK + 0.1 * (1 - this.spikeK), o.z - h.z);
  }
  arms(air, dt) {
    const B = this.body, R = B.arms.r, L = B.arms.l, w = this.aimW, rec = this.rec.update(dt), grab = this.mode === 'intro' && this.intr === 'climb' ? this.site.grab ?? 0 : 0, sw = Math.cos(this.phase * TAU) * this.drive;
    pyr(clamp(this.gazePitch, -0.9, 0.8) + rec.x * 0.05, clamp(this.gazeYaw, -1.6, 1.6) + rec.y * 0.03, -0.05, _qa); _p.set(-0.12, -0.16, -0.27 + rec.z * 0.06).applyQuaternion(_qa).add(R.S); pyr(-0.7, 0.35, 0.1, _qb).premultiply(B.CQ); _h.set(0.02, -0.42, -0.14 + sw * 0.12).applyQuaternion(B.CQ).add(R.S); const a = smoothstep(0.3, 1, w); _h.lerp(_p, a); _qb.slerp(_qa, a); if (grab > 0) { this._hold(1, _p); _h.lerp(_p, grab); } _pole.set(0.8, -0.6, 0.5).applyQuaternion(B.CQ); B.arm('r', _h, _qb, _pole);
    // The tongs swing with the stroke, and steady the gun when it matters.
    _h.set(-0.18 - 0.16 * Math.abs(sw), -0.4 + 0.1 * Math.abs(sw), 0.04 - sw * 0.3).applyQuaternion(B.CQ).add(L.S); pyr(-0.3 - sw * 0.5, 0.2, -0.3, _qb).premultiply(B.CQ); if (air && grab <= 0) _h.y += 0.35; if (a > 0) { _p.copy(this.oGrip).applyQuaternion(R.Q).add(R.H); _h.lerp(_p, a); _q.copy(R.Q).multiply(pyr(0.1, 0, 1.2, _qa)); _qb.slerp(_q, a); } if (grab > 0) { this._hold(-1, _p); _h.lerp(_p, grab); } _pole.set(-0.8, -0.6, 0.4).applyQuaternion(B.CQ); B.arm('l', _h, _qb, _pole); const op = lerp(0.24 + 0.14 * noise1(this.t * 0.9, this.id), 0.04, a); pyr(0, 0, op, this.rig.node('claw_a').quaternion); pyr(0, 0, -op, this.rig.node('claw_b').quaternion);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
}
