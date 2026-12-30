// Mason: a walking scaffold with a hod on its back. It wears the wall: a coat of sawn salt that takes everything first, and melts, slowly in the rain and at once under a spout. It takes blocks out of the nearest stone and throws them, and it puts stones back where the player has made a door.
// Without its coat it is poles and couplers. Close in, the maul.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js'; import { STAGES } from './minster.js'; import { CLASSES } from './nav.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 0.965, crouchDrop: 0.46, stride: (v) => clamp(0.58 + 0.33 * v, 0.62, 1.6), duty: [0.7, 0.54], lift: 0.1, bob: 0.02, sway: 0.1, twist: 0.08, walk: 1.5, run: 3, kick: 1.3, hunch: 0.05, crouchHunch: 0.35, toeOut: 0.2, stepTime: 0.44, springK: 150, springC: 11, lean: 0.8, headMax: 1, crouchRate: 7 };
/** Its coat, in the order in which it goes. Kinds of stone it takes from and lays. */
const COATS = ['coat_tl', 'coat_r', 'coat_p', 'coat_l', 'coat_tr', 'coat_b', 'coat_c'], KINDS = new Set(['wall', 'pier', 'tomb', 'screen']), LOADS = ['load_1', 'load_2', 'load_3'];

export class Mason extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.55 + 0.35 * k); const d = this.dist; if (d < 11) this.ctx.cameraRig.shake(0.04 * (1 - d / 11) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    /** What its coat still takes. */ this.coatHp = this.coatMax = this.def.coat.health * this.ctx.difficulty.health; this.coated = true; this.worn = 0; this.rinse = 0; /** Blocks in the hod. */ this.loads = this.def.hod.start; this.inHand = false; /** {kind: 'take' | 'lay', stone, x, y, z (where it stands for it), face}. */ this.job = null; this.tokenKind = 'heavy'; this.crouch = 0; this.wantCrouch = 0; this.repath = 0; this.throwCd = this.rng.range(0.6, 1.5); this.meleeCd = 0; this.layCd = this.rng.range(3, this.def.lay.every); this.takeCd = 0; this.gazeYaw = 0; this.gazePitch = 0; this.jolt = new SpringV(140, 10); this.maulP = 2.2; this.maulY = 0; this.at = new Vector3(); this.struck = false; this.knockT = 0; this.shiver = new Spring(170, 11); this.rig.node('block').scale.setScalar(0);
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.7, surface: 'timber' });
    this.boxes = [{ node: n('head'), type: 'sphere', c: [0, 0.12, -0.04], r: 0.19, zone: 'head', mult: 2 }, { node: n('chest'), type: 'box', c: [0, 0.27, 0], s: [0.92, 0.66, 0.78], zone: 'body', mult: 1, surface: 'timber' }, { node: n('pelvis'), type: 'box', c: [0, -0.02, 0], s: [0.68, 0.36, 0.62], zone: 'body', mult: 1, surface: 'timber' }, { node: n('hod'), type: 'box', c: [0, 0.38, 0.14], s: [0.7, 0.72, 0.36], zone: 'body', mult: 0.8, surface: 'timber' }, ...['l', 'r'].flatMap((s) => { const k = s === 'l' ? -1 : 1; return [limb(`upperarm_${s}`, [0.05 * k, -0.18, 0.04], 0.13, 0.5), limb(`forearm_${s}`, [-0.03 * k, -0.14, -0.15], 0.12, 0.5), limb(`thigh_${s}`, [0.03 * k, -0.2, -0.06], 0.14, 0.5), limb(`shin_${s}`, [0, -0.2, 0.08], 0.11, 0.6)]; })]; for (const b of this.boxes) b.bare = b.surface; this._skin(); return this.boxes;
  }
  /** What a shot strikes sounds and looks like what is on the outside. */
  _skin() { for (const b of this.boxes) if (b.zone !== 'head') b.surface = this.coated ? 'saltstone' : b.bare; }
  mid() { return 1.1 - this.crouch * 0.35; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 2.0 - this.crouch * 0.35, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  turnRate() { return this.st === 'melee' ? (this.stT > this.windT * 0.7 ? 0.4 : 3.2) : this.st === 'heave' ? 2.6 : this.def.turn; }
  get pace() { return this.coated ? 1 : this.def.coat.slow; }
  tele(kind, time, o) { this.ctx.events.emit('enemy:telegraph', { enemy: this, kind, time, ...o }); }
  tell(stage, pos, stone = null) { this.ctx.events.emit('enemy:block', { enemy: this, stage, pos, stone }); }

  // ── the coat
  /** Water on it, once a tick: called by Minster.tick(). */
  onWet(w, dt) { this.rinse = damp(this.rinse, w === 'stream' ? 1 : w ? 0.35 : 0, 6, dt); if (!w || !this.coated) return; this._wear((this.coatMax * dt) / (w === 'stream' ? this.def.coat.stream : this.def.coat.rain)); }
  /** So much of it is gone. Its stones drop off one after the other; with the last of them it is bare. */
  _wear(a) {
    if (!this.coated) return; this.coatHp -= a; const n = Math.min(COATS.length, Math.floor((1 - Math.max(0, this.coatHp) / this.coatMax) * COATS.length + 1e-6)); while (this.worn < n) { const o = this.rig.node(COATS[this.worn++]), pos = _v.setFromMatrixPosition(o.matrixWorld).clone(); this.sys.fx('coat_wash', { pos, normal: UP.clone(), scale: 0.7, platform: this.platform, node: o }); this.shiver.kick(2); }
    if (this.coatHp <= 0) { this.coatHp = 0; this.coated = false; this._skin(); this.eyeBoost = 1.6; this.jolt.kick(5, 0, 2); this.ctx.events.emit('enemy:coat', { enemy: this, on: false, pos: this.centre(new Vector3()) }); if (this.mode === 'live' && !this.toss) this.stagger(0.8); }
  }
  damage(info) {
    if (!this.alive || this.mode === 'wait') return { dealt: 0 }; if (this.coated && info.type !== 'script') { const took = Math.min(this.coatHp, info.amount), rest = info.amount - took; this.hurtT = 0; this.wake(); this.shiver.kick(clamp(took / 14, 0.3, 3)); if (info.zone !== undefined && info.weapon !== 'spout') this.ctx.events.emit('enemy:hurt', { enemy: this, zone: 'coat', point: info.point ?? this.centre(new Vector3()) }); this._wear(took); if (rest <= 0) return { dealt: took, killed: false, blocked: false }; const r = super.damage({ ...info, amount: rest }); return { ...r, dealt: took + (r.dealt ?? 0) }; } return super.damage(info);
  }
  /** Poles do not stop much. */
  armour(info) { return this.coated || info.weapon === 'fall' || info.weapon === 'spout' ? 1 : this.def.coat.weak; }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.3; this.throwCd -= dt; this.meleeCd -= dt; this.layCd -= dt; this.takeCd -= dt; this.repath -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 7, dt);
    if (!this.aware) { this.wantCrouch = 0.1; this.face = null; this.speed = 0; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'idle': this.set('press'); break;
      case 'press': {
        this.wantCrouch = 0; if (this.dist < d.maul.range - 0.3 && level && off < 0.8 && this.meleeCd <= 0 && this.canSee && D.ask(this, 'heavy')) { this.halt(); this.set('melee'); this.struck = false; this.windT = d.maul.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.tele('melee', this.windT); break; }
        if (this.loads > 0 && this.throwCd <= 0 && this.dist > d.heave.min && this.dist < d.heave.max && this.canHit && off < 0.45 && this._aim() && D.ask(this, 'heavy')) { this.halt(); this.set('heave'); this.windT = d.heave.time / Math.sqrt(Math.min(1.2, tempo)); this.flight = clamp(0.5 + this.dist * 0.042, 0.7, 1.35); this.eyeBoost = 1.2; const pos = this.mark.P.toWorld(this.at, new Vector3()); this.tele('block', this.windT, { pos: pos.clone() }); this.ring = this.sys.fx('telegraph_circle', { pos, normal: UP.clone(), radius: d.heave.radius, time: this.windT + this.flight, platform: this.mark.P }); break; }
        if (this.layCd <= 0 && this.dist > 3.5) { const j = this._find('lay'); if (j) { this._start(j); break; } this.layCd = 1.2; } if (this.loads <= 0 && this.takeCd <= 0) { const j = this._find('take'); if (j) { this._start(j); break; } this.takeCd = 1.5; }
        if (this.loads > 0 && this.canHit && this.dist > d.heave.min && this.dist < 13 && this.throwCd < 1.5 && (this.patience = (this.patience ?? 0) + dt) < 2.4) { this.halt(); this.speed = 0; this.face = this.bearing; this.repath = 0; break; } /* near enough: it waits there for its turn */
        if (this.repath <= 0) { this.repath = r.range(0.35, 0.6); if (this.dist < 1.8 && level) this.halt(); else if (this.sys.reach(this, T.feet, 3)) this.go(T.feet.x, T.feet.y, T.feet.z, d.walk); else if (!this.going) this._near(); } this.speed = this.going ? (this.dist > 12 || !this.canSee ? d.run : d.walk) * this.pace : 0; this.face = this.canSee && this.dist < 9 ? this.bearing : this.going ? null : this.lostT < 6 ? this.bearing : this.face; break; }
      case 'heave': { const u = this.stT / this.windT; this.speed = 0; this.face = this.bearing; this.wantCrouch = u < 0.5 ? 0.35 : 0; if (u > 0.3 && !this.inHand) { this.inHand = true; this.loads--; } if (u < 0.6 && this._aim()) this.ring?.set?.({ pos: this.mark.P.toWorld(this.at, _w).clone() }); if (u >= 1) { this.throw(); this.set('after'); } break; }
      case 'after': this.speed = 0; if (this.stT > 0.55) { D.release(this); this.throwCd = r.range(...d.heave.rest) / tempo; this.patience = 0; this.set('press'); } break;
      case 'melee': { this.speed = 0; if (this.stT < this.windT * 0.75) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'mason', muzzle: new Vector3().setFromMatrixPosition(this.rig.node('maul_tip').matrixWorld), dir: this.platform.dirToWorld(_v.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), new Vector3()) }); if (this.sys.strike(this, { range: d.maul.range + 0.2, arc: 0.85, amount: d.maul.damage, knock: d.maul.knock, up: 2.8, weapon: 'mason' })) this.ctx.cameraRig.shake(0.4); else this.sys.impact(this, 0.45); } if (this.stT > this.windT + 0.7) { D.release(this); this.meleeCd = r.range(1, 1.8) / tempo; this.set('press'); } break; }
      case 'walk': { const j = this.job; this.wantCrouch = 0; this.speed = d.run * this.pace; this.face = null; if (!j || !this._valid(j) || this.stT > 9 || (this.dist < 2.4 && this.canSee)) { this._drop(1.5); break; } if (Math.hypot(this.pos.x - j.x, this.pos.z - j.z) < 0.5) { this.halt(); this.set(j.kind); this.knockT = 0; this.windT = j.kind === 'take' ? d.hod.time : d.lay.time; if (j.kind === 'lay') this.tele('lay', this.windT, { pos: j.at.clone() }); break; } if (!this.going && !this.needPath) { if (this.stT > 0.5) this._drop(2.5); else this.go(j.x, j.y, j.z, d.run); } break; }
      case 'take': case 'lay': { const j = this.job; this.speed = 0; if (!j || !this._valid(j)) { this._drop(1); break; } this.face = j.face; this.wantCrouch = this.st === 'lay' ? 0.55 : 0.2; if (this.stT > this.windT) { this.st === 'take' ? this._take(j) : this._lay(j); this._drop(0); } break; }
    }
  }
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), this.pos.y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 8, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); } }

  // ── stones
  _start(j) { this.job = j; this.halt(); this.set('walk'); this.go(j.x, j.y, j.z, this.def.run); }
  _drop(cd) { const k = this.job?.kind; this.job = null; if (k === 'take') this.takeCd = Math.max(this.takeCd, cd); else if (k === 'lay') this.layCd = Math.max(this.layCd, cd); this.halt(); this.repath = 0; if (this.st !== 'idle') this.set('press'); }
  _valid(j) { const i = STAGES.indexOf(j.stone.stage); if (j.kind === 'take') return i >= 0 && i < 3; return i > 0 && this._clear(j.stone); }
  /** Nobody stands where it would come to stand: not the player, not one of its own; and no water runs there. */
  _clear(s) { const b = s.def.box, f = this.T.feet, over = (p, m) => p.x > b[0] - m && p.x < b[3] + m && p.z > b[2] - m && p.z < b[5] + m && p.y > b[1] - 1.5 && p.y < b[4] + 0.5; if (over(f, 0.5)) return false; for (const r of this.sys.alive) if (r !== this && r.platform === this.platform && over(r.pos, 0.3 + r.def.gap * 0.6)) return false; this.platform.toWorld(_v.set((b[0] + b[3]) / 2, b[4] + 0.1, (b[2] + b[5]) / 2), _w); return this.ctx.physics.melt?.wet?.(_w) !== 'stream'; }
  /** The nearest stone to take from, or a gone one (or one that is going) to put a stage back on, with a place beside it that it can walk to. Never one that is part of the way. */
  _find(kind) {
    const L = this.ctx.convoyArt?.stones?.list, N = this.nav, p = this.pos, c = this.cls, P = this.platform; if (!L?.length) return null; const n0 = N.nearest(c, p.x, p.y, p.z, 1.5); if (n0 < 0) return null; const comp = N.comp[c][n0], far = kind === 'take' ? this.def.hod.reach : this.def.lay.reach, R = CLASSES[c].R + 0.32; let best = null, bs = 1e9;
    for (const s of L) {
      if (s.platform !== P.id || !KINDS.has(s.kind) || s.def.way || s.def.hold) continue; const i = STAGES.indexOf(s.stage), b = s.def.box; if (kind === 'take' ? i > 2 : i < (this.def.lay.from ?? 3)) continue; if (b[1] > p.y + 1.2 || b[4] < p.y + 0.4) continue; const cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, d = Math.hypot(clamp(p.x, b[0], b[3]) - p.x, clamp(p.z, b[2], b[5]) - p.z); if (d > far || d >= bs) continue; if (kind === 'lay' && !this._clear(s)) continue;
      let at = null, as = 1e9; for (const [x, z] of [[b[0] - R, clamp(p.z, b[2], b[5])], [b[3] + R, clamp(p.z, b[2], b[5])], [clamp(p.x, b[0], b[3]), b[2] - R], [clamp(p.x, b[0], b[3]), b[5] + R]]) { const n = N.nearest(c, x, p.y, z, 0.7, comp); if (n < 0) continue; N.nodePos(n, _v); if (kind === 'lay' && _v.x > b[0] - R + 0.15 && _v.x < b[3] + R - 0.15 && _v.z > b[2] - R + 0.15 && _v.z < b[5] + R - 0.15) continue; /* not in its own wall */ if (this.nav.minster && this.sys.minster.bad(P, _v.x, _v.y, _v.z)) continue; const q = Math.hypot(_v.x - p.x, _v.z - p.z); if (q < as) { as = q; at = { x: _v.x, y: _v.y, z: _v.z }; } } if (!at) continue; const s1 = d + (kind === 'lay' ? (3 - i) * 3 : 0); if (s1 >= bs) continue; bs = s1; const tx = clamp(at.x, b[0], b[3]), tz = clamp(at.z, b[2], b[5]); best = { kind, stone: s, ...at, face: Math.atan2(at.x - tx, at.z - tz), at: P.toWorld(new Vector3(tx, Math.min(b[4], p.y + 1.1), tz)) }; void cx; void cz;
    } return best;
  }
  _stage(s, i) { this.ctx.convoyArt?.stones?.set?.(this.platform.id, s.id, STAGES[i], { by: 'enemy', seconds: 0.4 }); }
  _take(j) { this._stage(j.stone, Math.min(3, STAGES.indexOf(j.stone.stage) + 1)); this.loads = Math.min(3, this.loads + this.def.hod.blocks); this.throwCd = Math.max(this.throwCd, 0.5); this.jolt.kick(3, 0, 0); this.tell('take', j.at.clone(), j.stone.id); }
  _lay(j) { this._stage(j.stone, Math.max(0, STAGES.indexOf(j.stone.stage) - 1)); this.layCd = this.def.lay.every / Math.sqrt(this.ctx.difficulty.tempo); this.jolt.kick(-2, 0, 0); this.tell('lay', j.at.clone(), j.stone.id); }

  // ── the block it throws
  /** Where it is to come down: a little ahead of the player, on whatever they stand on. */
  _aim() { const p = this.sys.player, P = p.platform ?? (this.mark?.P.enabled ? this.mark.P : this.platform), v = this.sys.view(P), m = (this.mark ??= { P }); if (this.astray) return false; m.P = P; this.at.copy(v.feet).addScaledVector(p.vel, 0.4); if (P === this.platform) { const f = this.nav.floor(this.at.x, this.at.z, v.feet.y, 0.5, 2.5); if (f === f) this.at.y = f; else this.at.copy(v.feet); } return true; }
  _unring() { this.ring?.stop?.(); this.ring = null; }
  throw() {
    const from = new Vector3().setFromMatrixPosition(this.rig.node('block').matrixWorld), H = this.def.heave, P = this.mark.P, ring = this.ring; this.ring = null; this.inHand = false; this.tell('throw', from.clone()); this.ctx.events.emit('enemy:fire', { enemy: this, weapon: 'mason', muzzle: from.clone(), dir: P.toWorld(this.at, new Vector3()).sub(from).normalize() });
    const sh = this.sys.hazards.lob(this, { from, P, at: this.at, T: this.flight, gravity: H.gravity, radius: H.radius, damage: H.damage, kind: 'block', ring: ring ?? undefined, land: (pos) => this.land_(pos) }); sh.p.radius = 0.2; this.body.leanP.kick(-2); this.body.hs.kick(1); this.jolt.kick(-4, 0, 0);
  }
  /** It has come down: 28 within two metres, less towards the edge, and not through a wall. */
  land_(pos) {
    const H = this.def.heave, p = this.sys.player, c = this.ctx; c.cameraRig.shake(0.28, { pos, radius: 18 }); this.tell('land', pos.clone()); if (!p.alive) return; const d = Math.max(0, Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) - 0.35); if (d > H.radius || Math.abs(p.pos.y - pos.y) > 2 || !c.physics.clearLine(_v.copy(pos).setY(pos.y + 0.6), p.chest)) return;
    const dir = new Vector3(p.pos.x - pos.x, 0, p.pos.z - pos.z); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize(); c.combat.damage(c.player.target, { amount: H.damage * (1 - 0.45 * (d / H.radius)), point: p.chest.clone(), normal: dir.clone().negate(), dir, zone: 'body', weapon: 'mason', team: 'enemy', source: this, type: 'melee', impulse: 4, origin: pos.clone() }); c.player.knockback?.(dir.clone().multiplyScalar(4).setY(2.2));
  }

  // ── getting hurt
  flinch(dir, a, info) { this.body.hit(dir, clamp(a / 45, 0.12, 1.6) * force(info), info.zone, this.sideOf(info.point)); this.jolt.kick(a * 0.012, 0, 0); if (a > 100 || info.type === 'explosive' || (info.weapon === 'longbow' && a > 45) || ((this.st === 'lay' || this.st === 'take') && a > 40)) this.stagger(clamp(0.4 + a / 280, 0.45, 1)); else if (info.zone === 'head') this.eyeBoost = Math.max(this.eyeBoost, 0.6); }
  cancel() { this._unring(); if (this.inHand) { this.inHand = false; this.loads = Math.min(3, this.loads + 1); } this.job = null; if (this.st !== 'idle') this.set('press'); this.repath = 0; this.throwCd = Math.max(this.throwCd, 0.5); this.layCd = Math.max(this.layCd, 2.5); }
  recovered() { this.repath = 0; } blocked() { if (this.job) this._drop(3); this.repath = 0.4; }
  flushed() { if (this.st !== 'idle' && this.st !== 'press') { this.sys.director.release(this); this.cancel(); } }
  onAware() { this.eyeBoost = 1.4; this.repath = 0; }
  cleanup() { this._unring(); this.job = null; }
  deathDelay(i) { if (i.type === 'explosive' || i.weapon === 'load') return 0; this.final = 'kneel'; return this.rng.range(0.6, 0.9); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = r.shuffle(['hod', 'forearm_r', 'upperarm_l', 'shin_l', 'thigh_r', 'head']).slice(0, r.int(2, 3)); if (!o.breaks.includes('hod')) o.breaks.push('hod'); o.stiff = 0.35; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; this.down = false; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.body.land(this._sync(), 1); this.crouch = 1; this.sys.impact(this, 1); this.ctx.cameraRig.shake(0.32, { pos: this.centre(new Vector3()), radius: 26 }); } return false; } this.crouch = damp(this.crouch, this.stT > 0.4 ? 0.1 : 1, 5, dt); return this.stT > 0.9; }
  landed() { this.body.land(this._sync(), 0.9); this.sys.impact(this, 0.8); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, n = (x) => this.rig.node(x), live = this.alive, t = this.stT, st = live ? this.st : '', haul = (this.mode === 'intro' && this.intr === 'climb') || this.haul?.st === 'climb'; B.clearPose(); b.air = haul || (this.mode === 'intro' && !this.down && this.intr === 'drop') || this.airborne; b.tuck = b.air ? 0.3 : 0; b.crouch = this.crouch;
    const know = this.aware && live && st !== 'take' && st !== 'lay', at = this.canSee ? T.chest : _v.copy(this.last).setY(this.last.y + 1.2), tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.3, this.id) * 0.5, pt = know ? Math.atan2(at.y - this.pos.y - 1.8, Math.hypot(tx, tz) || 1) : -0.25; this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-8 * dt)); this.gazePitch = damp(this.gazePitch, pt, 8, dt); b.aimYaw = clamp(this.gazeYaw, -0.6, 0.6); b.aimPitch = clamp(this.gazePitch, -0.4, 0.4); b.aimW = know && this.stun <= 0 ? 0.25 : 0.05; b.look.yaw = clamp(this.gazeYaw, -1.1, 1.1); b.look.pitch = clamp(this.gazePitch, -0.7, 0.6); b.look.w = live ? 0.95 : 0;
    const j = this.jolt.update(dt), sh = this.shiver.update(dt); p.cPitch += j.x * 0.045; p.cRoll += j.z * 0.05; p.sPitch -= 0.05; // bent a little under the hod
    if (this.rinse > 0.5) { p.cRoll += noise1(this.t * 11, 2) * 0.05; p.sPitch -= 0.14 * this.rinse; p.hPitch -= 0.15; }
    // The maul: over its shoulder, up behind its head and down; or tapping at a stone.
    let mp = 2.25, my = 0.12, hx = -0.06, hy = -0.26, hz = -0.3, lift = 0; const R = B.arms.r; if (st === 'melee') { const u = t / (this.windT || 0.5); mp = keys(u, [[0, 2.25], [0.4, 2.9], [0.78, 3.05], [1.02, -0.35], [1.6, -0.3], [2.3, 2.25]]); hy = keys(u, [[0, -0.26], [0.75, 0.28], [1.02, -0.45], [1.6, -0.4], [2.3, -0.26]]); hz = keys(u, [[0, -0.3], [0.75, 0.02], [1.02, -0.62], [1.6, -0.55], [2.3, -0.3]]); hx = keys(u, [[0, -0.06], [0.75, 0.02], [1.02, -0.3], [2.3, -0.06]]); p.cYaw += keys(u, [[0, 0], [0.75, -0.42], [1.02, 0.4], [2.3, 0]]); p.sPitch += keys(u, [[0, 0], [0.75, 0.2], [1.02, -0.36], [1.5, -0.3], [2.3, 0]]); p.y += keys(u, [[0, 0], [0.75, 0.03], [1.02, -0.14], [2.3, 0]]); }
    else if (st === 'take') { const k = (t * 2.6) % 1; mp = keys(k, [[0, 0.5], [0.55, 1.7], [0.8, 0.1], [1, 0.5]]); hy = keys(k, [[0, -0.2], [0.55, 0.05], [0.8, -0.22], [1, -0.2]]); hz = keys(k, [[0, -0.42], [0.55, -0.2], [0.8, -0.55], [1, -0.42]]); p.cYaw += keys(k, [[0, 0], [0.55, -0.2], [0.8, 0.18], [1, 0]]); if (k < this.knockT) { this.sys.step(this, this.pos, 0.3); this.shiver.kick(1.5); } this.knockT = k; }
    else if (st === 'lay') { const u = clamp01(t / this.windT); p.sPitch -= 0.35 * keys(u, [[0, 0], [0.3, 1], [0.8, 1], [1, 0.2]]); const k = u > 0.55 ? ((u - 0.55) * 6) % 1 : 0; mp = u > 0.55 ? keys(k, [[0, 0.2], [0.5, 1], [0.8, -0.1], [1, 0.2]]) : 2.25; if (u > 0.55) { hy = -0.35; hz = -0.5; } }
    // The throw: left hand back over the shoulder into the hod, the block up, and over.
    const L = B.arms.l; let lx = -0.1, ly = -0.55, lz = -0.12 - Math.cos(B.phase * 6.2832) * 0.2 * clamp01(B.speed / 2), hold = 0; if (st === 'heave') { const u = clamp01(t / this.windT); lift = 1; lx = keys(u, [[0, -0.1], [0.3, 0.1], [0.45, 0.02], [0.85, -0.02], [1, 0.06]]); ly = keys(u, [[0, -0.55], [0.3, 0.46], [0.5, 0.66], [0.85, 0.7], [1, 0.52]]); lz = keys(u, [[0, -0.12], [0.3, 0.32], [0.5, 0.12], [0.85, 0.24], [1, -0.4]]); hold = u > 0.3 ? 1 : 0; p.sPitch += keys(u, [[0, 0], [0.3, 0.06], [0.85, 0.3], [1, -0.12]]); p.cYaw += keys(u, [[0, 0], [0.3, 0.2], [0.85, 0.42], [1, -0.25]]); p.cRoll += keys(u, [[0, 0], [0.5, 0.06], [1, 0]]); } else if (st === 'after') { const u = clamp01(t / 0.55); lx = 0.1 * (1 - u) - 0.1 * u; ly = keys(u, [[0, 0.4], [0.3, -0.3], [1, -0.55]]); lz = keys(u, [[0, -0.55], [0.3, -0.5], [1, -0.12]]); p.sPitch -= 0.32 * (1 - smoothstep(0.15, 1, u)); p.cYaw -= 0.35 * (1 - u); }
    else if (st === 'lay') { lx = 0.12; ly = -0.5; lz = -0.5; hold = t / this.windT < 0.55 && this.loads > 0 ? 0.85 : 0; } if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 1.8); p.sPitch -= 0.2 * k; p.cRoll += noise1(this.t * 3.4, 7) * 0.2 * k; p.hPitch -= 0.3 * k; } if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 1.5); b.crouch = 1.1 * this.sag; p.sPitch -= 0.36 * this.sag; p.hPitch -= 0.6 * this.sag; p.cRoll += noise1(this.t * 9, 3) * 0.12; } B.torso(dt, b);
    this.maulP = damp(this.maulP, mp, st === 'melee' || st === 'take' ? 40 : 10, dt); this.maulY = damp(this.maulY, my, 10, dt); _h.set(hx, hy, hz).applyQuaternion(B.CQ).add(R.S); pyr(this.maulP, this.maulY, 0, _qa).premultiply(_q.copy(B.CQ)); _pole.set(0.9, -0.5, 0.4).applyQuaternion(B.CQ); if (haul) this._hold(1, _h); B.arm('r', _h, _qa, _pole);
    _p.set(lx, ly, lz).applyQuaternion(B.CQ).add(L.S); pyr(lift ? 0.9 : 0.1, 0.15, 0, _qb).premultiply(_q.copy(B.CQ)); _pole.set(-0.9, -0.3, 0.5).applyQuaternion(B.CQ); if (haul) this._hold(-1, _p); B.arm('l', _p, _qb, _pole);
    const k = n('block'); if (!k.userData.loose) { const s = hold > 0 && live ? hold : 0; k.scale.setScalar(s); if (s) { _v.set(0.02, 0, -0.24).applyQuaternion(_qb).add(L.H); k.position.copy(_v); k.quaternion.copy(_qb); } } for (let i = 0; i < 3; i++) { const o = n(LOADS[i]); o.scale.setScalar(damp(o.scale.x, i < this.loads ? 1 : 0, 14, dt)); if (o.scale.x < 0.02) o.scale.setScalar(0); }
    // The coat: a stone shrinks a little as it wears, and goes all at once.
    const whole = 1 - Math.max(0, this.coatHp) / this.coatMax, step = 1 / COATS.length; for (let i = 0; i < COATS.length; i++) { const o = n(COATS[i]); if (o.userData.loose) continue; const wear = clamp01((whole - (i - 1) * step) / (2 * step)), want = i < this.worn ? 0 : 1 - 0.13 * wear; const s = want < o.scale.x ? (want ? damp(o.scale.x, want, 5, dt) : Math.max(0, o.scale.x - dt * 6)) : want; o.scale.setScalar(s); if (s) o.rotation.set(0, 0, sh * 0.004 * (i % 2 ? 1 : -1)); }
    pyr(-0.02 - this.af_(B) * 0.02 + noise1(this.t * 1.2, 5) * 0.02, 0, sh * 0.006, n('hod').quaternion); B.finish(b);
  }
  af_(B) { return clamp(B.af, -4, 4); }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  late() { const k = this.rig.look; if (k) k.core = (1.6 + 0.3 * noise1(this.t * 6, 3)) * this.farGlow; }
}
