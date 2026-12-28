// Registrar: a clerk of nearly a tonne with a steel ledger the size of a door. It carries the book shut in front of it and nothing gets through; it opens it, spikes it to the floor and a wall
// two metres wide stands there, for the others. While the book stands (or once it is broken) there is nothing in front of the registrar, and it comes at whoever is in the way of its work.
import { Vector3, Quaternion } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { Biped } from './biped.js'; import { Robot } from './robot.js'; import { pyr, keys } from './ik.js'; import { force } from './parts.js';

const _p = new Vector3(), _h = new Vector3(), _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), _qi = new Quaternion(), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 0.965, crouchDrop: 0.42, stride: (v) => clamp(0.72 + 0.4 * v, 0.8, 2.3), duty: [0.66, 0.5], lift: 0.13, bob: 0.03, sway: 0.08, twist: 0.11, walk: 1.9, run: 5.4, kick: 0.95, hunch: 0.12, crouchHunch: 0.45, toeOut: 0.17, stepTime: 0.42, springK: 155, springC: 12, lean: 0.85, headMax: 0.95, crouchRate: 7 };
/** The ledger stands this far in front of it, centre to centre. The middle of the book is this high above its foot. */
const AHEAD = 0.98, MIDDLE = 0.82, AXES = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

export class Registrar extends Robot {
  build() {
    this.body = new Biped(this.rig, GAIT, (l, k) => { this.sys.step(this, l.pos, 0.6 + 0.3 * k); const d = this.dist; if (d < 12) this.ctx.cameraRig.shake(0.035 * (1 - d / 12) * (0.6 + k)); }); this.b = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0, crouch: 0, air: false, tuck: 0, aimYaw: 0, aimPitch: 0, aimW: 0, look: { yaw: 0, pitch: 0, w: 1 }, nav: this.nav }; this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw);
    const L = this.def.ledger; /** held (in front of it), planted (a wall of its own), gone (broken) */ this.ledger = 'held'; /** What the ledger still takes. */ this.ledgerHp = this.ledgerMax = L.health * this.ctx.difficulty.health; /** Where it stands: feet of the book and which way it faces, hall space. */ this.wall = { pos: new Vector3(), yaw: 0, t: 0, c: null }; this.open = 0;
    this.tokenKind = 'heavy'; this.crouch = 0; this.wantCrouch = 0; this.repath = 0; this.gunCd = this.rng.range(0.6, 1.5); this.meleeCd = 0; this.plantCd = this.rng.range(1.2, 2.6); this.gazeYaw = 0; this.gazePitch = 0; this.rec = new Spring(120, 10); this.jolt = new SpringV(140, 10); this.shock = new SpringV(190, 11); this.struck = false; this.fired = false; this.ink = 0; this.lp = new Vector3(); this.lq = new Quaternion(); this.fresh = true;
  }
  hitboxes() {
    const n = (x) => this.rig.node(x), limb = (name, c, r, h) => ({ node: n(name), type: 'capsule', c, r, h, zone: 'limb', mult: 0.7, surface: 'armor' }); this.covers_ = [{ node: n('ledger'), type: 'box', c: [-0.5, 0, 0], s: [1.0, 1.6, 0.21], zone: 'ledger', mult: 1, surface: 'shield' }, { node: n('leaf'), type: 'box', c: [0.5, 0, -0.05], s: [1.0, 1.6, 0.21], zone: 'ledger', mult: 1, surface: 'shield' }];
    return [...this.covers_, { node: n('head'), type: 'sphere', c: [0, 0.08, -0.06], r: 0.18, zone: 'head', mult: 2 }, { node: n('chest'), type: 'box', c: [0, 0.26, -0.01], s: [0.88, 0.7, 0.62], zone: 'body', mult: 0.8, surface: 'armor' }, { node: n('pelvis'), type: 'box', c: [0, 0, 0], s: [0.5, 0.34, 0.42], zone: 'body', mult: 0.8, surface: 'armor' },
      limb('upperarm_l', [-0.04, -0.18, 0.04], 0.13, 0.5), limb('forearm_l', [0.03, -0.1, -0.15], 0.13, 0.46), limb('upperarm_r', [0.05, -0.18, 0.03], 0.13, 0.5), { node: n('hand_r'), type: 'box', c: [0, 0.03, -0.26], s: [0.28, 0.34, 0.86], zone: 'limb', mult: 0.7, surface: 'armor' }, limb('thigh_l', [-0.02, -0.19, -0.05], 0.15, 0.52), limb('thigh_r', [0.02, -0.19, -0.05], 0.15, 0.52), limb('shin_l', [0, -0.24, 0.07], 0.15, 0.62), limb('shin_r', [0, -0.24, 0.07], 0.15, 0.62)];
  }
  mid() { return 1.1 - this.crouch * 0.3; }
  fireFrom(out) { return out.set(this.pos.x, this.pos.y + 1.45 - this.crouch * 0.3, this.pos.z).applyMatrix4(this.platform.matrix); }
  set(s) { this.st = s; this.stT = 0; }
  turnRate() { return { plant: 5, lift: 5, gun: 2, melee: this.stT > 0.3 ? 0.6 : 4 }[this.st] ?? this.def.turn; }
  tele(kind, time, o) { this.ctx.events.emit('enemy:telegraph', { enemy: this, kind, time, ...o }); }
  tell(stage, o) { this.ctx.events.emit('enemy:ledger', { enemy: this, stage, pos: this.platform.toWorld(_v.set(this.wall.pos.x, this.wall.pos.y + MIDDLE, this.wall.pos.z), new Vector3()), dir: this.platform.dirToWorld(_v.set(-Math.sin(this.wall.yaw), 0, -Math.cos(this.wall.yaw)), new Vector3()), platform: this.platform, ...o }); }
  /** Nothing in front of it: the book stands somewhere else, or is scrap. */
  get bare() { return this.ledger !== 'held'; }

  // ── brain
  think(dt) {
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, d = this.def, L = d.ledger, off = Math.abs(wrapPi(this.bearing - this.yaw)), level = Math.abs(T.feet.y - this.pos.y) < 1.2, W = this.wall; this.gunCd -= dt; this.meleeCd -= dt; this.repath -= dt; if (this.ledger === 'held') this.plantCd -= dt; this.crouch = damp(this.crouch, this.wantCrouch, 7, dt);
    if (!this.aware) { this.wantCrouch = 0.05; this.face = null; return; } if (this.react > 0) { this.react -= dt; this.face = this.bearing; return; }
    switch (this.st) {
      case 'idle': this.set('press'); break;
      case 'press': { // on its way to the player: behind the book at a walk, without it at a run
        this.wantCrouch = 0; const bare = this.bare; if (this.dist < d.melee.range - 0.25 && level && off < 0.8 && this.meleeCd <= 0 && this.canSee && D.ask(this, 'heavy')) { this.halt(); this.set('melee'); this.struck = false; this.windT = d.melee.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1.4; this.tele('melee', this.windT); break; }
        if (!bare && this.plantCd <= 0 && this.dist > 4.6 && this.dist < 17 && this.canSee && !this.sys.player.dashing && this._room()) { this.halt(); this.set('plant'); this.windT = L.time; this.eyeBoost = 1; this.tele('plant', L.time, { pos: this.platform.toWorld(W.pos, new Vector3()) }); break; }
        if (this.ledger === 'planted' && W.t > 2 && this._back()) break;
        if (this.dist > (bare && level ? 4 : 2.6) && this.dist < d.punch.range && this.canHit && off < 0.35 && this.gunCd <= 0 && D.ask(this, 'heavy')) { this.set('gun'); this.fired = false; this.windT = d.punch.time / Math.sqrt(Math.min(1.2, tempo)); this.eyeBoost = 1; this.tele('fire', this.windT); break; }
        if (this.repath <= 0) { this.repath = r.range(0.35, 0.6); if (this.dist < 1.6 && level) this.halt(); else if (this.sys.reach(this, T.feet, 3)) this.go(T.feet.x, T.feet.y, T.feet.z, d.walk); else if (!this.going) this._near(); }
        this.speed = this.going ? (bare ? d.run * (this.ledger === 'gone' ? 1.1 : 1) : this.dist > 14 ? d.walk * 1.5 : d.walk) : 0; this.face = this.canSee && (!bare || this.dist < 5) ? this.bearing : this.going ? null : this.lostT < 6 ? this.bearing : this.face; break; }
      case 'gun': this.speed = this.going && !this.bare ? d.walk * 0.4 : 0; this.face = this.bearing; if (!this.fired && this.stT >= this.windT) { this.fired = true; this.punch(); } if (this.stT > this.windT + 0.5) { D.release(this); this.gunCd = r.range(...d.punch.rest) / tempo; this.set('press'); } break;
      case 'melee': { // a swing of the punch, from the shoulder
        this.speed = 0; if (this.stT < this.windT * 0.75) this.face = this.bearing; if (!this.struck && this.stT >= this.windT) { this.struck = true; this.sys.sound('melee_swing', { node: this.root, rate: 0.55 }); if (this.sys.strike(this, { range: d.melee.range + 0.2, arc: 0.85, amount: d.melee.damage, knock: d.melee.knock, up: 3, weapon: 'punch' })) this.ctx.cameraRig.shake(0.4); } if (this.stT > this.windT + 0.65) { D.release(this); this.meleeCd = r.range(1, 1.8) / tempo; this.set('press'); } break; }
      case 'plant': this.speed = 0; this.wantCrouch = 0.55 * clamp01(this.stT / this.windT); this.face = W.yaw; if (this.stT >= this.windT) { if (this._clearOf(W.pos, W.yaw)) this.plant(); else { this.plantCd = 0.8; this.set('press'); } } break;
      case 'stand': this.speed = 0; this.wantCrouch = 0.3 * (1 - this.stT / 0.45); this.face = W.yaw; if (this.stT > 0.45) { this.repath = 0; this.set('press'); } break;
      case 'fetch': { // back behind the book to take it up again
        this.wantCrouch = 0; this.speed = d.run; this.face = null; if (this.ledger !== 'planted') { this.set('press'); break; } const x = W.pos.x + Math.sin(W.yaw) * AHEAD, z = W.pos.z + Math.cos(W.yaw) * AHEAD; if (Math.hypot(this.pos.x - x, this.pos.z - z) < 0.45 && Math.abs(this.pos.y - W.pos.y) < 0.5) { this.halt(); this.set('lift'); break; } if (!this.going && !this.needPath) { if (this.stT > 0.4) { this.set('press'); this.noBack = true; break; } this.go(x, W.pos.y, z, d.run); } break; }
      case 'lift': this.speed = 0; this.wantCrouch = 0.6 * (1 - clamp01((this.stT - 0.3) / 0.4)); this.face = W.yaw; if (this.ledger !== 'planted' && this.ledger !== 'held') { this.set('press'); break; } if (this.ledger === 'planted' && this.stT > 0.35) this.take(); if (this.stT > 0.8) { this.plantCd = r.range(...L.rest) / tempo; this.set('press'); } break;
    }
  }
  /** Cannot get there: as close as it can walk. */
  _near() { const T = this.T.feet, N = this.nav, n0 = N.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n0 < 0) return; for (const y of [T.y, this.pos.y, this.platform.size[1]]) { const n = N.nearest(this.cls, clamp(T.x, 1 - N.W / 2, N.W / 2 - 1), y, clamp(T.z, 1 - N.L / 2, N.L / 2 - 1), 7, N.comp[this.cls][n0]); if (n >= 0) { N.nodePos(n, _v); if (_v.distanceTo(this.pos) > 0.8) this.go(_v.x, _v.y, _v.z, this.def.walk); return; } } }

  // ── the ledger
  /** A place for it right in front, square to the hall (a wall goes across a gallery or an aisle, not askew): level floor under all of it, and nobody and nothing in the way. Writes this.wall. */
  _room() {
    const W = this.wall, p = this.pos; W.yaw = AXES.reduce((a, b) => (Math.abs(wrapPi(b - this.bearing)) < Math.abs(wrapPi(a - this.bearing)) ? b : a)); W.pos.set(p.x - Math.sin(W.yaw) * AHEAD, p.y, p.z - Math.cos(W.yaw) * AHEAD); if (Math.abs(wrapPi(W.yaw - this.bearing)) > 0.7) return false; const [hx] = this.def.ledger.half, N = this.nav, tx = Math.cos(W.yaw), tz = -Math.sin(W.yaw);
    for (const k of [-0.9, -0.45, 0, 0.45, 0.9]) { const x = W.pos.x + tx * hx * k, z = W.pos.z + tz * hx * k; if (N.floor(x, z, p.y, 0.05, 0.05) !== N.floor(x, z, p.y, 0.05, 0.05)) return false; const l = N._near(x, z); if (!l) return false; for (const s of l) if (s.on && s.solid && !s.fence && s.blocks(p.y, 1.6, z) && s.dist(x, z) < 0.12) return false; for (const s of N.dyn) if (s.on && s.solid && s.blocks(p.y, 1.6, z) && s.dist(x, z) < 0.3) return false; const b = N.bayAt(x, z); if (b) return false; /* the floor there may go */ }
    for (const q of N.pits) if (W.pos.x + hx > q.x0 && W.pos.x - hx < q.x1 && W.pos.z + hx > q.z0 && W.pos.z - hx < q.z1 && q.endless) return false; return this._clearOf(W.pos, W.yaw);
  }
  /** Nothing solid is ever put round the player: is there room between the book and them? */
  _clearOf(at, yaw) { const f = this.T.feet, dx = f.x - at.x, dz = f.z - at.z, c = Math.cos(yaw), s = Math.sin(yaw), a = Math.abs(dx * c - dz * s), b = Math.abs(dx * s + dz * c), H = this.def.ledger.half; return Math.abs(f.y - at.y) > 2 || a > H[0] + 0.75 || b > H[2] + 0.9; }
  plant() {
    const W = this.wall, L = this.def.ledger, c = this.sys.ledgerOf(this.platform, this); if (!c) { this.plantCd = 2; return this.set('press'); } // both walls of this hall are up
    this.ledger = 'planted'; W.t = 0; W.c = c; c.half.set(...L.half); c.center.set(W.pos.x, W.pos.y + L.half[1], W.pos.z); c.quat.setFromAxisAngle(UP, W.yaw); c.rotated = true; c.refresh(); c.enabled = true; this.platform.refreshBounds(); this.nav.refresh(); this.noBack = false; this.target.radius = 26; /* the book belongs to it wherever it goes */ this.rig.cull(false);
    this.sys.covers(this.platform).up(this, W.pos.x, W.pos.y, W.pos.z, -Math.sin(W.yaw), -Math.cos(W.yaw), L.half[0]); this.sys.impact(this, 0.9); this.body.hs.kick(-1.6); this.ctx.cameraRig.shake(0.2, { pos: this.platform.toWorld(W.pos, new Vector3()), radius: 18 }); this.tell('plant', { time: L.seconds }); this.set('stand');
    for (const o of this.sys.alive) if (o !== this && o.platform === this.platform && !o.def.flies && Math.abs(o.pos.y - W.pos.y) < 1) { const dx = o.pos.x - W.pos.x, dz = o.pos.z - W.pos.z, b = dx * Math.sin(W.yaw) + dz * Math.cos(W.yaw), a = dx * Math.cos(W.yaw) - dz * Math.sin(W.yaw); if (Math.abs(a) < L.half[0] + 0.3 && Math.abs(b) < 0.5) { const s = b < 0 ? -1 : 1; o.shove?.(Math.sin(W.yaw) * s, Math.cos(W.yaw) * s, 3); } }
  }
  /** The wall is no longer there; whatever hid behind it looks for something else. */
  _unwall() { const W = this.wall; if (W.c) { W.c.enabled = false; W.c = null; this.sys.freeLedger(this); this.nav.refresh(); this.sys._covers.get(this.platform)?.down(this); } this.target.radius = this.def.bounds.r; if (this.mode !== 'dead') this.rig.cull(true); }
  /** The last moment at which it can still be back at its book before that falls over: off it goes. */
  _back() { if (this.noBack) return false; const W = this.wall, x = W.pos.x + Math.sin(W.yaw) * AHEAD, z = W.pos.z + Math.cos(W.yaw) * AHEAD, far = Math.hypot(this.pos.x - x, this.pos.z - z) + Math.abs(this.pos.y - W.pos.y) * 3; const slack = this.def.ledger.seconds - W.t - (far + 1.5) / (this.def.run * 0.8) - 0.9; if (slack > 0 || slack < -0.8 || this.ledgerHp < this.ledgerMax * 0.2) return false; this.repath = 0; this.sys.director.release(this); this.set('fetch'); this.go(x, W.pos.y, z, this.def.run); return true; }
  take() { this._unwall(); this.ledger = 'held'; this.tell('take'); }
  /** It gives way: shot to pieces, hit by a car or a stack, or left standing too long. why: 'shot' | 'crushed' | 'time' */
  shatter(info = {}, why = 'shot') {
    if (this.ledger === 'gone') return; const held = this.ledger === 'held'; if (held) { this.platform.toLocal(_v.setFromMatrixPosition(this.rig.node('ledger').matrixWorld), this.wall.pos); this.wall.pos.y -= MIDDLE; this.wall.yaw = this.yaw; } this._unwall(); this.ledger = 'gone'; for (const h of this.covers_) h.enabled = false;
    this.sys.wrecks.add(this, { only: ['ledger'], breaks: ['ledger'], impulse: info.dir && info.point ? { at: this.platform.toLocal(info.point), dir: this.platform.dirToLocal(info.dir), k: 260 } : null, topple: null, limp: true }); this.tell('break', { why }); if (!this.alive) return; if (this.st === 'plant' || this.st === 'fetch' || this.st === 'lift' || this.st === 'stand') this.set('press'); if (held || why !== 'time') { this.jolt.kick(6, 0, 2); this.stagger(why === 'time' ? 0.4 : 1); } this.repath = 0;
  }
  /** Something of several tonnes has landed, or shut: see System.crush. */
  crushed(pos, radius) { if (this.ledger !== 'planted') return; this.platform.toLocal(pos, _v); if (Math.hypot(_v.x - this.wall.pos.x, _v.z - this.wall.pos.z) < radius + 0.6 && Math.abs(_v.y - this.wall.pos.y) < 1.5) this.shatter({}, 'crushed'); }
  squeezed(b) { const p = this.wall.pos; if (this.ledger === 'planted' && p.x > b.x0 - 0.3 && p.x < b.x1 + 0.3 && p.z > b.z0 - 0.4 && p.z < b.z1 + 0.4 && p.y < b.y1) this.shatter({}, 'crushed'); }
  /** The book has taken a hit. */
  dent(info) {
    this.ledgerHp -= info.amount; this.ctx.events.emit('enemy:shield', { enemy: this, point: info.point, ledger: clamp01(this.ledgerHp / this.ledgerMax) }); this.shock.kick(clamp(info.amount / 18, 0.4, 3), (Math.random() - 0.5) * 2, 0); if (this.ledger === 'held') { this.wake(); this.jolt.kick(clamp((info.amount ?? 20) / 40, 0.2, 2), 0, 0); } if (this.ledgerHp <= 0) this.shatter(info); return { dealt: 0, killed: false, blocked: true };
  }

  // ── the punch
  punch() { const g = this.def.punch; this.sys.fireAt(this, { muzzle: this.rig.node('muzzle'), kind: 'heavybolt', speed: g.speed, damage: g.damage, spread: g.spread, lead: this.rng.range(0.15, 0.9), weapon: 'registrar', radius: 0.14, life: g.range / g.speed + 0.3 }); this.rec.kick(9); this.body.fl.kick(1, -1.1, 0); this.body.hs.kick(-0.4); this.ink = 1; this.ctx.cameraRig.shake(0.1, { pos: this.centre(_w), radius: 22 }); }

  // ── getting hurt
  damage(info) {
    if (this.alive && this.mode !== 'wait' && this.ledger !== 'gone') {
      if (info.zone === 'ledger') return this.dent(info); if (info.weapon === 'lift') this.shatter(info, 'crushed'); /* and the clerk with it: see below */ else if (info.type === 'explosive' && info.origin) { this.platform.toLocal(info.origin, _v); const a = Math.abs(wrapPi(Math.atan2(-(_v.x - this.pos.x), -(_v.z - this.pos.z)) - this.yaw)); if (this.ledger === 'held' && a < 1.1 && this.stun <= 0) { const k = info.amount * 0.7; info = { ...info, amount: info.amount - k }; this.ledgerHp -= k; if (this.ledgerHp <= 0) this.shatter(info); } }
    } if (info.weapon === 'lift') info = { ...info, amount: Math.max(info.amount, this.health + 40) }; /* a car breaks ledger and registrar alike */ return super.damage(info);
  }
  /** Blasts reach the book where it stands, away from its owner. */
  blast(e) { if (this.ledger !== 'planted' || e.team === 'enemy') return; const at = this.platform.toWorld(_v.set(this.wall.pos.x, this.wall.pos.y + MIDDLE, this.wall.pos.z), _w), d = Math.max(0, at.distanceTo(e.pos) - 0.8); if (d < e.radius) this.dent({ amount: 90 * (1 - d / e.radius), point: at.clone(), dir: at.clone().sub(e.pos).normalize() }); }
  armour(info) { return this.bare && info.weapon !== 'lift' ? this.def.ledger.weak : 1; }
  flinch(dir, a, info) {
    this.body.hit(dir, clamp(a / 60, 0.12, 1.2) * force(info), info.zone, this.sideOf(info.point)); if (a > 110 || info.type === 'explosive' || (info.weapon === 'longbow' && a > 45)) this.stagger(clamp(0.35 + a / 300, 0.45, 0.9)); else if (info.zone === 'head') this.eyeBoost = Math.max(this.eyeBoost, 0.6);
  }
  cancel() { if (this.st !== 'idle') this.set('press'); this.repath = 0; this.gunCd = Math.max(this.gunCd, 0.4); this.plantCd = Math.max(this.plantCd, 0.6); }
  blocked() { this.repath = 0.4; } flushed() { if (this.st !== 'idle' && this.st !== 'press') { this.sys.director.release(this); this.set('press'); } }
  onAware() { this.eyeBoost = 1.4; this.repath = 0; }
  cleanup() { this._unwall(); if (this.ledger !== 'gone') for (const h of this.covers_) h.enabled = false; }
  deathDelay(i) { if (i.type === 'explosive' || i.weapon === 'stack' || i.weapon === 'lift') return 0; this.final = i.zone === 'head' ? 'nod' : 'kneel'; const n = this.rig.node('chest'); this.jet = this.sys.fx('spark_shower', { node: n, pos: new Vector3().setFromMatrixPosition(n.matrixWorld), normal: UP.clone(), life: 0.9, scale: 0.9, platform: this.platform }); return this.rng.range(0.7, 1); }
  collapse() { this.jet?.stop?.(); this.jet = null; if (this.ledger === 'planted') this.ledger = 'held'; super.collapse(); }
  wreckage(i) { const o = super.wreckage(i), r = this.rng; if (o.breaks !== 'all') { o.breaks = ['ledger', ...r.shuffle(['forearm_r', 'upperarm_l', 'shin_l', 'head']).slice(0, r.int(1, 2))]; o.stiff = 0.5; const a = this.yaw + r.range(-0.4, 0.4); if (i.weapon === 'lift' || i.weapon === 'stack') { o.breaks = r.shuffle(['forearm_r', 'upperarm_l', 'shin_l', 'head', 'thigh_r', 'upperarm_r']).slice(0, 4).concat('ledger'); o.stiff = 0.1; } o.topple = { x: -Math.sin(a), z: -Math.cos(a), k: 1.2 }; } return o; }

  // ── arriving
  startIntro(kind) { this.intr = kind; if (kind === 'drop') { this.floorY = this.pos.y; this.pos.y += this.sys.sky(this, 17); this.vy = -9; this.down = false; return true; } if (kind === 'climb') { this.sys.climb.begin(this); return true; } return false; }
  intro(dt) { if (this.intr === 'climb') return this.sys.climb.step(this, dt); if (!this.down) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= this.floorY) { this.pos.y = this.floorY; this.vy = 0; this.down = true; this.stT = 0; this.body.land(this._sync(), 1); this.crouch = 1; this.sys.impact(this, 1); this.ctx.cameraRig.shake(0.35, { pos: this.centre(new Vector3()), radius: 28 }); } return false; } this.crouch = damp(this.crouch, this.stT > 0.35 ? 0 : 1, 5, dt); return this.stT > 0.95; }
  landed() { this.body.land(this._sync(), 0.8); this.sys.impact(this, 0.8); }

  // ── body
  _sync() { const b = this.b; b.x = this.pos.x; b.y = this.pos.y; b.z = this.pos.z; b.yaw = this.yaw; b.yawRate = this.yawRate; b.vx = this.real.x; b.vz = this.real.z; return b; }
  pose0() { this._sync(); this.body.reset(this.pos.x, this.pos.y, this.pos.z, this.yaw); this.animate(1 / 60); }
  animate(dt) {
    const B = this.body, b = this._sync(), p = B.pose, T = this.T, live = this.alive, t = this.stT, st = live ? this.st : '', haul = this.mode === 'intro' && this.intr === 'climb'; B.clearPose(); b.air = haul || (this.mode === 'intro' && !this.down) || this.airborne; b.tuck = b.air ? 0.3 : 0; b.crouch = this.crouch;
    const know = this.aware && live, at = this.canSee ? T.chest : _v.copy(this.last).setY(this.last.y + 1.2), tx = at.x - this.pos.x, tz = at.z - this.pos.z, yw = know ? wrapPi(Math.atan2(-tx, -tz) - this.yaw) : noise1(this.t * 0.3, this.id) * 0.6, pt = know ? Math.atan2(at.y - this.pos.y - 1.5, Math.hypot(tx, tz) || 1) : -0.16; /* it reads */ this.gazeYaw += wrapPi(yw - this.gazeYaw) * (1 - Math.exp(-8 * dt)); this.gazePitch = damp(this.gazePitch, pt, 8, dt);
    b.aimYaw = clamp(this.gazeYaw, -0.7, 0.7); b.aimPitch = clamp(this.gazePitch, -0.6, 0.6); b.aimW = know && this.stun <= 0 ? (st === 'gun' ? 0.8 : 0.35) : 0.05; b.look.yaw = clamp(this.gazeYaw, -1.2, 1.2); b.look.pitch = clamp(this.gazePitch, -0.7, 0.6); b.look.w = live ? 0.95 : 0; const j = this.jolt.update(dt); p.cPitch += j.x * 0.05; p.cYaw += j.y * 0.03; p.cRoll += j.z * 0.05;
    let ram = 0, lift = 0; // how far the punch is out, and how high the book is raised
    if (st === 'plant') { const u = clamp01(t / (this.windT || 0.6)); lift = keys(u, [[0, 0], [0.5, 1], [0.7, 1], [1, 0]]); p.sPitch += 0.1 * lift - 0.26 * smoothstep(0.7, 1, u); p.cPitch += 0.14 * lift - 0.1 * smoothstep(0.7, 1, u); b.aimW *= 0.2; b.look.pitch -= 0.3 * u; }
    else if (st === 'stand') { const k = 1 - smoothstep(0.1, 0.45, t); p.sPitch -= 0.26 * k; p.cPitch -= 0.1 * k; b.aimW *= 0.3; }
    else if (st === 'lift') { const k = keys(t, [[0, 0], [0.3, 1], [0.8, 0]]); p.sPitch -= 0.32 * k; p.cPitch -= 0.12 * k; b.aimW *= 0.2; }
    else if (st === 'melee') { const u = t / (this.windT || 0.5); ram = keys(u, [[0, 0], [0.75, -0.8], [1.02, 1], [1.4, 0.7], [2.2, 0]]); p.cYaw += keys(u, [[0, 0], [0.75, -0.55], [1.02, 0.65], [1.5, 0.45], [2.3, 0]]); p.sPitch += keys(u, [[0, 0], [0.75, 0.12], [1.02, -0.32], [2.3, 0]]); p.z += keys(u, [[0, 0], [0.75, 0.12], [1.02, -0.2], [2.3, 0]]); b.aimW *= 0.3; }
    if (this.stun > 0 && live) { const k = Math.min(1, this.stun * 1.8); this.crouch = damp(this.crouch, 0.9 * k, 9, dt); p.sPitch -= 0.3 * k; p.cRoll += noise1(this.t * 3.4, 7) * 0.16 * k; p.hPitch -= 0.4 * k; b.look.w *= 1 - k; }
    if (this.mode === 'dying') { this.sag = Math.min(1, (this.sag ?? 0) + dt * 1.4); const u = this.sag; b.crouch = 1.2 * u; p.sPitch -= 0.38 * u; p.hPitch -= 0.7 * u; p.cRoll += noise1(this.t * 9, 3) * 0.1; }
    B.torso(dt, b); const R = this.rig.node('punch'), o = this.rig.rest('punch'), h = this.rig.rest('hand_r'), rec = this.rec.update(dt); R.position.set(o.x - h.x, o.y - h.y, o.z - h.z + clamp(rec, -0.3, 1) * 0.12); this._book(dt, lift, st); this.arms(st, t, ram, rec); B.finish(b);
    // The book is placed in the hall, not on the arm: B.finish has just put the root where it belongs.
    const r = this.rig.root, G = this.rig.node('ledger'); if (this.ledger !== 'gone') { _qi.copy(r.quaternion).conjugate(); G.position.copy(this.lp).sub(r.position).applyQuaternion(_qi); G.quaternion.copy(_qi).multiply(this.lq); pyr(0, Math.PI * (1 - this.open), 0, this.rig.node('leaf').quaternion); }
  }
  /** Where the book is: shut in front of it, on its way to the floor, or standing there. Writes lp and lq (hall space) and how far it is open. */
  _book(dt, lift, st) {
    if (this.ledger === 'gone') return; const B = this.body, W = this.wall, s = this.shock.update(dt), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), slung = this.stun > 0 && this.alive ? Math.min(1, this.stun * 2) : 0, away = st === 'melee' ? keys(this.stT / (this.windT || 0.5), [[0, 0], [0.6, 1], [1.5, 1], [2.2, 0]]) : st === 'gun' ? 0.45 * clamp01(this.stT * 5) : 0; // out of the way of the punch
    _p.set(0.30 - 0.22 * away - 0.1 * slung, 0.96 - this.crouch * 0.3 + 0.24 * lift - 0.08 * slung + (B.P.y - GAIT.hip) * 0.6, -0.70 + 0.1 * away + s.x * 0.02); _w.set(this.pos.x + _p.x * cy + _p.z * sy, B.y + _p.y, this.pos.z - _p.x * sy + _p.z * cy); pyr(0.05 + 0.1 * lift + s.x * 0.03 - 0.12 * slung, this.yaw + clamp(this.gazeYaw, -0.5, 0.5) * 0.5 + 0.08 + 0.35 * away, 0.02 + s.y * 0.015 + 0.14 * slung, _qa);
    const planted = this.ledger === 'planted', want = planted ? 1 : st === 'plant' ? smoothstep(0.35, 0.95, this.stT / (this.windT || 0.6)) : 0; this.open = damp(this.open, want, planted ? 30 : st === 'plant' ? 40 : 9, dt); if (planted || st === 'plant') { _v.set(W.pos.x, W.pos.y + MIDDLE, W.pos.z); _qb.setFromAxisAngle(UP, W.yaw); if (planted) _qb.multiply(pyr(s.x * 0.012, 0, s.y * 0.006, _q)); const k = planted ? 1 : smoothstep(0.62, 1, this.stT / (this.windT || 0.6)); _w.lerp(_v, k); _qa.slerp(_qb, k); }
    const f = this.fresh ? 1 : 1 - Math.exp(-(planted || st === 'plant' ? 60 : 26) * dt); this.fresh = false; this.lp.lerp(_w, f); this.lq.slerp(_qa, f); if (this.lp.distanceToSquared(_w) > 1) { this.lp.copy(_w); this.lq.copy(_qa); }
  }
  arms(st, t, ram, rec) {
    const B = this.body, L = B.arms.l, R = B.arms.r, hold = this.mode === 'intro' && this.intr === 'climb' ? this.site.grab ?? 0 : 0, lame = !this.alive || this.stun > 0, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    // Left hand on the bar behind the book as long as it is there to be held, else swinging free, ready to grab.
    const held = this.ledger === 'held' || (this.ledger === 'planted' && (st === 'stand' || st === 'lift')); _h.set(-0.14, -0.60 + 0.05 * Math.sin(B.phase * 6.28), -0.12 - 0.12 * Math.cos(B.phase * 6.28) * clamp01(B.speed / 2)).applyQuaternion(B.CQ).add(L.S); _qa.copy(B.CQ).multiply(pyr(0.3, 0.2, 0, _q));
    if (held) { _v.set(-0.40, 0.10, 0.20).applyQuaternion(this.lq).add(this.lp); const x = _v.x - this.pos.x, z = _v.z - this.pos.z; _p.set(x * cy - z * sy, _v.y - B.y, x * sy + z * cy); const k = st === 'stand' ? 1 - smoothstep(0.15, 0.45, t) : st === 'lift' ? smoothstep(0, 0.25, t) : 1; _h.lerp(_p, k); _qb.setFromAxisAngle(UP, -this.yaw).multiply(this.lq).multiply(pyr(0.9, 0, 0, _q)); _qa.slerp(_qb, k); } if (hold > 0) { this._hold(-1, _p); _h.lerp(_p, hold); } _pole.set(-0.8, -0.4, 0.6).applyQuaternion(B.CQ); B.arm('l', _h, _qa, _pole);
    // The punch: at the hip, brought up and levelled before it fires, driven forwards when it strikes.
    const a = st === 'gun' ? clamp01(t * 6) : lame ? 0 : this.aware ? 0.45 : 0.1; pyr(clamp(this.gazePitch, -0.9, 0.8) * a - 0.55 * (1 - a) + rec * 0.05, clamp(this.gazeYaw, -0.9, 0.9) * a, 0, _qb); _p.set(0.06, -0.40, -0.36).applyQuaternion(_qb).lerp(_v.set(0.12, -0.62, -0.06).applyQuaternion(B.CQ), 1 - a).add(R.S); _p.addScaledVector(_v.set(0, 0, 1).applyQuaternion(_qb), rec * 0.08);
    if (st === 'melee') { _d.set(0.10 - 0.34 * Math.max(0, ram), 0.02 - 0.22 * Math.max(0, ram) + 0.16 * Math.max(0, -ram), -0.30 - 0.36 * ram).applyQuaternion(B.CQ).add(R.S); const k = clamp01(t * 6); _p.lerp(_d, k); _qb.slerp(pyr(-0.25 * ram, 0.5 * Math.max(0, ram), 0, _q).premultiply(B.CQ), k); } if (hold > 0) { this._hold(1, _v); _p.lerp(_v, hold); } _pole.set(0.8, -0.3, 0.6); B.arm('r', _p, _qb, _pole);
  }
  _hold(side, out) { this.sys.climb.hands(this, side, out); const x = out.x - this.pos.x, z = out.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(x * c - z * s, out.y - this.pos.y, x * s + z * c); }
  late(dt) { this.ink = Math.max(0, this.ink - dt * 5); if (this.ledger !== 'planted') return; const W = this.wall; W.t += dt; if (W.t >= this.def.ledger.seconds && this.st !== 'lift') this.shatter({}, 'time'); }
}
