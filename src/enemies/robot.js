// What every robot shares: arriving, sensing the player, finding its way, moving without skating or leaving the deck, getting hurt
// and dying. Subclasses add a brain (think), a body (animate) and weapons (late). Positions are platform-local throughout.
import { Vector3, Matrix4 } from 'three';
import { clamp, damp, smoothstep, wrapPi, noise1 } from '../core/math.js';
import { TYPES } from './types.js'; import { Plates } from './parts.js'; import { Path } from './nav.js'; import { load, carried } from './passenger.js'; import { mount, riding, conveyed } from './rider.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _m = new Matrix4(), _k = new Vector3();

/** The dark rule (section 18): nearer than this they see you anyway; seconds until they have lost you, until they stop shooting at the place, and until they look somewhere else. */
export const DARK = { near: 9, lose: 1.2, fire: 6, look: 1.6 };

export class Robot {
  constructor(sys, type, o) {
    /* not enumerable: whoever compares or prints a robot would drag the whole game along, every grid of it */ for (const [k, value] of [['sys', sys], ['ctx', sys.ctx], ['nav', sys.nav(o.P)]]) Object.defineProperty(this, k, { value, writable: true, configurable: true, enumerable: false }); this.type = type; this.def = TYPES[type]; this.tag = o.tag ?? null; this.platform = o.P; this.cls = this.def.cls === 'ram' && !this.nav.pass?.ram ? 'human' : this.def.cls === 'cut' && !this.nav.pass?.cut ? 'heavy' : this.def.cls === 'skate' && !this.nav.cut ? 'human' : this.def.cls === 'sink' && !this.nav.cut ? 'heavy' : this.def.cls === 'rungs' && !this.nav.pass?.rungs ? 'human' : this.def.cls; this.rng = sys.rng; this.id = sys.nextId++;
    this.maxHealth = this.health = this.def.health * this.ctx.difficulty.health; this.alive = true; /** wait (not here yet), intro, live, dying (dead but still on its feet), dead */ this.mode = 'wait'; this.wait = o.delay ?? 0; this.introKind = o.intro; this.marker = o.marker ?? null;
    this.pos = o.pos.clone(); this.vel = new Vector3(); this.vy = 0; this.yaw = o.ry ?? 0; this.yawRate = 0; this.home = this.pos.clone(); this.t = this.rng.range(0, 10); this.st = 'idle'; this.stT = 0;
    // Senses.
    /** The player as this robot knows them: where they are, or, once it has lost them in the dark, where it last saw them. */ this.T = this.view = sys.view(o.P); this.astray = false; this.hid = 9; this.ghost = null; this.searchT = 0; this.dist = 99; this.bearing = 0; this.canSee = false; this.canHit = false; this.seeT = 0; this.lostT = 9; this.senseT = this.rng.range(0, 0.12); this.aware = false; this.notice = 0; this.onScreen = false; this.last = new Vector3().copy(this.T.feet); this.react = 0; this.scare = 0;
    // Movement.
    this.path = new Path(); this.dest = new Vector3(); this.going = false; this.needPath = false; this.pathWait = 0; this.speed = 0; this.push = new Vector3(); this.knock = new Vector3(); this.real = new Vector3(); this.stuckT = 0; this.stuckN = 0; this.stuckAt = this.pos.clone(); this.hop = null; this.face = null; this.moveT = 0;
    this.stun = 0; this.tokenKind = 'rifle'; this.hurtT = 9; this.recent = 0; this.fxT = 0; this.flick = 1; this.eyeBoost = 0; this.dieT = 0;
    this.rig = sys.rigs.get(o.rig ?? type); this.root = this.rig.root; /** Part seven: being carried off by the air (ship.js), the draught it feels, and how long it is braced against one. */ this.toss = null; this.gale = null; this.brace = 0; /** Part eight: metres of water over its feet, share of its speed that is left in it, where it runs to while its chamber fills, the barge it rides (cut.js), and is it on its way through the water by itself, so that nothing else moves it? */ this.depth = 0; this.wadeK = 1; this.bolt = null; this.raft = null; this.fixed = false; this.stalled = false; /** Part nine (works.js): what it stands on ('ice' | 'grit' | null), the ice that has hold of it, the hole a heavy one is in, how it slides from shots, share of its acceleration and turning that is left on ice. */ this.foot = null; this.iced = null; this.downIn = null; this.glide = new Vector3(); this.gripK = 1; this.gripT = 1; /** Part ten (station.js): seconds a heavy one is still dazed by a shock, seconds until it can be struck again, and does a pillar of salt stand where it died? */ this.dazed = 0; this.jolted = 0; this.salted = false; /** Part eleven (minster.js): what falls on it (0, 'rain' or 'stream'), seconds until a stream can throw it down again, on its way out of the crypt, or up the edge of a hole. */ this.soaked = 0; this.washT = 0; this.leaving = null; this.haul = null; /** Part twelve (lodestar.js): the coil that pulls at it, and the way a heavy one is turned by that. */ this.coil = null; this.turnTo = null; /** Pieces that can be shot off for show. */ this.plates = new Plates(this); this.build(); this.target = { team: 'enemy', alive: false, root: this.root, platform: o.P, radius: this.def.bounds.r, center: new Vector3(0, this.def.bounds.y, 0), blastRadius: this.def.bounds.r * 0.45, hitboxes: this.hitboxes(), enemy: this, aimPoint: (out) => this.centre(out), velocity: (out) => o.P.dirToWorld(this.real, out).multiplyScalar(this.real.length()), onDamage: (i) => this.damage(i), ...(this.def.brass ? { brass: true } : null) };
    if (this.pos.y > -90 && this.introKind !== 'line' && this.introKind !== 'lift') { if (!this.def.flies && this.introKind !== 'climb' && this.nav.slagAt(this.pos.x, this.pos.y, this.pos.z)) { const n = this.nav.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 3); if (n >= 0) this.nav.nodePos(n, this.pos); this.home.copy(this.pos); this.stuckAt.copy(this.pos); } const f = this.nav.floor(this.pos.x, this.pos.z, this.pos.y, 0.5, 1.2); if (f === f && this.introKind !== 'fly' && this.introKind !== 'climb') this.pos.y = f; } this.root.matrixWorld.makeTranslation(this.pos.x, this.pos.y, this.pos.z).premultiply(o.P.matrix); /** The car that brings it up: see passenger.js. */ this.cargo = null; if (o.car && this.introKind === 'lift' && !o.lift) load(this, o.car, o.berth); /** The conveyor it rides in on: see rider.js. */ this.belt = null; this.beltT = 0; if (o.belt) mount(this, o.belt);
  }
  // ── to be filled in by each type
  build() {} hitboxes() { return []; } think() {} animate() {} late() {} flinch() {} startIntro() { return false; } intro() { return true; } cleanup() {} onAware() {}
  /** Return a fraction of damage let through, or null when it is blocked entirely. */
  armour() { return 1; }

  // ── arriving
  appear() {
    if (this.belt && !this.belt.clear()) { this.wait = 0.1; return; } /* somebody is standing in the mouth of the belt */
    if (this.introKind === 'stand' && this.marker && this.type !== 'lancer' && !this.def.flies && this.sys.watched(this)) this.introKind = this.sys.entrance(this);
    this.platform.object3D.add(this.root); this.platform.object3D.matrixWorld.copy(this.platform.matrix); this.target.alive = true; this.ctx.combat.register(this.target); this.mode = this.cargo || this.belt || this.startIntro(this.introKind) ? 'intro' : 'live'; this.pose0?.(); this.rig.fk(); this.ctx.events.emit('enemy:spawn', { enemy: this });
  }
  update(dt) {
    let gone = false; if (this.mode === 'wait') { this.wait -= dt; if (this.wait > 0) return; this.appear(); if (this.mode === 'wait') return; }
    if (this.nav.bays.length) this._ground(); this.t += dt; this.stT += dt; this.hurtT += dt; this.scare = Math.max(0, this.scare - dt); this.recent = Math.max(0, this.recent - dt * 30); this.eyeBoost = Math.max(0, this.eyeBoost - dt * 3);
    if (this.mode === 'dying') { this.dieT -= dt; this.vel.multiplyScalar(Math.exp(-5 * dt)); if (this.dieT <= 0) return this.collapse(); }
    else if (this.mode === 'intro') { this.sense(dt); if (this.cargo ? carried(this, dt) : this.belt ? riding(this, dt) : this.intro(dt)) { this.mode = 'live'; this.wake(true); } }
    else { this.sense(dt); gone = this.nav.ship ? this.sys.ship.air(this, dt) : this.nav.cut ? this.sys.cut.water(this, dt) : this.nav.works ? this.sys.works.ice(this, dt) : this.nav.station ? this.sys.station.tick(this, dt) : this.nav.minster ? this.sys.minster.tick(this, dt) : this.nav.lodestar ? this.sys.lodestar.tick(this, dt) : false; if (!this.alive && this.mode !== 'dying') return; if (gone) { /* it is not up to it any more */ } else if (this.stun > 0) { this.stun -= dt; this.speed = 0; if (this.stun <= 0) this.recovered?.(); } else if (!(this.nav.cut ? this.sys.cut.flee(this) : this.nav.works ? this.sys.works.flee(this) : this.nav.minster && this.sys.minster.flee(this))) this.think(dt); }
    if (!this.alive && this.mode !== 'dying') return; if (this.mode !== 'intro') { if (this.nav.belts.length) conveyed(this, dt); if (!gone) this.locomote(dt); if (this.brace > 0) { this.brace -= dt; if (this.crouch < 0.6) this.crouch = Math.min(0.6, this.crouch + 5 * dt); } } this.target.center.y = this.mid(); this.animate(dt); if (this.toss) this.sys.ship.lean(this); this.rig.fk(); if (this.alive && !this.toss) this.late(dt); this.glow(dt);
  }

  /** The floor of the boardroom moves: whoever stands on a bay goes up and down with it, feet and all. */
  _ground() {
    const s = this.def.flies || this.riding ? null : this.nav.bayAt(this.pos.x, this.pos.z), y = s ? s.y1 : 0, d = s && s === this.bay ? y - this.bayY : 0; this.bay = s; this.bayY = y; if (!s) return;
    if (this.mode === 'intro') { if (this.floorY !== undefined && Math.abs(this.floorY - y) < 2.3) this.floorY = y; if (d) this.body?.carry?.(0, d, 0, s, y); return; } if (this.airborne) { const h = this.hop; if (h && s.over(h.to.x, h.to.z) && Math.abs(h.to.y - y) < 1.3) h.to.y = y; return; }
    if (Math.abs(this.pos.y - y) < 1.4 && (d || this.pos.y !== y)) { this.pos.y = y; /* the bays may have done that already, but not for the feet */ if (d) this.body?.carry?.(0, d, 0, s, y); }
  }

  // ── senses
  /** World position of the eyes. */
  eyeAt(out) { return out.set(this.pos.x, this.pos.y + this.def.eye, this.pos.z).applyMatrix4(this.platform.matrix); }
  /** Height of the middle of the body above its feet in the stance it has now. The gantry reads it (target.center) to see who fits underneath. */
  mid() { return this.def.bounds.y; }
  centre(out) { return out.set(this.pos.x, this.pos.y + this.mid(), this.pos.z).applyMatrix4(this.platform.matrix); }
  sense(dt) {
    if (this.nav.pit) this._dark(dt); const T = this.T, p = this.sys.player, dx = T.feet.x - this.pos.x, dz = T.feet.z - this.pos.z; this.dist = Math.hypot(dx, dz); this.bearing = Math.atan2(-dx, -dz);
    if ((this.senseT -= dt) <= 0) {
      this.senseT = 0.1 + this.rng.next() * 0.05; const e = this.eyeAt(_v); let s = p.alive && !this.hidden && this.dist < this.def.sight; if (s && !this.aware && this.dist > 5) s = Math.cos(wrapPi(this.bearing - this.yaw)) > -0.1; s = s && (this.sys.sight.clear(e, p.eye) || this.sys.sight.clear(e, p.chest)); this.canSee = s; this.canHit = this.astray ? this.hid < DARK.fire && this.dist < this.def.sight && this.sys.sight.clear(this.fireFrom(_w), this.sys.target(this, _d), true) : s && this.sys.sight.clear(this.fireFrom(_w), p.chest, true);
      _d.subVectors(e, p.eye); const l = _d.length(); this.onScreen = l < 70 && _d.dot(p.fwd) > l * 0.6;
    }
    if (this.canSee) { this.seeT += dt; this.lostT = 0; this.last.copy(T.feet); } else { this.lostT += dt; this.seeT = 0; }
    if (!this.aware) { if (this.canSee) { this.notice += dt * (this.dist < 14 ? 2 : 1); if (this.notice > 0.45 / this.ctx.difficulty.tempo) this.wake(); } else this.notice = Math.max(0, this.notice - dt * 0.5); }
  }
  fireFrom(out) { return this.eyeAt(out); }
  /** Has it a lamp of its own on the player? */
  lights() { return false; }
  /** Can it not see the player for the dark, however clear the line? */
  get hidden() { return this.nav.pit && this.hid >= DARK.lose; }
  /**
   * The pit: a player without a light, who has not fired for a moment, is lost to everybody more than nine metres away who has no lamp on them. Then T becomes the place where they were last seen, so whatever this robot does,
   * it does there: it goes there, fires there for a while (wide, see System.fireAt), and then looks about. A shot, a lamp or a lit main gives the player away at once.
   */
  _dark(dt) {
    const p = this.sys.player, V = this.view; if (!p.dark || V.feet.distanceTo(this.pos) <= DARK.near || this.lights()) { if (this.hidden) this.senseT = 0; this.hid = 0; if (this.astray) { this.astray = false; this.T = V; this.needPath = this.going; } return; }
    this.hid += dt; let fresh = false; if (!this.hidden) return; if (this.hid - dt < DARK.lose) this.senseT = 0; if (!this.aware) return; const G = (this.ghost ??= { P: V.P, feet: new Vector3(), eye: new Vector3(), chest: new Vector3(), fwd: new Vector3(0, 0, -1), vel: new Vector3() }); if (!this.astray) { this.astray = true; this.T = G; this.searchT = 0; fresh = true; }
    const L = this.last; if (Math.hypot(L.x - this.pos.x, L.z - this.pos.z) < 2.6 || (this.hid > DARK.fire && !this.going)) this.searchT += dt; if (this.searchT > DARK.look && this.mode === 'live') { // nobody here: somewhere else close by
      this.searchT = 0; const N = this.nav, a = N.nearest(this.def.flies ? 'small' : this.cls, this.pos.x, this.pos.y, this.pos.z, 3), k = this.def.flies ? 'small' : this.cls; for (let i = 0; a >= 0 && i < 6; i++) { const w = this.rng.range(0, 6.28), R = this.rng.range(4, 9), n = N.nearest(k, L.x + Math.sin(w) * R, L.y, L.z + Math.cos(w) * R, 1.5, N.comp[k][a]); if (n >= 0) { N.nodePos(n, L); fresh = true; break; } }
    } G.feet.copy(L); G.chest.set(L.x, L.y + 1.1, L.z); G.eye.set(L.x, L.y + 1.62, L.z); if (fresh && this.mode === 'live') this.search?.();
  }
  /** Notice the player. quiet: no alert call to the others. */
  wake(quiet = false) { if (this.aware || !this.alive) return; this.aware = true; this.react = this.rng.range(0.25, 0.6) / this.ctx.difficulty.tempo; this.ctx.events.emit('enemy:alert', { enemy: this }); this.onAware(); if (!quiet) this.sys.spread(this, 15); }

  // ── getting around
  go(x, y, z, speed) { if (this.sys.aloft || (this.nav.indoor && this.sys.cutOff(this))) { const f = this.T.feet; if (x === f.x && y === f.y && z === f.z) { const g = this.sys.goal(this); if (g) { x = g.x; y = g.y; z = g.z; } } } if (!this.going || Math.hypot(x - this.dest.x, z - this.dest.z) > 0.3 || Math.abs(y - this.dest.y) > 0.5) { this.dest.set(x, y, z); this.needPath = true; this.pathWait = 0; if (this.nav.pit && this.path.done) this.path.clear(); /* or _follow() takes the old way for this one, walked to its end, and gives up */ } this.going = true; this.speed = speed; }
  halt() { this.going = false; this.needPath = false; this.speed = 0; this.path.clear(); }
  /** How it likes to go: options of Nav.path(). */
  get route() { return this.nav.station ? this.sys.station.route(this, this.def.route) : this.nav.minster ? this.sys.minster.route(this, this.def.route) : this.nav.lodestar ? this.sys.lodestar.route(this, this.def.route) : this.def.route; }
  /** Is it standing on ice? */
  get onIce() { return this.foot === 'ice'; }
  /** Called by the system when it is this robot's turn to plan. */
  plan() { this.needPath = false; const p = this.pos; if (this.hop) { this.needPath = true; return; } if (!(this.nav.cut && this.bolt && !this.bolt.none ? this.nav.bolt(this.cls, p.x, p.y, p.z, this.dest.x, this.dest.y, this.dest.z, this.path) : this.nav.path(this.cls, p.x, p.y, p.z, this.dest.x, this.dest.y, this.dest.z, this.path, this.route))) { this.path.clear(); this.going = false; this.blocked?.(); } this.stuckAt.copy(p); this.stuckT = 0; }
  _follow(out) {
    out.set(0, 0, 0); const P = this.path; if (!this.going || !P.n) return; if (P.done) { this.going = false; return; } const p = this.pos;
    for (;;) { const k = P.i * 3, x = P.p[k], y = P.p[k + 1], z = P.p[k + 2], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (P.hop[P.i]) { if ((this.nav.station && this.sys.station.barred(this, x, y, z)) || (this.nav.minster && this.sys.minster.barred(this, x, y, z)) || (this.nav.lodestar && this.sys.lodestar.barred(this, x, y, z))) { this.stays = true; return; } this.startHop(x, y, z); P.i++; return; } const lastOne = P.i === P.n - 1, near = lastOne ? 0.1 : P.hop[P.i + 1] ? 0.16 : 0.38; if (d < near) { P.i++; if (P.done) { this.going = false; return; } continue; } const s = lastOne || P.hop[P.i + 1] ? this.speed * clamp(d / 0.55, 0.22, 1) : this.speed; out.set((dx / d) * s, 0, (dz / d) * s); return; }
  }
  startHop(x, y, z) { const p = this.pos, far = Math.hypot(x - p.x, z - p.z), rise = Math.max(0, y - p.y), peak = Math.max(p.y, y) + 0.22 + (this._over(p, x, z) - Math.max(p.y, y)); this.hop = { t: 0, pre: this.def.hopPre ?? 0.16, T: clamp(0.34 + far * 0.075 + rise * 0.12, 0.4, 0.85), from: p.clone(), to: new Vector3(x, y, z), h: Math.max(0.25, peak - (p.y + y) / 2), yaw: Math.atan2(-(x - p.x), -(z - p.z)) }; if (this.nav.slagAt((p.x + x) / 2, p.y, (p.z + z) / 2)) this.hop.h = Math.max(this.hop.h, 1.2); /* well clear of the slag */ this.vel.set(0, 0, 0); }
  /** Highest thing between here and there. */
  _over(p, x, z) { let top = p.y; const n = Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.25); for (let i = 1; i < n; i++) { const f = this.nav.floor(p.x + ((x - p.x) * i) / n, p.z + ((z - p.z) * i) / n, p.y, 1.5, 0.2); if (f === f && f > top) top = f; } if (this.nav.station || this.nav.lodestar) for (let i = 1; i < 16; i++) { const a = p.x + ((x - p.x) * i) / 16, b = p.z + ((z - p.z) * i) / 16; for (const s of this.nav._near(a, b) ?? []) if (!s.fence && s.on && s.solid && s.y0 < p.y + 0.5 && s.y1 < p.y + 1.5 && s.y1 > top && s.over(a, b)) top = s.y1; } /* a bar is nobody's floor, but it is in the way */ return top; }
  _hopping(dt) {
    const h = this.hop; if (h.pre > 0) { h.pre -= dt; this.yaw += clamp(wrapPi(h.yaw - this.yaw), -9 * dt, 9 * dt); this.real.set(0, 0, 0); return; }
    h.t += dt / h.T; const t = Math.min(1, h.t), x = this.pos.x, y = this.pos.y, z = this.pos.z; this.pos.set(h.from.x + (h.to.x - h.from.x) * t, h.from.y + (h.to.y - h.from.y) * t + 4 * h.h * t * (1 - t), h.from.z + (h.to.z - h.from.z) * t); if (dt > 1e-5) { this.real.set((this.pos.x - x) / dt, 0, (this.pos.z - z) / dt); this.vy = (this.pos.y - y) / dt; }
    if (h.t >= 1) { this.pos.copy(h.to); this.hop = null; this.vy = 0; this.vel.copy(this.real).multiplyScalar(0.5); this.landed?.(); }
  }
  get airborne() { return !!this.toss || (!!this.hop && this.hop.pre <= 0); }
  /** Does the air take it along? Not the heavy ones; and nobody while they are `held` by a line or a load. */
  get floats() { return this.def.light !== false; }
  get held() { return false; }
  /** Yaw to turn towards this tick. null keeps the current heading. */
  heading() { return this.face ?? (this.vel.lengthSq() > 0.2 ? Math.atan2(-this.vel.x, -this.vel.z) : null); }
  locomote(dt) {
    if (dt <= 0) return; if (this.hop) return this._hopping(dt); const d = this.def; this._follow(_w); this.steer?.(_w, dt); if (this.hop) return; const dead = !this.alive, wade = this._avoid(_w);
    const ax = _w.x - this.vel.x, az = _w.z - this.vel.z, al = Math.hypot(ax, az), max = d.accel * this.gripK * dt * (al > 0 && this.vel.x * _w.x + this.vel.z * _w.z < 0 ? 1.5 : 1); if (!dead) { if (al > max) { this.vel.x += (ax / al) * max; this.vel.z += (az / al) * max; } else { this.vel.x = _w.x; this.vel.z = _w.z; } }
    const p = this.pos, x = p.x, z = p.z, mx = (this.vel.x + this.push.x + this.knock.x) * dt, mz = (this.vel.z + this.push.z + this.knock.z) * dt; let hit = null; this.nav.wade = wade; if (Math.abs(mx) + Math.abs(mz) > 1e-6) hit = this.nav.move(this.cls, p, mx, mz); else if (this.afloat || (this.id + this.sys.frame) % 12 === 0) /* the water lifts it up beside a deck: at once */ this.nav.resolve(this.cls, p); this.nav.wade = false; this.knock.multiplyScalar(Math.exp(-7 * dt)); if (this.knock.lengthSq() < 0.01) this.knock.set(0, 0, 0);
    const rx = (p.x - x) / dt, rz = (p.z - z) / dt, k = 1 - Math.exp(-22 * dt); this.real.x += (rx - this.real.x) * k; this.real.z += (rz - this.real.z) * k; if (hit) this.bumped?.(hit); this._unstick(dt);
    const f = this.turnTo ?? this.heading(); let want = 0; if (f !== null && !dead) { const e = wrapPi(f - this.yaw); const T = this.turnRate() * this.gripT; want = clamp(e * 7, -T, T); } this.yawRate = damp(this.yawRate, want, 13, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
  }
  /** Keeps clear of slag, hammers, pours, roads with a wagon on them and live rail; changes the wanted velocity w. True while a trough does not stop this body: it was thrown in, or is getting out. */
  _avoid(w) {
    const N = this.nav; this.stays = false; if (N.slag.length) { const s = N.slagAt(this.pos.x, this.pos.y, this.pos.z); if (s) { if (this.alive && this.stun <= 0) { const p = this.pos, a = p.x - s.x0, b = s.x1 - p.x, c = p.z - s.z0, d = s.z1 - p.z, m = Math.min(a, b, c, d), v = Math.max(3, this.def.run); w.set(m === a ? -v : m === b ? v : 0, 0, m === c ? -v : m === d ? v : 0); this.eyeBoost = Math.max(this.eyeBoost, 0.4); } return true; } }
    if (this.alive && this.mode === 'live' && this.stun <= 0) { this.sys.hazards.steer(this, w); if (N.ship) this.sys.ship.steer(this, w); else if (N.cut) this.sys.cut.steer(this, w); else if (N.works) this.sys.works.steer(this, w); else if (N.station) this.sys.station.steer(this, w); else if (N.minster) this.sys.minster.steer(this, w); else if (N.lodestar) this.sys.lodestar.steer(this, w); else if (N.pit) this.sys.hazards.pit(this, w); else if (N.tower) this.sys.hazards.tower(this, w); else this.sys.hazards.yard(this, w); } return this.knock.lengthSq() > 9;
  }
  /** Mended by someone. Returns what was actually put back. */
  heal(amount) { if (!this.alive) return 0; const a = Math.min(amount, this.maxHealth - this.health); this.health += a; return a; }
  turnRate() { return this.def.turn; }
  /** Wants to move but does not get anywhere: plan again, then sidestep, and as a last resort step onto the nearest free cell. */
  _unstick(dt) {
    if (!this.going || this.speed < 0.4 || !this.path.n || this.stays) { this.stuckT = 0; this.stuckAt.copy(this.pos); return; } this.stuckT += dt; if (this.stuckT < 0.8) return; const moved = Math.hypot(this.pos.x - this.stuckAt.x, this.pos.z - this.stuckAt.z); this.stuckT = 0; this.stuckAt.copy(this.pos); if (moved > Math.min(0.3, this.speed * 0.2)) { this.stuckN = 0; return; }
    this.stuckN++; this.needPath = true; if (this.stuckN === 2) { const n = this.nav.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 1.5); if (n >= 0) { this.nav.nodePos(n, _v); this.knock.set((_v.x - this.pos.x) * 4, 0, (_v.z - this.pos.z) * 4); } } else if (this.stuckN > 3) { this.stuckN = 0; this.halt(); this.blocked?.(); }
  }
  /** Give this robot a shove, m/s in platform space. */
  shove(x, z, k) { this.knock.x += x * k; this.knock.z += z * k; }

  // ── damage
  damage(info) {
    if (!this.alive || this.mode === 'wait') return { dealt: 0 }; if (info.weapon === 'wagon') { const now = this.ctx.time.now; if (now - (this.runOver ?? -9) < 0.8) return { dealt: 0 }; this.runOver = now; } /* one wagon, one blow */ if (this.nav.works) info = this.sys.works.hurt(this, info); else if (this.nav.station) info = this.sys.station.hurt(this, info); else if (this.nav.lodestar) info = this.sys.lodestar.hurt(this, info); const roof = info.weapon === 'roof', pass = roof || info.weapon === 'shock' || info.weapon === 'load' || info.weapon === 'fall' || info.weapon === 'scrap' ? 1 : this.armour(info); /* four metres of salt ask nobody for a shield */ if (pass === null) { this.ctx.events.emit('enemy:shield', { enemy: this, point: info.point }); this.wake(); return { dealt: 0, killed: false, blocked: true }; }
    const a = info.amount * pass; this.health -= a; this.recent += a; this.hurtT = 0; const node = info.hitbox?.node; if (info.point && this.rig.look) { const n = node ?? this.root; _v.copy(info.point).applyMatrix4(_m.copy(n.matrixWorld).invert()); if (node?.name && this.rig.rest(node.name)) _v.add(this.rig.rest(node.name)); if (info.type !== 'explosive' && info.type !== 'fire' && info.type !== 'shock') { this.rig.look.mark(_v, clamp(0.03 + a * 0.0012, 0.035, 0.11), clamp(a / 25, 0.4, 2)); if (info.weapon === 'longbow' && info.dir) this.rig.look.bore(_v, _k.copy(info.dir).transformDirection(_m), 0.048); } this.plates.hit(_v, a, info); if (a > 0 && node) this.lame(node.name, a / this.maxHealth); }
    if (!this.aware) { this.last.copy(this.T.feet); this.wake(); } this.scare = Math.max(this.scare, clamp(a / 30, 0.3, 1.5));
    const dead = this.health <= 0; if (!dead) { this.ctx.events.emit('enemy:hurt', { enemy: this, zone: info.zone, point: info.point ?? this.centre(new Vector3()) }); if (info.dir) { this.platform.dirToLocal(info.dir, _d); const c = Math.cos(this.yaw), s = Math.sin(this.yaw); _w.set(_d.x * c - _d.z * s, _d.y, _d.x * s + _d.z * c); this.flinch(_w, a, info); } if (roof) { this.stagger(this.def.roof ?? 2.4); this.body?.hs?.kick?.(-3); this.sys.impact(this, 1); } if (this.nav.works) this.sys.works.shove(this, info, a); else if (this.nav.lodestar && info.weapon === 'scrap') this.sys.lodestar.struck(this, info); } else this.die(info); return { dealt: a, killed: dead, blocked: false };
  }
  /** Hits on a leg make it drag that leg. The body leans and dips; it walks as fast as before. */
  lame(name, share) { const m = /^(?:thigh|shin|foot|toe|femur|tibia)_(\w+)$/.exec(name); if (m) this.body?.limp?.(m[1], share * 2.2); }
  /** How far to the robot's right a world point lies, metres. */
  sideOf(point) { if (!point) return 0; this.platform.toLocal(point, _v); return clamp((_v.x - this.pos.x) * Math.cos(this.yaw) - (_v.z - this.pos.z) * Math.sin(this.yaw), -0.4, 0.4); }
  /** Freeze the brain for a moment; the body reacts in animate(). */
  stagger(time) { if (this.mode !== 'live') return; this.stun = Math.max(this.stun, time); this.halt(); this.sys.director.release(this); this.cancel?.(); }

  // ── the end
  die(info = {}) {
    if (!this.alive) return; this.alive = false; if (this.toss?.pinned) this.sys.lodestar.letGo(this); this.target.alive = false; this.ctx.combat.unregister(this.target); this.sys.director.forget(this); this.sys.relist(); if (this.spot) { this.spot.claim = null; this.spot = null; } this.cleanup(); const pos = this.centre(new Vector3()), waiting = this.mode === 'wait'; this.info = info; if (waiting) { this.mode = 'dead'; this.sys.retire(this); }
    else { this.mode = 'dying'; this.dieT = info.weapon === 'overboard' || info.weapon === 'washed' || info.weapon === 'drowned' || info.weapon === 'fall' || info.weapon === 'frozen' || info.weapon === 'shock' ? 0 : this.deathDelay(info); if (this.thrown(info) || this.iced?.q || info.weapon === 'load' || info.weapon === 'roof' || info.weapon === 'breaker') this.dieT = 0; if (this.dieT <= 0 || this.airborne) this.collapse(); } this.ctx.events.emit('enemy:death', { enemy: this, type: this.type, pos, platform: this.platform, info }); if (!waiting) this.sys.mourn(this);
  }
  /** Seconds the body keeps standing after the lights go out. */
  deathDelay() { return 0; }
  /** A shotgun close by: it goes over backwards at once. Not for the heavy ones, and not for those about to blow up. A wagon throws everybody. */
  thrown(i) { if (i?.weapon === 'wagon' || i?.weapon === 'scrap') return !!i.dir; return i?.weapon === 'anvil' && (i.distance ?? 99) < 9 && this.def.mass < 500 && !/tank|cook|burst|spin|pop/.test(this.final ?? '') && !!i.dir; }
  /** Hand the body to the wreck simulation. */
  collapse() {
    this.mode = 'dead'; this.toss = null; const G = this.rig.look; if (G) G.eye = G.lamp = G.core = 0; const i = this.info ?? {}, o = this.wreckage(i); if ((i.weapon === 'wagon' || i.weapon === 'scrap') && i.dir) this.hitByWagon(i, o); else if (i.weapon === 'breaker') { o.breaks = 'all'; o.limp = true; o.topple = o.impulse = o.fling = null; o.burst = { at: this.pos.clone(), k: 3, up: 1.5 }; o.life = 0.7; } else if (i.weapon === 'washed') { o.breaks = []; o.limp = true; o.stiff = 0.1; o.topple = o.impulse = o.burst = null; o.fling = new Vector3((i.dir?.x ?? 0) * 7, 0.5, (i.dir?.z ?? 0) * 7); o.life = 4; } else if (i.weapon === 'frozen') { o.breaks = []; o.still = true; o.topple = o.impulse = o.burst = null; o.life = 16; } else if (i.weapon === 'shock') { o.breaks = []; o.topple = o.impulse = o.burst = null; if (this.salted) { o.still = true; o.life = 0.3; /* the salt closes over it */ } else { o.limp = true; o.stiff = 0.15; } } else if (this.iced?.q) { /* what the ice has hold of is brittle */ o.breaks = 'all'; o.limp = true; o.topple = o.impulse = null; o.burst = { at: this.pos.clone().setY(this.pos.y + 0.5), k: 3.4, up: 1.6 }; } else if (i.weapon === 'drowned') { o.breaks = []; o.limp = true; o.stiff = 0.6; o.topple = o.impulse = o.burst = null; o.life = 9; } else if (i.weapon === 'overboard') { o.breaks = []; o.limp = true; o.stiff = 0.1; o.topple = o.impulse = o.burst = null; o.fling = new Vector3((i.dir?.x ?? 0) * 0.5, 0, (i.dir?.z ?? 0) * 0.5); o.life = 3.2; } else if (i.weapon === 'roof' || i.weapon === 'load') { o.burst = o.impulse = null; o.limp = true; o.fling = new Vector3(0, -6, 0); /* flattened */ } else if (i.dir && i.point && !o.burst) o.impulse ??= { at: this.platform.toLocal(i.point), dir: this.platform.dirToLocal(i.dir), k: clamp((i.amount ?? 20) * (i.impulse ?? 1) * 1.6, 20, 320) }; if (!o.burst && !o.fling && this.thrown(i)) { const k = (1 - 0.05 * i.distance) * Math.cbrt(240 / this.def.mass); o.fling = this.platform.dirToLocal(i.dir, new Vector3()).setY(0).normalize().multiplyScalar(6 * k).setY(2.6 * k); } if (this.real.lengthSq() > this.vel.lengthSq()) this.vel.copy(this.real); if (!this.sys.wrecks.add(this, o)) this.sys.retire(this);
  }
  /** Run over: it flies along the road in a few pieces, spinning, and the heavier it is the less far. */
  hitByWagon(i, o) {
    const r = this.rng, k = clamp(Math.cbrt(240 / this.def.mass), 0.5, 1.35), d = this.platform.dirToLocal(i.dir, new Vector3()).setY(0).normalize(), s = r.range(-0.45, 0.45), J = this.sys.wrecks.defs[this.rig.type].joints, list = r.shuffle(J.map((j) => j[1])); o.burst = o.topple = null; o.impulse = null;
    o.breaks = list.slice(0, Math.max(2, Math.round(list.length * r.range(0.3, 0.55)))); o.limp = true; o.stiff = 0.05; o.fling = new Vector3(d.x + d.z * s, 0, d.z - d.x * s).multiplyScalar(r.range(8, 10.5) * k).setY(r.range(3.4, 5) * k); this.sys.fx('spark_shower', { pos: this.centre(new Vector3()), normal: new Vector3(d.x * 0.6, 0.8, d.z * 0.6).normalize(), scale: 1.1, life: 0.7, platform: this.platform });
  }
  /** Options for Wrecks.add: which joints break and how hard it is thrown. */
  wreckage(i) { const blast = i.type === 'explosive', over = -this.health / this.maxHealth; if (blast || over > 0.7) return { breaks: 'all', burst: { at: i.origin ? this.platform.toLocal(i.origin) : this.platform.toLocal(this.centre(_w)).add(_d.set(0, -0.3, 0)), k: blast ? 9 : 5 }, limp: true };
    // Fall the way the shot pushed, or simply forwards.
    let x = -Math.sin(this.yaw), z = -Math.cos(this.yaw); if (i.dir && this.rng.chance(0.75)) { this.platform.dirToLocal(i.dir, _d); x = _d.x; z = _d.z; } const a = this.rng.range(-0.5, 0.5), c = Math.cos(a), s = Math.sin(a); return { breaks: [], topple: { x: x * c - z * s, z: x * s + z * c, k: this.rng.range(1.5, 2.6) } }; }

  // ── looks
  /** How white it is in the ice works, 0..1. */
  get frosting() { return 0.42; }
  /** Lamps and eyes of a robot far away in the dark cover a pixel or two: they have to be brighter to be seen at all. */
  get farGlow() { return 1 + 3 * (this.ctx.environment?.dark ?? 0) * smoothstep(5, 24, this.dist); }
  glow(dt) {
    if (this.alive) this.plates.tick(dt); const L = this.rig.look; if (!L) return; L.cool(dt); L.rime = this.nav.works ? this.frosting : 0; const f = clamp(this.health / this.maxHealth, 0, 1), hurt = this.alive ? smoothstep(0.75, 0.1, f) : 1; L.soot = damp(L.soot, hurt * 0.85, 4, dt); let e = (this.def.glow ?? 1) * (this.aware ? 6.5 : 3) * (1 + 1.2 * smoothstep(12, 40, this.dist)) * this.farGlow; if (this.alive && f < 0.4) e *= 0.35 + 0.65 * (noise1(this.t * 14, this.id) > -0.25 ? 1 : 0.1); if (this.mode === 'dying') e *= Math.max(0, noise1(this.t * 26, this.id) + 0.4) * clamp(this.dieT * 2.5, 0, 1); else if (!this.alive) e = 0;
    L.eye = damp(L.eye, e + this.eyeBoost * 9, this.eyeBoost > 0 ? 30 : 22, dt); L.lamp = this.alive ? (f < 0.4 ? (noise1(this.t * 9, this.id + 3) > 0 ? 0.55 : 0.08) : 0.55) : damp(L.lamp, 0, 6, dt);
    if (this.alive && f < 0.42 && (this.fxT -= dt) <= 0) { this.fxT = this.rng.range(0.35, 1.3) * (0.4 + f * 1.6); this.centre(_v); _v.x += (Math.random() - 0.5) * 0.3; _v.y += (Math.random() - 0.2) * 0.4; this.sys.fx(Math.random() < 0.6 ? 'sparks' : 'smoke_puff', { pos: _v.clone(), normal: new Vector3(Math.random() - 0.5, 0.8, Math.random() - 0.5).normalize(), scale: 0.5, platform: this.platform }); }
  }
}
