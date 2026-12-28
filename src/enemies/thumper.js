// Thumper: a rock-blasting mortar on three legs. Walks to a place with open sky a long way off, digs in and lobs shells that take
// their time: the ring on the floor is where they land. It cannot hit anything close, so the answer is to go there.
import { Vector3, Quaternion } from 'three';
import { Spring, clamp, clamp01, damp, dampAngle, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Crawler } from './crawler.js'; import { Robot } from './robot.js'; import { pyr } from './ik.js'; import { force } from './parts.js';

const _v = new Vector3(), _w = new Vector3(), _a = new Vector3(), _b = new Vector3(), _u = new Vector3(), _q = new Quaternion();
const GAIT = { ids: ['a', 'b', 'c'], phase: [0, 1 / 3, 2 / 3], body: 'body', hip: 0.62, stride: (v) => clamp(0.55 + 0.3 * v, 0.55, 1.3), duty: 0.68, lift: 0.15, kick: 0.4, stepTime: 0.26, slack: 0.16, together: 1, bob: 0.02, lean: 0.9, lowDrop: 0.2, wag: 0.05, rock: 0.05, springK: 170, springC: 12 };
const FOLD = 0.12, STEEP = 1.08, G = [15, 22, 32, 44], /** Under a roof there is only room for a flat arc. */ LOW = [9, 12, 15], ROOM = 6.5;

export class Thumper extends Robot {
  build() {
    this.body = new Crawler(this.rig, GAIT, (l, k) => this.sys.step(this, l.pos, 0.3 + 0.25 * k)); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, air: false, tuck: 0, quat: null, nav: this.nav, low: 0 }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    this.tokenKind = 'lob'; this.turn = this.yaw; this.el = FOLD; this.low = 0; this.wantLow = 0; this.lid = 0; this.wantLid = 0; this.recoil = new Spring(95, 11); this.cool = this.rng.range(0.6, 1.6); this.salvo = 0; this.shotT = 0; this.rounds = 0; this.blind = 0; this.moveCd = 0; this.arcT = 0; this.shot = { at: new Vector3(), P: null, T: 1.75, g: G[0], ok: false }; this.spin = 0; this.spinTo = 0; this.haste = 1;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x); this.weak = { node: n('core'), type: 'capsule', c: [0, 0.06, 0], r: 0.2, h: 0.5, zone: 'core', mult: 2.5, enabled: false };
    return [this.weak, { node: n('eye'), type: 'sphere', c: [0, 0, 0.05], r: 0.13, zone: 'head', mult: 1.6 }, { node: n('turret'), type: 'box', c: [0, 0.26, 0.12], s: [0.62, 0.62, 0.9], zone: 'body', mult: 1 }, { node: n('tube'), type: 'box', c: [0, 0, -0.45], s: [0.26, 0.26, 1.2], zone: 'limb', mult: 0.6 }, { node: n('body'), type: 'capsule', c: [0, 0, 0], r: 0.24, h: 0.5, zone: 'body', mult: 1 }, ...GAIT.ids.map((i) => ({ node: n(`tibia_${i}`), type: 'capsule', c: [n(`tip_${i}`).position.x / 2, -0.42, n(`tip_${i}`).position.z / 2], r: 0.12, h: 0.9, zone: 'limb', mult: 0.5 }))];
  }
  mid() { return 0.72 - this.low * 0.16; }
  eyeAt(out) { return out.set(this.pos.x, this.pos.y + 1.0 - this.low * 0.2, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  heading() { return this.speed > 0.3 && this.vel.lengthSq() > 0.15 ? Math.atan2(-this.vel.x, -this.vel.z) : this.dug ? null : this.face; }
  /** Feet dug in: it does not walk, and hardly turns. */
  get dug() { return this.st === 'plant' || this.st === 'ready' || this.st === 'salvo' || this.st === 'reload'; }

  // ── brain
  think(dt) {
    const r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, M = this.def.mortar; this.cool -= dt; this.moveCd -= dt; this.low = damp(this.low, this.dug ? 1 : this.wantLow, this.dug ? 7 : 5, dt); if (!this.aware) { this.wantLow = 0.6; return; } if (this.react > 0) { this.react -= dt; return; } const close = this.dist < M.min && Math.abs(this.T.feet.y - this.pos.y) < 4;
    switch (this.st) {
      case 'idle': if (this._fine() && !this._climb()) this.set('plant'); else this.set('fold'); break;
      case 'plant': if (this.going) this.halt(); this.speed = 0; this.wantLid = 0; if (this.stT > 0.35 && !this.thud) { this.thud = true; this.body.hs.kick(-1.6); this.sys.sound('thumper_plant', { node: this.root }); this.sys.impact(this, 0.45); } if (this.stT > 0.75) { this.thud = false; this.blind = 0; this.set('ready'); } break;
      case 'ready': { // tube up, waiting for its turn
        if (close) { this.set('fold'); break; } this.wantLid = 0; if (this.stT < 0.3 || this.cool > 0) break; if ((this.arcT -= dt) <= 0) { this.arcT = 0.2; this.solve(0); } if (!this.shot.ok) { this.blind += dt; if (this.blind > 2.5) { this.blind = 0; this.set('fold'); } break; } this.blind = 0;
        if (D.ask(this, 'lob')) { this.set('salvo'); this.salvo = M.salvo; this.shotT = 0.4 / tempo; this.eyeBoost = 1; } break; }
      case 'salvo':
        if (close && this.salvo < M.salvo) { D.release(this); this.set('fold'); break; } this.shotT -= dt; if (this.shotT > 0) break; if (this.salvo <= 0) { D.release(this); this.rounds++; this.set('reload'); break; } this.solve(M.salvo - this.salvo); if (this.shot.ok) this.fire(); this.salvo--; this.shotT = this.salvo > 0 ? M.gap / Math.sqrt(tempo) : 0.7; break;
      case 'reload': { // the magazine comes up through the hatch: this is the time to shoot it
        const T = M.reload / tempo; this.wantLid = this.stT > 0.15 && this.stT < T - 0.45 ? 1 : 0; if (close && this.stT > 0.5) { this.set('fold'); break; } if (this.stT > T) { this.cool = r.range(0.2, 0.9) / tempo; if (this.rounds >= 2 && r.chance(0.5) && !this._fine(true)) this.set('fold'); else this.set('ready'); } break; }
      case 'fold': this.wantLid = 0; this.wantLow = 0.1; if (this.stT > 0.5) { this.set('walk'); this.moveCd = 0; } break;
      case 'walk': { // on its feet, and helpless
        const flee = this.dist < M.min + 2; this.haste = flee ? 1 : 0.65; this.speed = this.going ? this.def.run * this.haste : 0; this.face = this.bearing; if (!this.going && !this.needPath && this.moveCd <= 0) { if (this.stT > 0.2 && this._fine() && !this._climb()) { this.set('plant'); break; } this.moveCd = 0.7; this.relocate(flee); } if (this.stT > (this.up ? 16 : 9) && !close) this.set('plant'); break; }
    }
  }
  /** In the town it goes for the roofs first, once: it sees and reaches more from there. */
  _climb() { const y = this.nav.roofs; return !this.up && y !== null && this.pos.y < y && this.dist > 10; }
  /** Is this a place to shoot from: far enough away, open sky, not in the way of a hammer? again: be choosier. */
  _fine(again = false) { const p = this.pos, n = this.nav.node(p.x, p.y, p.z), d = this.dist; return d > this.def.mortar.min + (again ? 6 : 3) && d < this.def.mortar.max && this._sky(p.x, p.y, p.z) && !(n >= 0 && this.nav.cost[n] > 2.5); }
  _sky(x, y, z) { for (const s of this.nav.shapes) if (s.on && s.solid && s.y0 > y + 1.6 && !((s.kind === 'roof' || s.kind === 'ceiling') && s.y0 > y + ROOM) && s.dist(x, z) < 0.7) return false; return true; }
  /** Somewhere far from the player with nothing overhead; height counts double. */
  relocate(away) {
    const T = this.T, N = this.nav, c = this.cls, n0 = N.nearest(c, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; const comp = N.comp[c][n0]; let best = -1, bs = -1e9;
    for (let i = 0; i < 34; i++) { const roof = N.roofs !== null && i < 20, n = roof ? N.randomAbove(c, this.rng, comp, N.roofs + (i & 1 ? 3 : 0)) : N.random(c, this.rng, comp); if (n < 0) { if (roof) continue; break; } if (N.tight[c][n] || N.cost[n] > 2) continue; N.nodePos(n, _v); const d = Math.hypot(_v.x - T.feet.x, _v.z - T.feet.z), w = Math.hypot(_v.x - this.pos.x, _v.z - this.pos.z); if (d < this.def.mortar.min + 2 || w < 1 || !this._sky(_v.x, _v.y, _v.z)) continue; const t = clamp(((T.feet.x - this.pos.x) * (_v.x - this.pos.x) + (T.feet.z - this.pos.z) * (_v.z - this.pos.z)) / (w * w || 1), 0, 1), px = this.pos.x + (_v.x - this.pos.x) * t - T.feet.x, pz = this.pos.z + (_v.z - this.pos.z) * t - T.feet.z; const s = Math.min(d, 26) * 0.6 - w * (away ? 0.22 : 0.35) + (_v.y - T.feet.y) * 1.3 - (Math.hypot(px, pz) < 3 && this.dist > 3 ? 8 : 0) + this.rng.range(0, 2); if (s > bs) { bs = s; best = n; } }
    this.up = true; if (best < 0) return; this.rounds = 0; N.nodePos(best, _v); this.go(_v.x, _v.y, _v.z, this.def.run * this.haste);
  }
  cancel() { this.salvo = 0; this.wantLid = 0; if (this.st !== 'idle') this.set(this.dug ? 'plant' : 'walk'); }
  blocked() { this.moveCd = 0.4; }
  onLoss() { this.cool = Math.max(this.cool, 0.5); }
  /** Has to get off a road or a live rail, feet dug in or not. */
  flushed() { if (this.dug) { this.sys.director.release(this); this.halt(); this.moveCd = 0.8; this.set('walk'); } }

  // ── shooting
  /**
   * Work out shot number k of a salvo: the point under the player (the first one exactly there, later ones a little ahead), what covers it,
   * and an arc that gets there. Writes this.shot.
   */
  solve(k) {
    const S = this.sys, p = S.player, M = this.def.mortar, s = this.shot; s.ok = false; if (!p.alive || S.aloft) return s; /* nobody lobs a shell at a bucket that is gone before it lands */ const P = this.astray ? this.platform : p.platform ?? this.platform, fresh = !this.astray && (this.canSee || this.lostT < 5); if (fresh) _a.copy(p.pos); else this.platform.toWorld(this.last, _a); if (this.astray) { _a.x += Math.sin(this.id * 5 + this.rounds * 2 + k * 2.1) * 1.8; _a.z += Math.cos(this.id * 5 + this.rounds * 2 + k * 2.1) * 1.8; } const lead = fresh && k ? 0.16 * k : 0, land = (x, z) => this.ctx.physics.raycast(_u.set(x, _a.y + 8, z), DOWN, 14, { solidOnly: true, platforms: [P], salt: false });
    _v.set(p.vel.x, 0, p.vel.z).multiplyScalar(lead * 1.75); if (_v.length() > 3) _v.setLength(3); let h = lead ? land(_a.x + _v.x, _a.z + _v.z) : null; const h0 = land(_a.x, _a.z); if (!h || !h0 || Math.abs(h.point.y - h0.point.y) > 0.6) h = h0; if (!h) return s; P.toLocal(h.point, s.at); s.P = P; this.muzzleAt(_w); const d = Math.hypot(h.point.x - _w.x, h.point.z - _w.z); if (d < M.min || d > M.max || this.dist < M.min) return s;
    s.T = (M.flight[0] + (M.flight[1] - M.flight[0]) * smoothstep(M.min, 34, d)) / Math.sqrt(this.ctx.difficulty.tempo); for (const g of this.nav.shapes.some((q) => q.kind === 'roof' || q.kind === 'ceiling') ? LOW : G) if (this._arc(_w, h.point, s.T, g)) { s.g = g; s.ok = true; break; } this.want = Math.atan2(-(s.at.x - this.pos.x), -(s.at.z - this.pos.z)); if (P !== this.platform) { this.platform.toLocal(h.point, _v); this.want = Math.atan2(-(_v.x - this.pos.x), -(_v.z - this.pos.z)); }
    if (s.ok) { const vy = (h.point.y - _w.y) / s.T + (s.g * s.T) / 2; this.lay = clamp(Math.atan2(vy, d / s.T), 0.75, 1.4); } return s;
  }
  _arc(a, b, T, g) { const vy = (b.y - a.y) / T + (g * T) / 2, N = 9; _u.copy(a); for (let i = 1; i <= N; i++) { const t = (T * i) / N; _b.set(a.x + ((b.x - a.x) * i) / N, a.y + vy * t - (g * t * t) / 2 + (i === N ? 0.5 : 0), a.z + ((b.z - a.z) * i) / N); if (!this.sys.sight.clear(_u, _b)) return false; _u.copy(_b); } return true; }
  muzzleAt(out) { return out.setFromMatrixPosition(this.rig.node('muzzle').matrixWorld); }
  fire() {
    const s = this.shot, M = this.def.mortar, from = this.muzzleAt(new Vector3()), pos = s.P.toWorld(s.at, new Vector3()); this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'mortar', time: s.T, pos: pos.clone() }); const sh = this.sys.hazards.lob(this, { from, P: s.P, at: s.at, T: s.T, gravity: s.g, radius: M.radius, damage: M.damage }); const dir = sh.p.vel.clone().normalize();
    this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'thumper', muzzle: from.clone(), dir }); this.sys.sound('thumper_incoming', { pos, platform: s.P, delay: Math.max(0, s.T - 1), volume: 0.9 }); this.recoil.kick(6); this.body.hs.kick(-2); this.body.fl.kick(1.6, 0, 0); this.eyeBoost = 1; this.spinTo += Math.PI / 3; if (this.dist < 40) this.ctx.cameraRig.shake(0.1, { pos: from, radius: 36 });
  }

  // ── getting hurt
  flinch(dir, a, info) { this.body.hit(dir, clamp(a / 28, 0.3, 2) * force(info)); this.recoil.kick(a * 0.02); if (info.zone === 'core') this.eyeBoost = 1; if (a > 50 || info.type === 'explosive' || info.weapon === 'longbow' || (info.zone === 'core' && a > 30)) this.stagger(0.7); }
  deathDelay(i) { this.final = i.zone === 'core' ? 'cook' : 'sag'; if (i.type === 'explosive') return 0; if (this.final === 'cook') { const n = this.rig.node('core'); this.jet = this.sys.fx('spark_shower', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), normal: new Vector3(0, 1, 0), life: 0.7, platform: this.platform }); return 0.55; } return this.rng.range(0.3, 0.6); }
  collapse() { this.jet?.stop?.(); this.jet = null; if (this.final === 'cook') { const p = new Vector3().setFromMatrixPosition(this.rig.node('core').matrixWorld); this.ctx.combat.explode({ pos: p, radius: 4, damage: 60, team: 'neutral', source: this, kind: 'medium', weapon: 'magazine', platform: this.platform }); this.info = { ...this.info, type: 'explosive', origin: p.clone().setY(p.y - 0.3) }; } super.collapse(); }
  wreckage(i) { const o = super.wreckage(i); if (o.breaks !== 'all') { const L = this.rng.shuffle(['femur_a', 'femur_b', 'femur_c', 'tibia_a', 'tibia_b', 'tibia_c', 'tube']); o.breaks = L.slice(0, this.rng.int(1, 3)); o.stiff = 0.35; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 16); this.vy = -8; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (this.pos.y > this.floorY) { this.vy -= 22 * dt; this.pos.y = Math.max(this.floorY, this.pos.y + this.vy * dt); if (this.pos.y === this.floorY) { this.vy = 0; this.body.land(this._sync(), 1.1); this.sys.impact(this, 0.9); this.low = 1.4; this.stT = 0; } return false; } this.low = damp(this.low, 0.1, 5, dt); return this.stT > 0.6; }
  landed() { this.body.land(this._sync(), 0.7); this.sys.impact(this, 0.4); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, n = (x) => this.rig.node(x), live = this.alive, dying = this.mode === 'dying'; B.clearPose(); b.air = this.airborne || (this.mode === 'intro' && (this.intr === 'climb' || this.pos.y > this.floorY)); b.tuck = b.air ? 0.4 : 0; if (this.stun > 0 && live) { p.pitch = -0.12; p.roll = noise1(this.t * 9, 2) * 0.14; } if (dying) { this.low = damp(this.low, 1.9, 5, dt); p.roll = noise1(this.t * 14, 3) * 0.2; } b.low = this.low; B.update(dt, b); B.finish(b);
    // Tube: up and on the target when dug in, folded forward over the front legs on the march.
    const up = live && this.dug && this.st !== 'reload', know = this.aware && this.lostT < 8, yw = this.dug ? this.want ?? (know ? this.bearing : this.yaw) : this.yaw, rc = this.recoil.update(dt); if (live) { this.turn = dampAngle(this.turn, yw, this.dug ? 6 : 4, dt); this.el = damp(this.el, up ? this.lay ?? STEEP : this.st === 'reload' ? -0.06 : FOLD, up ? 7 : 5, dt); } else this.el = damp(this.el, -0.12, 5, dt);
    _q.copy(B.Q).conjugate(); pyr(0, wrapPi(this.turn - this.yaw), 0, n('turret').quaternion).premultiply(_q); const back = Math.max(0, rc), c = Math.cos(this.el), s = Math.sin(this.el), R = this.rig.rest('tube'), O = this.rig.rest('turret'); pyr(this.el - back * 0.02, 0, 0, n('tube').quaternion); n('tube').position.set(0, R.y - O.y - back * 0.09 * s, R.z - O.z + back * 0.09 * c);
    // Hatch and magazine.
    this.lid = damp(this.lid, live ? (this.stun > 0 ? this.lid : this.wantLid) : dying && this.final === 'cook' ? 1 : 0, 9, dt); pyr(-1.9 * this.lid, 0, 0, n('hatch').quaternion); const C = this.rig.rest('core'); n('core').position.set(0, C.y - O.y + 0.3 * smoothstep(0.25, 1, this.lid), C.z - O.z); this.spin = damp(this.spin, this.spinTo + (this.st === 'reload' ? this.stT * 2.2 : 0), 8, dt); pyr(0, this.spin, 0, n('core').quaternion); if (this.weak) this.weak.enabled = this.lid > 0.45; const k = this.rig.look; if (k) k.core = dying && this.final === 'cook' ? 12 : this.farGlow * (1.2 + 6 * clamp01(this.lid) + (this.st === 'salvo' ? 2 : 0) + 0.4 * Math.sin(this.t * 5));
  }
}
const DOWN = new Vector3(0, -1, 0);
