// Shared services for all robots: what the player is doing, navigation and cover per vehicle, attack tokens, shooting, wrecks.
import { Vector3, Matrix4 } from 'three';
import { clamp, clamp01 } from '../core/math.js';
import { Nav, Sight } from './nav.js'; import { Covers } from './cover.js'; import { Director } from './director.js'; import { Wrecks, wreckDefs } from './wreck.js'; import { RigFactory, JOINTS } from './rig.js'; import { Climb } from './climb.js'; import { Hazards } from './hazards.js'; import { Charges } from './charge.js'; import { Blasts } from './blasts.js'; import { Ship } from './ship.js'; import { Cut } from './cut.js'; import { Works } from './works.js'; import { Station } from './station.js'; import { Minster } from './minster.js'; import { Lodestar } from './lodestar.js';

const _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _u = new Vector3(), _r = new Vector3(), UP = new Vector3(0, 1, 0);

export class System {
  constructor(ctx) {
    this.ctx = ctx; this.rng = ctx.rng; this.rigs = new RigFactory(ctx); this.navs = new Map(); this.sight = new Sight(this.navs, [...ctx.convoy.buckets, ...(ctx.convoy.lifts ?? [])], ctx.convoy.skiff?.platform); /** Wind, jets, lines and the skiff (part seven). */ this.ship = new Ship(this); /** Pounds, races and barges (part eight). */ this.cut = new Cut(this); /** Ice and what goes on on it (part nine). */ this.works = new Works(this); /** Pans and bars, and whoever stands in them (part ten). */ this.station = new Station(this); /** Melting stones, streams, floors that go, umbrellas (part eleven). */ this.minster = new Minster(this); /** Coils that pull and steel that flies (part twelve). */ this.lodestar = new Lodestar(this); this.director = new Director(this); this.wrecks = new Wrecks(this, wreckDefs(JOINTS)); this.climb = new Climb(this); /** Hammers, falling slag, burning floor, mortar shells. */ this.hazards = new Hazards(this); /** What menders leave behind. */ this.charges = new Charges(this); /** Charges that shotfirers have planted. */ this.blasts = new Blasts(this); /** Sets of points a pointsman is running for. */ this.jobs = new Map(); /** Until when no coupler may hook the player again. */ this.hookFree = 0; /** Ledgers that stand, by registrar. */ this.walls = new Map(); this._covers = new Map(); this._views = new Map(); this.list = []; this.alive = []; this.frame = 0; /** When this run (or respawn) began. */ this.since = 0; this.nextId = 1; this.turn = 0;
    /** Snapshot of the player, world space. vel is measured, so it includes the vehicle's own motion. */
    this.player = { alive: true, pos: new Vector3(), eye: new Vector3(), chest: new Vector3(), fwd: new Vector3(0, 0, -1), vel: new Vector3(), prev: new Vector3(), speed: 0, /** The plating they are on (part twelve), or null. */ plate: null, sliding: false, dashing: false, grounded: true, platform: null, health: 100, fresh: true, /** In the pit with no light on them and no shot fired: robots at a distance lose them (robot.js). */ dark: false };
  }
  /** Grids are made in this order: the first train, the trucks, then the second train, the yard, the town and the tower. */
  init() { const C = this.ctx.convoy, train = (n) => C.cars.filter((P) => (P.vehicle?.def.train ?? 1) === n); for (const P of train(5)) this._walls(P); for (const P of [...train(1), ...C.outriders, ...train(2), ...train(3), ...train(4), ...train(5), ...train(6), ...train(7), ...train(8), ...train(9), ...train(10), ...train(11)]) this.navs.set(P, new Nav(P)); this.hazards.init(); this.charges.init(); this.blasts.init(); this.ship.init(); this.works.init(); this.station.init(); this.minster.init(); this.lodestar.init(); }
  /** The Lodestar is there: her grids come when somebody goes to her, and not before (core/parts.js). */
  board() { for (const P of this.ctx.convoy.trainCars(12)) if (!this.navs.has(P)) this.navs.set(P, new Nav(P)); }
  /** The piece of ground a vehicle without a grid (a bucket of the ropeway, a car or a weight of a hoist) hangs over; any other vehicle is its own. */
  section(P) { if (!P?.def?.noNav) return P; const b = this.ctx.convoyArt?.ropeway?.buckets?.find((q) => q.vehicle === P), id = b?.platform?.id ?? b?.platform; if (id) return this.ctx.convoy.get(id); return this.ctx.convoy.trainCars(this.ctx.convoy.train >= 6 ? this.ctx.convoy.train : P.def.train ?? 4).find((c) => Math.abs(P.position.z - c.position.z) <= c.size[2] / 2) ?? null; }
  /** Is the player on a bucket or a hoist: off every grid, over everybody's heads? */
  get aloft() { return !!this.player.platform?.def?.noNav; }
  /**
   * Where a robot goes that is after a player on a bucket: some metres off to the side, where it can see past the tub, else as close under it as it can walk. Null if there is no such place.
   * Robot.go() uses it by itself when it is told to go to the player's feet.
   */
  goal(r) {
    const now = this.ctx.time.now, g = (r.under ??= { at: new Vector3(), ok: false, until: -1 }); if (now < g.until) return g.ok ? g.at : null; g.until = now + 0.45; g.ok = false; if (r.nav.indoor) return this._below(r, g); const N = r.nav, c = r.cls, f = r.T.feet, n0 = N.nearest(c, r.pos.x, r.pos.y, r.pos.z, 1.5); if (n0 < 0) return null; const comp = N.comp[c][n0]; let best = -1, bs = 1e9;
    for (let i = 0; i < 9; i++) { const a = r.bearing + Math.PI + (i * Math.PI) / 4, R = i < 8 ? 5 : 0, x = clamp(f.x - Math.sin(a) * R, 1 - N.W / 2, N.W / 2 - 1), z = clamp(f.z - Math.cos(a) * R, 1 - N.L / 2, N.L / 2 - 1); let n = -1; for (const y of [N.floor(x, z, f.y, 0.5, 30), N.P.size[1]]) if (y === y && (n = N.nearest(c, x, y, z, 2.5, comp)) >= 0) break; if (n < 0) continue; N.nodePos(n, _a); r.platform.toWorld(_b.copy(_a).setY(_a.y + 1.5), _b); const s = _a.distanceTo(r.pos) + (this.sight.clear(_b, this.player.chest, true) ? 0 : 14) + (N.cost[n] > 2 ? 6 : 0); if (s < bs) { bs = s; best = n; } }
    if (best < 0) return null; N.nodePos(best, g.at); g.ok = true; return g.at;
  }
  /** Is the player on a storey of the hall that this robot cannot walk to? Looked at twice a second. */
  cutOff(r) {
    const now = this.ctx.time.now, q = (r.apart ??= { until: -1, on: false }); if (now < q.until) return q.on; q.until = now + 0.4 + r.id % 7 * 0.02; const f = r.T.feet, N = r.nav, c = r.cls; if (this.player.platform && this.player.platform !== r.platform) return (q.on = false); if (this.player.plate) return (q.on = true); /* on a wall: nobody walks there */ if (!this.player.grounded) return q.on; /* in mid-air: as it was */
    const a = N.nearest(c, r.pos.x, r.pos.y, r.pos.z, 1.5), b = N.nearest(c, f.x, f.y, f.z, 2); return (q.on = a >= 0 && b >= 0 && N.comp[c][a] !== N.comp[c][b]);
  }
  /** The same for a hall with galleries: any storey it can walk to, up to one above the player, from where it sees them; not on a landing. */
  _below(r, g) {
    const N = r.nav, c = r.cls, f = r.T.feet, n0 = N.nearest(c, r.pos.x, r.pos.y, r.pos.z, 1.5); if (n0 < 0) return null; const comp = N.comp[c][n0], spin = (r.id * 1.7) % 6.28; let best = -1, bs = 1e9;
    for (let i = 0; i < 14; i++) { const a = spin + i * 2.4, R = 3.5 + (i % 5) * 1.9, x = clamp(f.x + Math.sin(a) * R, 1 - N.W / 2, N.W / 2 - 1), z = clamp(f.z + Math.cos(a) * R, 1 - N.L / 2, N.L / 2 - 1); let top = f.y + 4.6; for (let k = 0; k < 3; k++) { const y = N.floor(x, z, top, 0, 30); if (y !== y) break; top = y - 1; const n = N.nearest(c, x, y, z, 1.5, comp); if (n < 0 || N.cost[n] > 2) continue; N.nodePos(n, _a); r.platform.toWorld(_b.copy(_a).setY(_a.y + 1.5), _b); const s = _a.distanceTo(r.pos) + Math.abs(_a.y - r.pos.y) * 2 + (this.sight.clear(_b, this.player.chest, true) ? 0 : 16); if (s < bs) { bs = s; best = n; } } }
    if (best < 0) return null; N.nodePos(best, g.at); g.ok = true; return g.at;
  }
  nav(P) { if (P.def?.noNav) throw new Error(`[enemies] ${P.id} has no grid`); let n = this.navs.get(P); if (!n) this.navs.set(P, (n = new Nav(P))); if (!n.grid) { if (!n.job || n.next._stale()) n.redo(); n.work(); } return n; }
  covers(P) { let c = this._covers.get(P); if (!c) this._covers.set(P, (c = new Covers(this.nav(P)))); return c; }
  /** The player in a vehicle's own space: {feet, eye, chest, fwd, vel}. */
  view(P) { let v = this._views.get(P); if (!v) { this._views.set(P, (v = { P, feet: new Vector3(), eye: new Vector3(), chest: new Vector3(), fwd: new Vector3(), vel: new Vector3() })); this._see(v); } return v; }
  _see(v) { const p = this.player, P = v.P; P.toLocal(p.pos, v.feet); P.toLocal(p.eye, v.eye); P.toLocal(p.chest, v.chest); P.dirToLocal(p.fwd, v.fwd); v.vel.copy(p.vel); }
  _snapshot(dt) {
    const c = this.ctx.player, p = this.player, b = c.body; p.alive = c.alive !== false; if (this.ship.spared) { p.alive = false; p.vel.set(0, 0, 0); p.speed = 0; p.fresh = true; return; } /* over the side: as if they were not there, and everybody goes on from where they last were */ p.pos.copy(b.pos); p.eye.copy(c.eyePos); if (c.target?.aimPoint) c.target.aimPoint(p.chest); else p.chest.copy(b.pos).addScaledVector(UP, 1.1); p.fwd.copy(c.forward); /* On plating their feet are on a wall: for everybody who reckons from feet they are where those of somebody would be who stood upright with their chest in the same place. */ if (c.plate !== p.plate) { p.plate = c.plate ?? null; p.fresh = true; } if (p.plate) p.pos.copy(p.chest).addScaledVector(UP, -1.1); p.sliding = !!c.sliding; p.dashing = !!c.dashing; p.grounded = !!b.grounded; p.platform = b.platform; p.health = c.health; p.dark = this.ctx.convoy.train === 6 && !!c.dark;
    _d.subVectors(p.pos, p.prev).multiplyScalar(1 / Math.max(dt, 1e-4)); if (p.fresh || _d.lengthSq() > 45 * 45) _d.set(0, 0, 0); p.fresh = false; p.prev.copy(p.pos); p.vel.lerp(_d, 1 - Math.exp(-20 * dt)); p.speed = Math.hypot(p.vel.x, p.vel.z); for (const v of this._views.values()) this._see(v);
  }
  relist() { this.alive = this.list.filter((r) => r.alive); }

  update(dt) {
    if (dt <= 0) return; this.frame++; this._snapshot(dt); for (const n of this.navs.values()) if (n.P.enabled) n.refresh(dt); this._survey(); this.ship.update(); this.cut.update(); this.works.update(); this.station.update(dt); this.minster.update(); this.lodestar.update(); this.hazards.update(dt); this.charges.update(dt); this.blasts.update(dt); const L = this.list; if (!L.length && !this.wrecks.list.length) return; this.director.update(dt);
    const used = (this._used ??= new Set()); used.clear(); for (const r of L) used.add(r.platform); for (const W of this.wrecks.list) used.add(W.P); for (const P of used) P.object3D.matrixWorld.copy(P.matrix); for (const P of used) { const n = this.navs.get(P); if (!n?.grid) continue; if (n.bays.length || n.ship || n.cut || n.works || n.station || n.minster || n.lodestar) n.settle(); const fresh = this.frame % (n.minster || n.lodestar ? 2 : 10) === 0 && n.sync(), again = (n.ship || n.cut || n.works || n.station || n.minster || n.lodestar) && n.version !== n.told; n.told = n.version; if ((fresh && n.pit) || again) for (const r of this.alive) if (r.nav === n && r.going) r.needPath = true; /* a road has shut or opened, a cell hangs slack or stands again */ } for (const P of used) if (this._covers.has(P)) this._covers.get(P).update(this.view(P), 9);
    // Two path searches per tick at most; robots take turns.
    let budget = this.player.platform?.def?.hoists ? 1 : 2; /* longer ways in the tower */ for (let i = 0; i < this.alive.length && budget; i++) { const r = this.alive[(this.turn + i) % this.alive.length]; if (r.needPath && r.mode === 'live') { this._crowd(r); r.plan(); budget--; this.turn += i + 1; } }
    this._separate(dt); for (let i = 0; i < L.length; i++) { const r = L[i]; if (r.mode === 'dead') continue; if (!r.platform.enabled) { if (r.alive) r.die({ type: 'script' }); continue; } r.update(dt); }
    this.wrecks.update(dt); for (let i = L.length - 1; i >= 0; i--) if (L[i].gone) L.splice(i, 1);
  }
  /** Grids are made and redone a few portions per tick so that it never costs a frame: the player's vehicle first, then down the line. */
  _survey() { let n = this.navs.get(this.player.platform); if (!n || (n.grid && !n.job)) { n = null; for (const q of this.navs.values()) if (!q.grid || q.job) { if (q.P.enabled) { n = q; break; } n ??= q; } } /* what is on stage goes first */ if (n) { if (!n.job) n.redo(); n.work(26); return; } for (const q of this.navs.values()) { const c = this.covers(q.P); if (c.version !== q.built) return c._build(); } /* then the hiding places, one vehicle per tick */ }
  _crowd(me) { const n = me.nav; n.crowdClear(); for (const r of this.alive) if (r !== me && r.platform === me.platform && r.mode === 'live' && r.real.lengthSq() < 0.5) n.crowdAdd(r.pos.x, r.pos.y, r.pos.z, 0.55 + r.def.gap * 0.5); }
  /** Keep robots out of each other. The one that is on its way gives way less than the one standing around. */
  _separate(dt) {
    const L = this.alive; for (const r of L) r.push.set(0, 0, 0); for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.mode !== 'live' || a.hop) continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.mode !== 'live' || b.platform !== a.platform || b.hop) continue; const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, dz = b.pos.z - a.pos.z, m = a.def.gap + b.def.gap, d2 = dx * dx + dz * dz; if (d2 > m * m || Math.abs(dy) > 1.4) continue; const d = Math.sqrt(d2) || 0.01, k = ((m - d) / m) * 5.5, wa = b.def.mass / (a.def.mass + b.def.mass), nx = d2 > 1e-4 ? dx / d : Math.sin(a.id), nz = d2 > 1e-4 ? dz / d : Math.cos(a.id), s = (a.id < b.id ? 1 : -1) * 0.35; a.push.x -= (nx + nz * s) * k * wa; a.push.z -= (nz - nx * s) * k * wa; b.push.x += (nx + nz * s) * k * (1 - wa); b.push.z += (nz - nx * s) * k * (1 - wa); } }
    // The player is solid too.
    const p = this.player; if (p.alive) for (const r of L) { if (r.mode !== 'live' || r.hop || r.def.flies || r.def.gap >= 1.5) continue; const f = r.T.feet, dx = r.pos.x - f.x, dz = r.pos.z - f.z, d = Math.hypot(dx, dz), m = 0.45 + r.def.gap * 0.6; if (d < m && Math.abs(r.pos.y - f.y) < 1.5) { const k = ((m - d) / m) * 6; r.push.x += (dx / (d || 1)) * k; r.push.z += (dz / (d || 1)) * k; } }
  }

  // ── group behaviour
  spread(from, radius) { for (const r of this.alive) if (r !== from && !r.aware && r.platform === from.platform && r.pos.distanceTo(from.pos) < radius && r.mode === 'live') { r.wake(true); r.react += this.rng.range(0.15, 0.7); } }
  mates(me) { let n = 0; for (const r of this.alive) if (r !== me && r.platform === me.platform && r.mode === 'live') n++; return n; }
  flankers(me) { let n = 0; for (const r of this.alive) if (r !== me && r.platform === me.platform && r.purpose === 'flank') n++; return n; }
  /** A robot fell: those near it flinch, take cover a little longer, and the sleeping ones wake up. */
  mourn(dead) { for (const r of this.alive) { if (r.platform !== dead.platform || r.mode !== 'live') continue; const d = r.pos.distanceTo(dead.pos); if (d > 9) continue; r.wake(true); r.scare = Math.max(r.scare, 1.1 - d * 0.08); r.onLoss?.(dead, d); } }
  /** Player bullets striking close by keep heads down. */
  nearMiss(pos) { for (const r of this.alive) if (r.mode === 'live' && Math.abs(r.centre(_a).y - pos.y) < 2 && _a.distanceTo(pos) < 1.7) { r.scare = Math.max(r.scare, 0.55); if (!r.aware) r.wake(); } }
  noise(pos, radius) { for (const r of this.alive) if (!r.aware && r.mode === 'live' && r.centre(_a).distanceTo(pos) < radius) { r.wake(true); r.react += this.rng.range(0.1, 0.6); } }
  /** A live grenade this robot has noticed within reach, or null. Noticing takes a moment, and some never do. */
  danger(r, radius) {
    const L = this.ctx.combat.projectiles, now = this.director.t; for (let i = 0; i < L.length; i++) { const p = L[i]; if (!p.alive || p.team !== 'player' || (p.kind !== 'grenade' && p.fuse === undefined) || r.centre(_a).distanceTo(p.pos) > radius) continue; if (r.nade?.p !== p) r.nade = { p, at: now + this.rng.range(0.35, 0.95), dull: this.rng.chance(0.3) }; if (!r.nade.dull && now >= r.nade.at) return p; } return null;
  }
  /** A hanging load that is about to sweep over this robot, or null. secs: how far ahead to look. */
  load(r, secs = 0.8) { for (const s of r.nav.dyn) { if (s.kind !== 'load' || !s.on) continue; const v = s.vz || 0, dz = r.pos.z - s.cz, gap = Math.abs(dz) - (s.z1 - s.z0) / 2; if (Math.abs(r.pos.x - s.cx) > (s.x1 - s.x0) / 2 + 0.6 || Math.abs(v) < 0.35 || s.y0 > r.pos.y + r.def.height + 0.3) continue; if (gap < 0.55 || (dz * v > 0 && gap < Math.abs(v) * secs + 0.55)) return s; } return null; }
  /** Can this robot walk to (near) a point of its own vehicle? */
  reach(r, p, slack = 2) { if (this.aloft || (r.nav.indoor && this.cutOff(r))) return !!this.goal(r); if (this.player.platform && this.player.platform !== r.platform) return false; const n = r.nav, a = n.nearest(r.cls, r.pos.x, r.pos.y, r.pos.z, 1.5); return a >= 0 && n.nearest(r.cls, p.x, p.y, p.z, slack, n.comp[r.cls][a]) >= 0; }

  // ── attacks
  /**
   * Shoot at the player (or where they were last seen) with human-like error: worse at range, against fast targets, while the player
   * slides or dashes, and right after spotting them. Returns the projectile.
   */
  fireAt(r, { muzzle, kind, speed, damage, spread, lead = 0.8, weapon, splash, radius = 0.07, gravity = 0, at = null, life = 4, walk = null }) {
    const p = this.player, from = new Vector3().setFromMatrixPosition(muzzle.matrixWorld), lost = r.astray; if (at && !lost) _a.copy(at); else if (lost) this.target(r, _a); else if (r.canSee || r.lostT < 0.35) _a.copy(p.chest); else { r.platform.toWorld(r.last, _a); _a.y += 1.1; _a.x += this.rng.range(-0.6, 0.6); } const dist = _a.distanceTo(from), t = dist / speed; if (!at && !lost) _a.addScaledVector(p.vel, t * lead); if (walk) _a.add(walk); if (gravity) _a.y += 0.5 * gravity * t * t;
    const dir = _d.subVectors(_a, from).normalize().clone(); let err = spread / (lost ? BLIND : 1); if (!lost && (!at || at.fuzzy)) { const lat = Math.sqrt(Math.max(0, p.vel.lengthSq() - p.vel.dot(dir) ** 2)); err *= (0.7 + dist / 48) * (1 + Math.min(lat, 9) * 0.06 + (p.sliding ? 0.6 : 0) + (p.dashing ? 1.6 : 0)) * (r.seeT < 0.9 ? 1.5 : 1); } err = (err / this.ctx.difficulty.accuracy) * (Math.PI / 180); _r.crossVectors(dir, UP).normalize(); _u.crossVectors(_r, dir); const g = () => this.rng.next() + this.rng.next() - 1; dir.addScaledVector(_r, g() * err * 1.6).addScaledVector(_u, g() * err * 1.1).normalize();
    // Never shoot through the thing the barrel is poking into.
    r.fireFrom(_b); if (!this.sight.clear(_b, from, true)) from.copy(_b); const s = this.ctx.combat.spawnProjectile({ kind, pos: from, vel: dir.clone().multiplyScalar(speed), team: 'enemy', damage, radius, life, source: r, splash, gravity }); this.ctx.events.emit('enemy:fire', { enemy: r, weapon, muzzle: from.clone(), dir: dir.clone() }); return s;
  }
  /** What it shoots at, world space: the player's chest, or where it last saw that. */
  target(r, out) { return r.astray ? r.platform.toWorld(r.T.chest, out) : out.copy(this.player.chest); }
  /** A burst starts off target and walks onto it: the first bolts whizz past, which is all the warning a player needs. k: how far off, metres. */
  walkIn(r, k, out) { const d = _d.subVectors(this.target(r, _a), r.centre(_b)).setY(0).normalize(), s = this.rng.sign(); return out.set(-d.z * s, 0, d.x * s).multiplyScalar(k * this.rng.range(0.7, 1.3)).setY(k * this.rng.range(-0.15, 0.55)); }
  /** Contact attack on the player. Returns true if it connected. */
  strike(r, { range, arc = Math.PI, amount, knock = 0, weapon, up = 1.2, tall = 1.5, type = 'melee' }) {
    const p = this.player; if (!p.alive || r.astray) return false; const T = r.T, dx = T.feet.x - r.pos.x, dz = T.feet.z - r.pos.z, d = Math.hypot(dx, dz); if (d > range || Math.abs(T.feet.y - r.pos.y) > tall) return false; const f = Math.abs(((Math.atan2(-dx, -dz) - r.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (f > arc && d > 0.7) return false; if (!this.sight.clear(r.eyeAt(_a), p.chest, true)) return false;
    const dir = r.platform.dirToWorld(_d.set(dx / (d || 1), 0, dz / (d || 1)), new Vector3()); this.hitPlayer(r, amount, dir, weapon, type); if (knock) this.ctx.player.knockback?.(dir.clone().multiplyScalar(knock).setY(up)); return true;
  }
  hitPlayer(r, amount, dir, weapon, type) { if (r.astray && weapon !== 'flame') return; /* it struck at where it thought they were */ this.ctx.combat.damage(this.ctx.player.target, { amount, point: this.player.chest.clone(), normal: dir.clone().negate(), dir: dir.clone(), zone: 'body', weapon, team: 'enemy', source: r, type, impulse: 2, origin: r.centre(new Vector3()) }); }

  // ── feedback for other modules
  step(r, pos, weight) { const w = new Vector3().copy(pos).applyMatrix4(r.platform.matrix); this.ctx.events.emit('enemy:step', { enemy: r, pos: w, weight: clamp01(weight), surface: r.foot === 'grit' ? 'grit' : r.nav.surface(pos.x, pos.z, pos.y) }); }
  /** Something heavy came down. k: 0..1 */
  impact(r, k) { const w = r.platform.toWorld(r.pos, new Vector3()); this.ctx.events.emit('enemy:step', { enemy: r, pos: w, weight: clamp(0.4 + k * 0.6, 0, 1), surface: r.foot === 'grit' ? 'grit' : r.nav.surface(r.pos.x, r.pos.z, r.pos.y) }); if (k > 0.5) { this.fx('dust_land', { pos: w, normal: new Vector3(0, 1, 0), scale: 0.6 + k * 0.7 * (r.def.mass > 800 ? 1.8 : 1), platform: r.platform }); this.ctx.cameraRig.shake(0.22 * k * (r.def.mass > 800 ? 2 : 1), { pos: w, radius: 24 }); } }
  fx(name, o) { try { return this.ctx.fx?.spawn?.(name, o) ?? NOFX; } catch (e) { if (!this._fxErr) { this._fxErr = true; console.error('[enemies] fx.spawn failed', name, e); } return NOFX; } }
  sound(name, o) { try { return this.ctx.audio?.play?.(name, o) ?? NOFX; } catch { return NOFX; } }

  /** Shove a vehicle. The yard is solid ground: nothing there moves. */
  jolt(P, o) { if (!this.ctx.convoy.still) this.ctx.convoy.jolt(P.id, o); }
  /** A wall for a registrar to put up: one of the few that a hall has. Null if they are all in use. */
  ledgerOf(P, r) { this._walls(P); for (const c of P.colliders) if (c.kind === 'ledger' && !c.enabled) { this.walls.set(r, c); return c; } return null; }
  _walls(P) { if (!P.colliders.some((c) => c.kind === 'ledger')) for (let i = 1; i <= WALLS; i++) P.addCollider({ name: `ledger_${i}`, kind: 'ledger', surface: 'metal', c: [0, P.size[1] + 1, 0], s: [2, 1.6, 0.16], tags: ['dynamic'], enabled: false }); }
  freeLedger(r) { this.walls.delete(r); }
  /** Something of several tonnes has come down here (world point): a ledger that stands there goes with it. The hoist does the damage to whoever is under it. */
  crush(pos, radius) { for (const r of this.alive) r.crushed?.(pos, radius); }
  /** An aisle of a hall has shut. */
  crushIn(P, box) { for (const r of this.alive) if (r.platform === P) r.squeezed?.(box); }
  // ── entrances
  /** How far up a robot that drops in begins: h, or just under the roof if there is one. */
  sky(r, h) { const p = r.pos; let top = h; if (r.nav.ship || r.nav.cut || r.nav.works || r.nav.station || r.nav.minster || r.nav.lodestar) { top = r.marker?.from ? Math.max(3, r.marker.from - p.y) : 14; for (const s of r.nav.shapes) if (s.on && s.solid && s.skin === null && s.over(p.x, p.z) && s.y0 > p.y + 2.5) top = Math.min(top, s.y0 - p.y - r.def.height - 0.2); return Math.max(1, top); } if (r.nav.pit) return r.nav.roofOver(p.x, p.z, p.y + 1) - p.y - 0.15; if (r.nav.tower) { for (const s of r.nav.shapes) if (s.kind === 'ceiling') return s.y0 - p.y - 0.15; } /* out of a hatch in the ceiling, whole: it is behind it to begin with */ for (const s of r.nav.shapes) if ((s.kind === 'roof' || (s.solid && COVERED.has(s.kind))) && s.on && s.over(p.x, p.z) && s.y0 > p.y + 1) top = Math.min(top, s.y0 - p.y - r.def.height - 0.4); return top; }
  /** Would a robot appearing at this spot pop up in front of the player's eyes? */
  watched(r) {
    const c = this.ctx, g = c.game; if (g.state !== 'playing' || g.cinematic || !this.player.alive || c.time.now - this.since < 1.2) return false; const cam = c.camera; r.platform.toWorld(_a.set(r.pos.x, r.pos.y + 1, r.pos.z), _a); _d.subVectors(_a, this.player.eye); const l = _d.length(); if (l > 48 || _d.dot(this.player.fwd) < l * 0.35) return false; void cam; return this.sight.clear(this.player.eye, _a) || this.sight.clear(this.player.eye, _b.set(_a.x, _a.y + 0.8, _a.z));
  }
  /** A better way in than simply being there: from the sky if it is open, else over the side. */
  entrance(r) { if (r.nav.works || r.nav.station || r.nav.minster || r.nav.lodestar) { /* nobody comes up through ice, cement or a floor: out of a hatch, or down from the sky or from between the pipes */ const how = r.nav.indoor ? this._hatch(r) : 'drop'; return how === 'climb' && r.marker?.type !== 'climb' ? 'drop' : how; } if (r.nav.indoor) return this._hatch(r); const p = r.pos, open = !r.nav.shapes.some((s) => s.on && s.solid && s.y0 > p.y + 1.5 && s.y0 < p.y + 22 && s.dist(p.x, p.z) < 0.9); return open ? 'drop' : 'climb'; }

  /** In the tower and the pit: out of the nearest hatch of the hall, in the floor or in the ceiling, on the same storey; without one, down from the ceiling if there is nothing between, else over the balustrade. */
  _hatch(r) {
    const N = r.nav, c = r.cls, p = r.pos, f = r.T.feet, n0 = N.nearest(c, p.x, p.y, p.z, 1.5), comp = n0 >= 0 ? N.comp[c][n0] : 0; let best = null, bs = 12; for (const m of r.platform.markers.values()) { if ((m.type !== 'climb' && m.type !== 'drop') || Math.abs(m.pos.y - p.y) > 1) continue; let s = Math.hypot(m.pos.x - p.x, m.pos.z - p.z); if (s > 11 || Math.hypot(m.pos.x - f.x, m.pos.z - f.z) < 3.5) continue; for (const o of this.alive) if (o !== r && o.mode === 'intro' && Math.hypot(o.home.x - m.pos.x, o.home.z - m.pos.z) < 1.2) s += 6; const n = N.nearest(c, m.pos.x, m.pos.y, m.pos.z, 1); if (n < 0 || N.comp[c][n] !== comp) continue; if (s < bs) { bs = s; best = m; } }
    if (best) { p.copy(best.pos); r.home.copy(p); r.stuckAt.copy(p); r.marker = best; return best.type; } return N.shapes.some((s) => s.on && s.solid && s.kind !== 'ceiling' && s.y0 > p.y + 1.5 && s.dist(p.x, p.z) < 0.9) ? 'climb' : 'drop';
  }

  // ── book-keeping
  retire(r) { if (r.gone) return; r.gone = true; r.mode = 'dead'; this.wrecks.drop(r); this.rigs.put(r.rig); }
  clear() { this.since = this.ctx.time.now; this.hookFree = 0; this.jobs.clear(); for (const r of this.list) { if (r.alive) { r.alive = r.target.alive = false; this.ctx.combat.unregister(r.target); r.cleanup(); } if (r.spot) r.spot.claim = null; if (!r.gone) { r.gone = true; r.mode = 'dead'; this.rigs.put(r.rig); } } this.wrecks.list.length = 0; this.hazards.clear(); this.ship.clear(); this.cut.clear(); this.works.clear(); this.station.clear(); this.minster.clear(); this.lodestar.clear(); this.blasts.reset(); this.list.length = 0; this.alive = []; this.director.reset(); for (const c of this._covers.values()) c.clear(); this.player.fresh = true; }
}
/** In the town these may be over somebody's head too. */
const COVERED = new Set(['house', 'arcade', 'awning', 'pipebridge', 'catwalk', 'bandstand', 'gallery']);
/** Ledgers that may stand in one hall at a time. */
const WALLS = 3;
/** How well somebody shoots who has lost the player in the dark. */
const BLIND = 0.35;
const NOFX = { stop() {}, set() {} };
