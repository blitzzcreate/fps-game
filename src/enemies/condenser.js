// Condenser: the heavy one of the electric works, a battery of six jars on four porcelain feet. No pan and no bar can touch it: it wades in where the current is about to be, and drinks it. The pan is dry, nobody else in it is hurt, and the jars are full; then it throws what it has drunk down a straight line, and through any
// brine the player stands in. Two of its feet shot away and it is earthed: the next live pan takes it like anybody, twice as hard. The jars are the other way in, but only while they are full.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js'; import { VOLT } from '../world/layout.js'; import { crosses } from '../core/current.js';
import { Crawler } from './crawler.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js'; import { toBar } from './station.js';

const _v = new Vector3(), _w = new Vector3(), _a = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), UP = new Vector3(0, 1, 0), IDS = ['fl', 'fr', 'bl', 'br'], _at = {};
const GAIT = { ids: IDS, phase: [0, 0.5, 0.75, 0.25], body: 'body', hip: 1.02, stride: (v) => clamp(0.55 + 0.32 * v, 0.55, 1.6), duty: 0.7, lift: 0.14, kick: 0.6, stepTime: 0.32, slack: 0.17, together: 1, bob: 0.018, lean: 0.7, lowDrop: 0.18, wag: 0.03, rock: 0.04, springK: 140, springC: 12 };
/** How high the porcelain is, and what is left under the ankle without it. How near a bar it has to be to throw its breaker, and how long that takes. */
const FOOT = 0.46, STUMP = 0.11, TOUCH = 2.3, TAP = 0.7;

/** A crawler on stilts: its feet are where the crawler thinks its legs end, and the legs end so much higher up. */
class Stilts extends Crawler {
  reset(...a) { super.reset(...a); this.h = { fl: FOOT, fr: FOOT, bl: FOOT, br: FOOT }; }
  finish(b) { const up = (s) => { for (const l of this.legs) { const h = this.h[l.id] * s; l.pos.y += h; l.from.y += h; l.to.y += h; } }; if (!b.air) up(1); super.finish(b); if (!b.air) up(-1); else for (const l of this.legs) { l.pos.y -= this.h[l.id]; l.from.copy(l.pos); l.to.copy(l.pos); }
    for (const l of this.legs) { const f = this.rig.node(`foot_${l.id}`); if (f.userData.loose) continue; _q.copy(this.Q).multiply(l.coxa.quaternion).multiply(l.femur.quaternion).multiply(l.tibia.quaternion).conjugate(); if (b.air || !l.planted) _q.multiply(pyr(b.air ? 0.2 : -0.22 * Math.sin(Math.PI * clamp01(l.t)), 0, 0, _q2)); f.quaternion.copy(_q); } }
}

export class Condenser extends Robot {
  build() {
    this.body = new Stilts(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.55 + 0.3 * k); const d = this.dist; if (d < 10) this.ctx.cameraRig.shake(0.03 * (1 - d / 10) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, air: false, tuck: 0, quat: null, nav: this.nav, low: 0 }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'heavy'; /** Are its jars full? How far the light stands in them, 0..1. */ this.charged = false; this.fill = 0; /** Has it lost the feet it needs? */ this.earthed = false; /** Have its jars burst? Then it neither drinks nor throws. */ this.dry = false; const D = this.def, k = this.ctx.difficulty.health; this.feet = Object.fromEntries(IDS.map((i) => [i, D.feet.health * k])); this.lostFeet = 0; this.jarHp = D.jars.health * k;
    this.boltCd = this.rng.range(0.4, 1); this.rodCd = 0; this.tapCd = this.rng.range(2.5, 4); this.repath = 0; this.want = null; this.wantT = 0; this.boltDir = new Vector3(0, 0, -1); this.windT = 1; this.struck = false; this.low = 0; this.wantLow = 0; this.gYaw = 0; this.gPitch = 0; this.rodP = 0; this.rodY = 0; this.jab = 0; this.jolt = new SpringV(150, 10); this.gulp = new Spring(120, 8); this.final = null; this.flash = 0; this.rig.node('fill').scale.set(1, 0, 1);
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), J = (i) => n(`tip_${i}`).position; this.footBox = {}; const feet = IDS.map((i) => (this.footBox[i] = { node: n(`foot_${i}`), type: 'capsule', c: [0, -0.22, 0], r: 0.2, h: 0.54, zone: 'core', mult: 2.5, surface: 'porcelain', foot: i }));
    this.jarBox = { node: n('rack'), type: 'box', c: [0, 0.36, 0], s: [0.8, 0.72, 0.98], zone: 'body', mult: 1, surface: 'glass', jars: true };
    return [...feet, this.jarBox, { node: n('head'), type: 'box', c: [0, 0.07, -0.08], s: [0.36, 0.32, 0.48], zone: 'head', mult: 1.5 }, { node: n('body'), type: 'box', c: [0, 0.05, 0.03], s: [0.86, 0.3, 1.1], zone: 'body', mult: 0.9, surface: 'armor' }, { node: n('body'), type: 'box', c: [0, -0.12, 0.08], s: [0.46, 0.22, 0.5], zone: 'body', mult: 0.9, surface: 'armor' }, { node: n('rod'), type: 'box', c: [0, 0, -0.4], s: [0.14, 0.14, 1.1], zone: 'limb', mult: 0.6, surface: 'metal' },
      ...IDS.map((i) => ({ node: n(`tibia_${i}`), type: 'capsule', c: [J(i).x / 2, J(i).y / 2, J(i).z / 2], r: 0.11, h: 0.86, zone: 'limb', mult: 0.6, surface: 'armor' }))];
  }
  mid() { return 1.2 - this.low * 0.12; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.75 - this.low * 0.15, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.face ?? (this.vel.lengthSq() > 0.2 ? Math.atan2(-this.vel.x, -this.vel.z) : null); }
  turnRate() { return this.st === 'bolt' ? (this.stT > this.windT - this.def.bolt.lock ? 0 : 2.2) : this.st === 'rod' ? (this.stT > this.windT * 0.6 ? 0.3 : 3) : this.def.turn; }
  /** Does current mean nothing to it, and does it want it? station.js asks. */
  get drinks() { return this.alive && !this.earthed; }
  get pace() { return this.earthed ? 0.6 : 1; }

  // ── what it drinks
  /** A pan it stands in has gone live. True if the pan is dry for it. */
  drink(pan, by) {
    if (!this.drinks || this.dry || this.mode === 'wait' || this.airborne) return false; const P = this.platform, A = this.ctx.convoyArt?.pans; if (!A?.set) return false; const was = this.charged; this.charged = true; this.jarBox.mult = this.def.jars.mult; this.jarBox.zone = 'core'; this.gulp.kick(5); this.flash = 1; this.eyeBoost = 1.2; this.want = null; if (!was) this.boltCd = Math.max(this.boltCd, 0.35); if (this.st === 'tap' || this.st === 'wade') this.set('press'); this.repath = 0;
    this.ctx.events.emit('enemy:drink', { enemy: this, pan, pos: P.toWorld(this.pos, new Vector3()), by }); A.set(P.id, pan, 'dry', { by: 'enemy' }); this.wake(); return true;
  }

  // ── brain
  think(dt) {
    const T = this.T, D = this.sys.director, d = this.def, tempo = this.ctx.difficulty.tempo, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.4; this.boltCd -= dt; this.rodCd -= dt; this.tapCd -= dt; this.repath -= dt; this.wantT -= dt; this.low = damp(this.low, this.wantLow, 6, dt); if (this.st === 'idle' && this.aware) this.set('press'); if (!this.aware) { this.face = null; this.wantLow = 0.6; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'press': case 'wade': {
        this.wantLow = 0; if (this.dist < d.rod.range - 0.4 && level && off < 0.8 && this.rodCd <= 0 && this.canHit && D.ask(this, 'heavy')) { this.halt(); this.set('rod'); this.struck = false; this.windT = d.rod.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'melee', time: this.windT }); break; }
        if (this.charged && this.dist < d.bolt.range - 1 && this.canHit && this.boltCd <= 0 && off < 0.6 && D.ask(this, 'heavy')) { this.halt(); this.want = null; this.set('bolt'); this.windT = d.bolt.time / Math.sqrt(Math.min(1.25, tempo)); this.eyeBoost = 1.3; this._aim(); this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'bolt', time: this.windT, to: this._end(new Vector3()) }); this.tell('charge'); break; }
        if (!this.charged && !this.dry && !this.earthed && this.nav.station) this._thirst(); if (this.want) this._wade(); else this._approach(); break; }
      case 'tap': this.speed = 0; this.wantLow = 0.7; this.face = this.want?.face ?? this.face; if (this.stT >= TAP && this.want) { const w = this.want, A = this.ctx.convoyArt?.bars; if (!w.fired) { w.fired = true; if (!A?.lit?.(A.get(this.platform.id, w.bar)) || !A.fire(this.platform.id, w.bar, 'enemy')) { this._forget(3); break; } this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'breaker', time: VOLT.warnBy }); } } if (this.stT > TAP + VOLT.warnBy + VOLT.hop + 0.8 || !this.want) this._forget(3); break;
      case 'bolt': this.speed = 0; this.wantLow = 0.5; if (this.stT < this.windT - d.bolt.lock) { this.face = this.bearing; this._aim(); } else this.face = null; if (!this.charged) { D.release(this); this.set('press'); break; } if (this.stT >= this.windT) { this.throw(); this.set('spent'); } break;
      case 'spent': this.speed = 0; this.wantLow = 0.2; if (this.stT > 0.7) { D.release(this); this.boltCd = this.rng.range(...d.bolt.rest) / tempo; this.set('press'); } break;
      case 'rod': { this.speed = 0; this.wantLow = 0.4; if (this.stT < this.windT * 0.65) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; const at = new Vector3().setFromMatrixPosition(this.rig.node('rod_tip').matrixWorld); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'condenser', muzzle: at, dir: this.platform.dirToWorld(_v.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), new Vector3()) }); if (this.sys.strike(this, { range: d.rod.range + 0.2, arc: 0.8, amount: d.rod.damage, knock: d.rod.knock, up: 2.4, weapon: 'condenser', type: 'shock' })) this.ctx.cameraRig.shake(0.4); } if (this.stT > this.windT + 0.6) { D.release(this); this.rodCd = this.rng.range(1, 1.7) / tempo; this.set('press'); } break; }
    }
  }
  /** At them, to where it can see them. */
  _approach() {
    const T = this.T.feet, d = this.def; this.face = this.dist < 14 && this.canSee ? this.bearing : this.going ? null : this.lostT < 6 ? this.bearing : this.face; if (this.repath <= 0) { this.repath = this.rng.range(0.45, 0.8); const stop = this.charged ? 9 : 1.9; if (this.dist < stop && this.canHit) this.halt(); else if (this.sys.reach(this, T, 3)) this.go(T.x, T.y, T.z, d.walk); else if (!this.going) this._near(); } this.speed = this.going ? (this.dist > 10 || !this.canSee ? d.run : d.walk) * this.pace : 0;
  }
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), this.pos.y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 8, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); } }
  /**
   * Is there anything to drink? A pan that is about to go live and that it can still get to; else, after a while, a wet one with a bar in it whose breaker it can throw itself, near enough to the player to be of use.
   * want: {pan, x, y, z (where to stand), until, bar (if it has to do that itself), fired, face}.
   */
  _thirst() {
    if (this.want && this.sys.ctx.time.now < this.want.until && (this.want.bar || this._hot(this.want.pan))) return; this.want = null; if (this.wantT > 0) return; this.wantT = 0.2; const P = this.platform, D = P.def, now = this.ctx.time.now, p = this.pos, d = this.def; let best = null, bs = 1e9;
    for (const q of this.sys.station.lanes(P)) { if (!q.pan) continue; const at = this._spot(q.pan, p.x, p.z); if (!at) continue; const far = Math.hypot(at.x - p.x, at.z - p.z), T = q.t > 0 ? q.t : 0; if (far / d.run > T + 0.2 || far >= bs) continue; bs = far; best = { pan: D.pans[q.pan - 1].id, ...at, until: now + T + 0.6 }; } if (best) { this.want = best; this.repath = 0; return; }
    if (this.tapCd > 0) return; this.tapCd = 0.8; const A = this.ctx.convoyArt?.bars, I = this.ctx.physics.current, f = this.T.feet; if (!A) return; for (const b of D.bars) { const B = A.get(P.id, b.id), rec = I.bar(P.id, b.id); if (!B || !rec || !A.lit(B) || Math.abs(rec.y - VOLT.up - p.y) > 1) continue; for (const id of b.pans) { const i = D.pans.findIndex((o) => o.id === id); if (i < 0 || I.pan(P.id, id).state !== 'wet') continue; const at = this._beside(i + 1, rec); if (!at || !this._mates(rec, id)) continue; const far = Math.hypot(at.x - p.x, at.z - p.z), s = far + Math.hypot(at.x - f.x, at.z - f.z) * 0.6; if (far < 24 && s < bs) { bs = s; best = { pan: id, bar: b.id, ...at, until: now + 9 }; } } } if (best) { this.want = best; this.repath = 0; }
  }
  _hot(id) { for (const q of this.sys.station.lanes(this.platform)) if (q.pan && q.id === id) return true; return false; }
  /** Nobody of its own stands where that shot would run first. The pan it drinks from does not count. */
  _mates(rec, id) { const P = this.platform, L = this.ctx.physics.current.reach(P.id, rec.bar); for (const r of this.sys.alive) { if (r === this || r.platform !== P || r.drinks || r.def.flies) continue; const i = this.nav.panAt(r.pos.x, r.pos.z, r.pos.y); if (i && P.def.pans[i - 1].id !== id && L.some((q) => q.kind === 'pan' && q.id === P.def.pans[i - 1].id)) return false; if (Math.abs(rec.y - r.pos.y) < 1.8 && toBar(rec, r.pos.x, r.pos.z) < VOLT.reach) return false; } return true; }
  /** The nearest cell of a pan that it fits on, a good step in from the edge if there is one. */
  _spot(i, x, z) { const N = this.nav, c = this.cls, b = this.platform.def.pans[i - 1].box, n0 = N.nearest(c, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return null; const comp = N.comp[c][n0]; for (const m of [0.7, 0.3]) { const n = N.nearest(c, clamp(x, b[0] + m, b[2] - m), this.platform.size[1], clamp(z, b[1] + m, b[3] - m), 1.6, comp); if (n >= 0 && N.pan[n] === i) { N.nodePos(n, _v); return { x: _v.x, y: _v.y, z: _v.z }; } } return null; }
  _beside(i, rec) { const N = this.nav, c = this.cls, b = this.platform.def.pans[i - 1].box, n0 = N.nearest(c, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return null; const comp = N.comp[c][n0]; let best = null, bs = 1e9; for (const s of rec.segs) for (let k = 0; k <= 6; k++) { const x = s.x + (s.dx * k) / 6, z = s.z + (s.dz * k) / 6; if (x < b[0] - 0.5 || x > b[2] + 0.5 || z < b[1] - 0.5 || z > b[3] + 0.5) continue; for (const [ox, oz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const n = N.nearest(c, x + ox, this.platform.size[1], z + oz, 0.8, comp); if (n < 0 || N.pan[n] !== i) continue; N.nodePos(n, _v); const h = Math.hypot(_v.x - x, _v.z - z), v = Math.hypot(_v.x - this.pos.x, _v.z - this.pos.z); if (h > TOUCH || v >= bs) continue; bs = v; best = { x: _v.x, y: _v.y, z: _v.z, face: Math.atan2(_v.x - x, _v.z - z) }; } } return best; }
  _wade() {
    const w = this.want, l = Math.hypot(w.x - this.pos.x, w.z - this.pos.z); this.st = 'wade'; this.face = null; if (this.ctx.time.now > w.until) return this._forget(2); if (l < 0.35) { this.halt(); if (w.bar) { if (!w.fired) this.set('tap'); } else this.face = this.bearing; return; } if (this.repath <= 0) { this.repath = 0.6; this.go(w.x, w.y, w.z, this.def.run); } this.speed = this.def.run * (w.bar ? 1 : 1.25) * this.pace; if (!this.going && !this.needPath && l > 0.6) this._forget(3);
  }
  _forget(cd) { this.want = null; this.tapCd = Math.max(this.tapCd, cd); this.wantT = 0.4; this.repath = 0; this.halt(); if (this.st !== 'idle') this.set('press'); }

  // ── the bolt
  ball(out) { return out.setFromMatrixPosition(this.rig.node('muzzle').matrixWorld); }
  /** Down the line to where they stand now. */
  _aim() { this.ball(_a); this.sys.target(this, _w); this.boltDir.subVectors(_w, _a).normalize(); }
  /** Where the arc ends: at the first thing that stands in its way, or after 22 metres. */
  _end(out) { this.ball(_a); const h = this.ctx.physics.raycast(_a, this.boltDir, this.def.bolt.range, {}); return out.copy(this.boltDir).multiplyScalar(h ? h.distance : this.def.bolt.range).add(_a); }
  tell(stage) { const to = this._end(new Vector3()); this.ctx.events.emit('enemy:bolt', { enemy: this, stage, pos: this.ball(new Vector3()), dir: this.boltDir.clone(), to }); return to; }
  throw() {
    const K = this.def.bolt, p = this.sys.player, to = this.tell('throw'), from = this.ball(new Vector3()), I = this.ctx.physics.current; this.empty(); this.jolt.kick(-6, 0, 0); this.ctx.cameraRig.shake(0.25, { pos: from, radius: 26 }); if (!p.alive || this.astray) return; _d.subVectors(to, from); const L = _d.length(), t = clamp(_v.subVectors(p.chest, from).dot(_d) / (L * L || 1), 0, 1); let hit = _v.copy(from).addScaledVector(_d, t).distanceTo(p.chest) < K.radius + (p.sliding ? 0 : 0.15);
    if (!hit && !p.dashing) { /* through the brine: any wet pan that it goes over */ const a = I.at(p.pos, _at); if (a && a.state === 'wet' && !a.insulated && a.platform === this.platform.id && !a.lead) { const P = this.platform, A = P.toLocal(from, new Vector3()), B = P.toLocal(to, new Vector3()); hit = crosses([A.x, A.z], [B.x, B.z], a.rec.box); } }
    if (hit) this.sys.hitPlayer(this, K.damage, this.boltDir.clone(), 'condenser', 'shock');
  }
  empty() { this.charged = false; this.jarBox.mult = 1; this.jarBox.zone = 'body'; }

  // ── getting hurt
  flinch(dir, a, info) {
    this.body.hit(dir, clamp(a / 60, 0.12, 1.2) * force(info)); this.jolt.kick(a * 0.012, 0, 0); const hb = info.hitbox; if (hb?.foot) this._foot(hb.foot, a, info); else if (hb?.jars && this.charged && (this.jarHp -= a) <= 0) return this.burst(info); if (a > 100 || info.type === 'explosive' || (info.weapon === 'longbow' && a > 45)) this.stagger(clamp(0.4 + a / 260, 0.45, 1)); else if (info.zone === 'head') this.eyeBoost = Math.max(this.eyeBoost, 0.6);
  }
  _foot(i, a, info) {
    if (this.feet[i] <= 0) return; if ((this.feet[i] -= a) > 0) { this.eyeBoost = Math.max(this.eyeBoost, 0.5); return; } this.footBox[i].enabled = false; this.body.h[i] = STUMP; this.body.limp(i, 0.7); this.lostFeet++; const n = this.rig.node(`foot_${i}`), at = new Vector3().setFromMatrixPosition(n.matrixWorld); at.y -= 0.22; this.sys.sound('condenser_foot_break', { pos: at.clone(), platform: this.platform }); this.sys.fx('foot_break', { pos: at.clone(), normal: UP.clone(), platform: this.platform, node: n });
    this.sys.wrecks.add(this, { only: [`foot_${i}`], breaks: 'all', impulse: { at: this.platform.toLocal(at, new Vector3()), dir: this.platform.dirToLocal(_d.copy(info.dir ?? UP).setY(0.4).normalize(), new Vector3()), k: 60 }, limp: true }); this.body.hs.kick(-2.4); this.jolt.kick(5, 0, i[1] === 'l' ? 4 : -4); this.stagger(0.55); if (this.lostFeet >= this.def.feet.need && !this.earthed) { this.earthed = true; this.want = null; this.ctx.events.emit('enemy:earthed', { enemy: this, pos: at }); }
  }
  /** The jars go up: sixty round about, itself included. */
  burst(info = {}) {
    if (this.dry) return; const n = this.rig.node('rack'), at = new Vector3().setFromMatrixPosition(n.matrixWorld); at.y += 0.4; this.dry = true; this.empty(); this.fill = 0; this.rig.node('fill').scale.setScalar(0); this.jarBox.enabled = false; const K = this.def.jars; this.sys.sound('condenser_jar_burst', { pos: at.clone(), platform: this.platform }); this.sys.fx('jar_burst', { pos: at.clone(), normal: UP.clone(), platform: this.platform });
    if (this.mode === 'live' || this.mode === 'intro') { this.sys.wrecks.add(this, { only: ['rack'], breaks: 'all', impulse: { at: this.platform.toLocal(at, new Vector3()), dir: new Vector3(0, 1, 0.3).normalize(), k: 260 }, limp: true }); this.plates.stumps.push(this.rig.node('body')); this.body.hs.kick(-4); this.jolt.kick(8, 2, 0); this.stagger(1.2); }
    this.ctx.combat.explode({ pos: at, radius: K.radius, damage: K.damage, team: info.team === 'player' ? 'player' : 'neutral', selfDamage: 0.5, source: info.team === 'player' ? info.source : this, kind: 'small', weapon: 'jars', platform: this.platform, impulse: 9 });
  }
  recovered() { this.repath = 0; }
  cancel() { this.want = null; if (this.st !== 'idle') this.set('press'); this.repath = 0; this.boltCd = Math.max(this.boltCd, 0.6); this.tapCd = Math.max(this.tapCd, 1); }
  blocked() { if (this.want) this._forget(3); this.repath = 0.5; }
  onAware() { this.eyeBoost = 1.4; this.repath = 0; this.gulp.kick(3); }
  deathDelay(i) { if (i.type === 'explosive') return 0; this.final = 'kneel'; return this.rng.range(0.7, 1); }
  collapse() { const full = this.charged && this.info?.weapon !== 'shock' && this.info?.type !== 'script'; if (full) this.burst(this.info); super.collapse(); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['rack', 'rod', 'head', 'tibia_fl', 'femur_br', 'foot_bl', 'foot_fr']).slice(0, r.int(2, 3)); o.stiff = 0.4; o.topple = null; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (this.pos.y > this.floorY) { this.vy -= 24 * dt; this.pos.y = Math.max(this.floorY, this.pos.y + this.vy * dt); if (this.pos.y === this.floorY) { this.vy = 0; this.body.land(this._sync(), 1.1); this.sys.impact(this, 1); this.low = 1.8; this.stT = 0; this.ctx.cameraRig.shake(0.35, { pos: this.centre(new Vector3()), radius: 28 }); } return false; } this.low = damp(this.low, 0.1, 5, dt); return this.stT > 0.8; }
  landed() { this.body.land(this._sync(), 0.9); this.sys.impact(this, 0.8); this.low = 1.3; }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, n = (x) => this.rig.node(x), live = this.alive, t = this.stT, st = live ? this.st : '', dying = this.mode === 'dying'; B.clearPose(); b.air = this.airborne || (this.mode === 'intro' && (this.intr === 'climb' || this.pos.y > this.floorY)); b.tuck = b.air ? 0.4 : 0; const j = this.jolt.update(dt), g = this.gulp.update(dt); p.pitch += j.x * 0.02; p.roll += j.z * 0.02; p.y += g * 0.012; this.flash = Math.max(0, this.flash - dt * 2.5);
    // A missing foot is a corner that hangs.
    const h = B.h, dl = (h.fl + h.bl - h.fr - h.br) / 2, df = (h.fl + h.fr - h.bl - h.br) / 2, sag = (FOOT * 4 - h.fl - h.fr - h.bl - h.br) / 4; p.roll -= dl * 0.55; p.pitch += df * 0.5; p.y -= sag * 0.75;
    if (st === 'bolt') { const u = clamp01(t / this.windT); p.z += 0.1 * u; p.pitch += 0.08 * u; p.x += Math.sin(this.t * 71) * 0.006 * u; p.roll += Math.sin(this.t * 63) * 0.007 * u; } else if (st === 'spent') { p.z += 0.16 * Math.exp(-t * 6); p.pitch -= 0.1 * Math.exp(-t * 5); } else if (st === 'rod') { const u = t / this.windT; p.z += keys(u, [[0, 0], [0.7, 0.16], [1.02, -0.3], [2.2, 0]]); p.yaw += keys(u, [[0, 0], [0.7, 0.3], [1.02, -0.2], [2.2, 0]]); }
    if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 1.8), z = this.dazed > 0 ? 2.4 : 1; this.low = damp(this.low, 0.9 * k, 9, dt); p.roll += noise1(this.t * 6 * z, 2) * 0.1 * k * z ** 0.5; p.pitch += noise1(this.t * 7 * z, 5) * 0.07 * k * z ** 0.5; } if (dying) { this.low = damp(this.low, 3.4, 3.4, dt); p.roll += noise1(this.t * 12, 3) * 0.12; p.pitch += noise1(this.t * 10, 4) * 0.08; }
    b.low = this.low; B.update(dt, b); B.finish(b);
    const know = this.aware && this.lostT < 6 && live, at = this.canSee ? this.T.chest : this.last, tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.4, this.id) * 0.6, pt = know ? Math.atan2(at.y + (this.canSee ? 0 : 1.2) - this.pos.y - 1.4, Math.hypot(tx, tz) || 1) : -0.12; this.gYaw += wrapPi(clamp(yw, -0.95, 0.95) - this.gYaw) * (1 - Math.exp(-9 * dt)); this.gPitch = damp(this.gPitch, clamp(pt, -0.4, 0.4), 9, dt); _q.copy(B.Q).conjugate(); if (live) pyr(this.gPitch + noise1(this.t * 0.7, 3) * 0.03, this.gYaw, 0, n('head').quaternion).premultiply(_q); else pyr(-0.4, this.gYaw, 0.1, n('head').quaternion);
    // The rod: carried low and out, lifted to a bar, thrust from the shoulder.
    const tap = st === 'tap' ? smoothstep(0, TAP * 0.8, t) : 0, u = st === 'rod' ? t / this.windT : -1; this.rodP = damp(this.rodP, u >= 0 ? keys(u, [[0, 0], [0.7, 0.24], [1.02, 0], [2.2, -0.2]]) : tap > 0 ? -0.18 : st === 'bolt' ? 0.5 : -0.2 + noise1(this.t * 0.6, 7) * 0.05, 14, dt); this.rodY = damp(this.rodY, u >= 0 ? 0.16 : tap > 0 ? 0.25 : know && this.dist < 6 ? clamp(this.gYaw, -0.3, 0.3) : -0.12, 9, dt); this.jab = u >= 0 ? keys(u, [[0, 0], [0.7, 0.4], [1.02, -0.72], [1.35, -0.6], [2.2, 0]]) : -0.4 * tap; const R = n('rod'), o = this.rig.rest('rod'), c = this.rig.rest('body'); pyr(this.rodP, this.rodY, 0, R.quaternion); R.position.set(o.x - c.x, o.y - c.y, o.z - c.z + this.jab);
    // The jars, from the bottom up: half while they are only full, all the way while it winds up to throw.
    const want = this.charged && live ? (st === 'bolt' ? 0.42 + 0.58 * clamp01(t / (this.windT * 0.92)) : 0.42 + 0.03 * Math.sin(this.t * 7)) : 0; this.fill = damp(this.fill, want, want > this.fill ? 9 : 16, dt); if (!this.dry) { const f = this.fill < 0.015 ? 0 : this.fill; n('fill').scale.set(f ? 1 : 0, f, f ? 1 : 0); if (!n('rack').userData.loose) pyr(j.x * 0.015 + (st === 'bolt' ? noise1(this.t * 24, 6) * 0.012 : 0), 0, j.z * 0.015, n('rack').quaternion); }
  }
  late() { const k = this.rig.look; if (k) k.core = (this.charged ? 5 + 1.2 * Math.sin(this.t * 31) + (this.st === 'bolt' ? 7 * clamp01(this.stT / this.windT) : 0) : 0.25) * this.farGlow + 8 * this.flash; }
}
