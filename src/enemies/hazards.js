// Things that hurt whoever stands in the wrong place: the Vesper's drop hammers and ladles (owned by the convoy art, robots only keep out
// of their way), the yard's wagons and live rail (likewise), burning patches of floor left by stokers, and the thumpers' shells on their way down.
import { Vector3 } from 'three'; import { clamp } from '../core/math.js'; import { TRACK_HALF } from '../world/layout.js';

/** Length of each phase of a hammer's cycle, seconds. Blow at the end of 'drop'. */
export const PRESS = { up: 1.5, warn: 0.45, drop: 0.12, down: 0.5, rise: 0.85 };
const ORDER = ['up', 'warn', 'drop'], MARGIN = 0.55, CLEAR = 0.62; // CLEAR: seconds into the rise until a robot fits underneath
/** Live rail: seconds of each phase. Robots are off it this long before it warns. */
export const LIVE = { off: 2.6, warn: 0.6, on: 1.4 }; const EARLY = 0.75;
/** A bucket: radius that its salt hits, and seconds until it is upside down. */
const SALT = 2.4, TIP = 0.5, NONE = [];
const MAX_FIRES = 14, _v = new Vector3(), _w = new Vector3(), _n = { x: 0, z: 0 }, UP = new Vector3(0, 1, 0);

export class Hazards {
  constructor(sys) { this.sys = sys; this.pours = []; /** Bucket loads on their way down: {b, P, x, y, z, r, t, born}. */ this.loads = []; /** Since when each landing place that the ropeway names has been known. */ this.known = new WeakMap(); this.zones = new Map(); this.fires = []; this.shells = []; this.press = new Map(); this.fireT = 0; /** Roads that are about to be used, by vehicle: {segs, born: Map(road -> since when)}. */ this.roads = new Map(); this.strips = new Map(); }
  init() {
    const e = this.sys.ctx.events; e.on('convoy:train', () => this.press.clear());
    e.on('bucket:release', ({ bucket: b }) => { const P = this.sys.section(b?.vehicle); if (P && b.vehicle) { this.loads.push({ b, P, x: 0, y: 0, z: 0, r: SALT, t: 2.5, born: this.sys.ctx.time.now }); this._aim(this.loads.at(-1)); } }); e.on('bucket:land', ({ bucket: b }) => { this.loads = this.loads.filter((q) => q.b !== b); });
    e.on('ladle:pour', ({ platform, marker, pos, stage, time = 1.4 }) => { if (stage !== 'telegraph') return; const P = typeof platform === 'string' ? this.sys.ctx.convoy.get(platform) : platform, m = P?.markers.get(marker); if (!P || !(m || pos)) return; if (m) _v.copy(m.pos); else P.toLocal(pos, _v); this.pours.push({ P, x: _v.x, y: _v.y, z: _v.z, r: m?.def?.r ?? m?.r ?? 1.5, t: time + 1.2 + 4 }); });
  }
  clear() { for (const f of this.fires) f.fx.stop(); for (const s of this.shells) s.ring?.stop?.(); this.loads.length = this.pours.length = this.fires.length = this.shells.length = 0; this.press.clear(); this.roads.clear(); this.strips.clear(); }

  update(dt) {
    for (const h of this.press.values()) h.fresh = false;
    for (let i = this.pours.length - 1; i >= 0; i--) if ((this.pours[i].t -= dt) <= 0) this.pours.splice(i, 1);
    for (let i = this.loads.length - 1; i >= 0; i--) { const q = this.loads[i]; if ((q.t -= dt) <= 0) this.loads.splice(i, 1); else if (q.b.state === 'tipping') this._aim(q); }
    this._fires(dt); this._shells(dt);
  }
  /** Where salt, or a bucket that has been cut down, is about to land on this piece of ground: the ropeway says so itself (`lanes`), else it is worked out from bucket:release. */
  falling(P) {
    if (P.vehicle?.def.train !== 4) return NONE; let L = null; try { L = this.sys.ctx.convoyArt?.ropeway?.lanes?.(P.id); } catch { /* not there yet */ } if (!L) return this.loads; if (!L.length) return NONE; const now = this.sys.ctx.time.now;
    let z = this.zones.get(P); if (!z) this.zones.set(P, (z = { at: -1, list: [] })); if (z.at === this.sys.frame) return z.list; z.at = this.sys.frame; z.list = L.map((l) => { const p = l.pos ?? l.a; if (!this.known.has(p)) this.known.set(p, now); return { P, x: p.x, y: p.y, z: p.z, r: l.r ?? SALT, born: this.known.get(p) }; }); return z.list;
  }
  /** Where the load of a bucket that is turning over will come down: it travels on until it is upside down. */
  _aim(q) {
    const R = this.sys.ctx.convoyArt?.ropeway, left = Math.max(0, TIP - (this.sys.ctx.time.now - q.born)), v = q.b.vehicle.vehicle?.vel; let p = null; try { p = R?.below?.(q.b, _v); } catch { /* not there yet */ } if (!p) p = _v.copy(q.b.pos ?? q.b.vehicle.position); else if (p !== _v) _v.copy(p);
    if (v) { _v.x += v.x * left; _v.z += v.z * left; } q.P.toLocal(_v, _w); q.x = _w.x; q.y = _w.y; q.z = _w.z;
  }

  // ── hammers
  /** Phase of a hammer, followed from tick to tick, since only the change of phase tells how much of it is left. */
  _track(P, s) {
    let h = this.press.get(s); if (!h) this.press.set(s, (h = { phase: 'up', since: -99, y: 0, fresh: false })); if (h.fresh) return h; h.fresh = true; const now = this.sys.ctx.time.now; let st = null; try { st = this.sys.ctx.convoyArt?.presses?.state?.(P.id, s.name) ?? null; } catch { /* not there yet */ }
    let ph = st?.phase; const y = st?.y ?? Math.max(0, (s.c.def.c[1] - s.c.center.y) / (s.c.def.drop ?? 2.5)); if (!(ph in PRESS)) ph = y > 0.92 ? 'down' : y > h.y + 1e-4 ? 'drop' : y < h.y - 1e-4 ? 'rise' : y < 0.02 ? 'up' : h.phase; h.y = y; if (ph !== h.phase) { h.phase = ph; h.since = now; } return h;
  }
  /** Seconds until this hammer lands. 0 while there is no room under it, Infinity when it is switched off. */
  pressIn(P, s) {
    const h = this._track(P, s), t = this.sys.ctx.time.now - h.since; if (h.phase === 'down') return 0; if (h.phase === 'rise') return t < CLEAR ? 0 : Math.max(0, PRESS.rise - t) + PRESS.up + PRESS.warn + PRESS.drop;
    if (h.phase === 'up' && t > PRESS.up + 0.6) return Infinity; let left = -t; for (let i = ORDER.indexOf(h.phase); i < 3; i++) left += PRESS[ORDER[i]]; return Math.max(0.01, left);
  }
  /** Change the velocity a robot wants (platform space) so that it does not end up under a hammer or a pour. Sets r.held while it has to wait. */
  steer(r, w) {
    const p = r.pos; for (const s of r.nav.presses) {
      if (!s.c.enabled || p.y > s.c.def.c[1] - s.c.half.y || p.x < s.x0 - MARGIN || p.x > s.x1 + MARGIN || r.airborne) continue; const z0 = s.z0 - MARGIN, z1 = s.z1 + MARGIN, inside = p.z > z0 && p.z < z1; if (!inside && !(w.z * (s.cz - p.z) > 0 && Math.min(Math.abs(p.z - z0), Math.abs(p.z - z1)) < Math.max(0.25, Math.abs(w.z) * 0.3))) continue;
      const left = this.pressIn(r.platform, s), fast = Math.max(r.def.run, 3.4);
      if (inside) { // get out the way it was going if there is time, else by the shorter way
        const near = p.z - z0 < z1 - p.z ? -1 : 1, way = Math.abs(w.z) > 0.3 ? Math.sign(w.z) : near, far = way > 0 ? z1 - p.z : p.z - z0; if (far / fast < left - 0.1) { const v = Math.max(Math.abs(w.z), Math.min(fast, left < 9 ? far / Math.max(0.15, left - 0.3) : 0), r.def.walk); w.z = way * Math.min(v, fast); } else { w.set(0, 0, near * fast); r.eyeBoost = Math.max(r.eyeBoost, 0.3); }
      } else { const v = Math.min(fast, Math.max(Math.abs(w.z), 2.3)); if (left - 0.2 < (z1 - z0) / v) { w.set(0, 0, 0); r.held = true; } else w.z = Math.sign(w.z) * v; }
    }
    const F = this.falling(r.platform); for (const q of F.length ? [...F, ...this.pours] : this.pours) {
      if (q.P !== r.platform || Math.abs(q.y - p.y) > 1.2) continue; if (q.born !== undefined && this.sys.ctx.time.now - q.born < (r.def.reflex ?? 0.6) / Math.sqrt(this.sys.ctx.difficulty.tempo)) continue; /* has not looked up yet */ let dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < 0.1) { dx = Math.sign(-q.x || 1) * 0.1; dz = 0; d = 0.1; } const R = q.r + 0.75; if (d < R) { const v = Math.max(r.def.run, 2.6); w.set((dx / d) * v, 0, (dz / d) * v); continue; }
      if (d < R + 0.5) { const n = (w.x * dx + w.z * dz) / d; if (n < 0) { w.x -= (dx / d) * n; w.z -= (dz / d) * n; } } // slide around the edge
    }
  }

  // ── the yard: wagons and live rail
  /** Corridors that are dangerous now or within two seconds, once per tick and vehicle, with the time since each road became one. */
  lanes(P) {
    let R = this.roads.get(P); if (!R) this.roads.set(P, (R = { at: -1, segs: [], born: new Map() })); const f = this.sys.frame; if (R.at === f) return R; const now = this.sys.ctx.time.now, stale = f - R.at > 30; R.at = f; R.segs.length = 0; let L = null; try { L = this.sys.ctx.convoyArt?.wagons?.lanes?.(P.id); } catch { /* not there yet */ }
    if (stale) R.born.clear(); for (const r of R.born.values()) r.seen = false; for (const l of L ?? []) { let b = R.born.get(l.track); if (!b) R.born.set(l.track, (b = { t: now, seen: true })); b.seen = true; const p = l.a, q = l.b, x = p.x ?? p[0], z = p.z ?? p[1], X = q.x ?? q[0], Z = q.z ?? q[1], len = Math.hypot(X - x, Z - z); if (len > 0.01) R.segs.push({ x, z, dx: (X - x) / len, dz: (Z - z) / len, len, b, id: l.track }); }
    for (const [k, r] of R.born) if (!r.seen) R.born.delete(k); return R;
  }
  /** Distance from a point to the nearest dangerous road that this robot has noticed; writes the way to it to out. */
  _road(S, x, z, now, reflex, out) { let best = 99; for (const s of S) { if (now - s.b.t < reflex) continue; const k = clamp((x - s.x) * s.dx + (z - s.z) * s.dz, 0, s.len), ax = x - s.x - k * s.dx, az = z - s.z - k * s.dz, d = Math.hypot(ax, az); if (d < best) { best = d; if (out) { out.x = d > 0.02 ? ax / d : s.dz; out.z = d > 0.02 ? az / d : -s.dx; } } } return best; }
  /** For those who fly: is this place over a road that is about to be used? */
  under(r) { const S = this.lanes(r.platform).segs; return S.length > 0 && Math.min(this._road(S, r.pos.x, r.pos.z, this.sys.ctx.time.now, 0.2, null), this._road(S, r.goal.x, r.goal.z, this.sys.ctx.time.now, 0.2, null)) < TRACK_HALF + 1.2; }
  /** Seconds until a strip of live rail warns again; 0 while it warns or is on, Infinity when it is switched off. */
  liveIn(P, s) {
    let h = this.strips.get(s); const now = this.sys.ctx.time.now; if (!h) this.strips.set(s, (h = { phase: 'off', since: now - 99, at: -1 })); if (h.at !== this.sys.frame) { h.at = this.sys.frame; let q = null; try { q = this.sys.ctx.convoyArt?.live?.state?.(P.id, s.name) ?? null; } catch { /* not there yet */ } const p = q?.phase ?? 'off'; h.left = q?.t ?? 0; if (p !== h.phase) { h.phase = p; h.since = now; } }
    if (h.phase !== 'off') return 0; if (h.left > 0) return h.left; /* it says how long it will stay off */ const t = now - h.since; return t > LIVE.off + 0.4 ? Infinity : Math.max(0, LIVE.off - t);
  }
  /**
   * Like steer(), for roads and live rail. Someone who stands on a road takes a moment (types.js `reflex`) to see that a wagon is coming, so points thrown
   * late enough still catch them. Nobody walks onto a road or a strip that is, or is about to be, dangerous. A charge does not stop for anything.
   */
  yard(r, w) {
    const N = r.nav, p = r.pos; if (r.airborne || r.st === 'charge' || r.st === 'rush') return; const now = this.sys.ctx.time.now, fast = Math.max(r.def.run, 3), S = this.lanes(r.platform).segs;
    if (S.length && p.y < r.platform.size[1] + 1.9) {
      const H = TRACK_HALF + 0.3 + r.def.gap * 0.55, reflex = (r.def.reflex ?? 0.6) / Math.sqrt(this.sys.ctx.difficulty.tempo), d = this._road(S, p.x, p.z, now, reflex, _n);
      if (d < H) { if (!r.lane || now > r.lane.until || Math.hypot(r.lane.x - p.x, r.lane.z - p.z) < 0.25) { r.flushed?.(); r.lane = this._exit(r, H, (x, z) => this._road(S, x, z, now, reflex, null) >= H); r.lane.until = now + 0.3; } const ax = r.lane.x - p.x, az = r.lane.z - p.z, l = Math.hypot(ax, az) || 1; w.set((ax / l) * fast, 0, (az / l) * fast); r.eyeBoost = Math.max(r.eyeBoost, 0.4); return; }
      r.lane = null; const inn = -(w.x * _n.x + w.z * _n.z); if (inn > 0.05 && d < H + Math.max(0.2, inn * 0.22)) { w.x += _n.x * inn; w.z += _n.z * inn; if (Math.hypot(w.x, w.z) < 0.6) { w.set(0, 0, 0); r.held = true; } }
    }
    for (const s of N.rails) {
      if (!s.c.enabled || Math.abs(p.y - s.y0) > 0.45) continue; const m = 0.12 + r.def.gap * 0.5, x0 = s.x0 - m, x1 = s.x1 + m, z0 = s.z0 - m, z1 = s.z1 + m, inside = p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1; if (!inside) { const nx = p.x + w.x * 0.25, nz = p.z + w.z * 0.25; if (!(nx > x0 && nx < x1 && nz > z0 && nz < z1)) continue; } const left = this.liveIn(r.platform, s); if (left === Infinity) continue; const wide = Math.min(x1 - x0, z1 - z0), v = Math.max(Math.hypot(w.x, w.z), 1.5);
      if (inside) { if (left > EARLY + wide / v && Math.hypot(w.x, w.z) > 1) continue; if (!r.lane || now > r.lane.until) { r.flushed?.(); r.lane = this._exit(r, wide / 2 + 0.2, (x, z) => x < x0 || x > x1 || z < z0 || z > z1); r.lane.until = now + 0.3; } const ax = r.lane.x - p.x, az = r.lane.z - p.z, l = Math.hypot(ax, az) || 1; w.set((ax / l) * fast, 0, (az / l) * fast); return; }
      if (left < EARLY + (wide + 0.4) / v) { const ox = p.x < x0 ? -1 : p.x > x1 ? 1 : 0, oz = p.z < z0 ? -1 : p.z > z1 ? 1 : 0; if (w.x * ox < 0) w.x = 0; if (w.z * oz < 0) w.z = 0; if (Math.hypot(w.x, w.z) < 0.6) { w.set(0, 0, 0); r.held = true; } }
    }
  }
  /** Nearest place around a robot for which free(x, z) holds and that it can walk to in a straight line. */
  _exit(r, reach, free) {
    const N = r.nav, p = r.pos; for (let d = 0.6; d < reach * 2 + 4; d += 0.5) { let best = null, bs = 1e9; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (!free(x, z)) continue; const n = N.node(x, p.y, z); if (n < 0 || !N.pass[r.cls][n] || !N.straight(r.cls, p.x, p.y, p.z, x, p.y, z)) continue; const s = -(Math.sin(a) * r.vel.x + Math.cos(a) * r.vel.z); if (s < bs) { bs = s; best = { x, z, until: 0 }; } } if (best) return best; }
    return { x: p.x + _n.x, z: p.z + _n.z, until: 0 };
  }

  // ── burning floor
  /** Set a patch of a vehicle's floor on fire (platform-local position). */
  ignite(r, x, y, z, { radius = 1.15, life = 3.6, dps = 10 } = {}) {
    const P = r.platform; for (const f of this.fires) if (f.P === P && Math.hypot(f.x - x, f.z - z) < radius * 0.75 && Math.abs(f.y - y) < 0.6) { if (f.t < life * 0.6) { f.t = life; f.fx.stop(); f.fx = this._flames(P, f, life); } return f; } if (this.fires.length >= MAX_FIRES) this.fires.shift().fx.stop();
    const f = { P, x, y, z, r: radius, t: life, dps, by: r }; f.fx = this._flames(P, f, life); this.fires.push(f); return f;
  }
  _flames(P, f, life) { return this.sys.fx('fire_patch', { pos: P.toWorld(_v.set(f.x, f.y, f.z), new Vector3()), normal: UP.clone(), radius: f.r, life, platform: P }); }
  _fires(dt) {
    for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i]; if ((f.t -= dt) <= 0 || !f.P.enabled) { f.fx.stop(); this.fires.splice(i, 1); } } if (!this.fires.length) { this.fireT = 0.15; return; } const p = this.sys.player; if (!p.alive) return;
    let hot = null; for (const f of this.fires) { f.P.toLocal(p.pos, _w); if (Math.abs(_w.y - f.y) < 0.35 && Math.hypot(_w.x - f.x, _w.z - f.z) < f.r) { hot = f; break; } } if (!hot) { this.fireT = Math.max(this.fireT - dt, 0.08); return; } if ((this.fireT -= dt) > 0) return; this.fireT = 0.3; this.sys.hitPlayer(hot.by, hot.dps * 0.3, UP.clone(), 'flame', 'fire');
  }

  // ── shells
  /**
   * Lob a shell from a world point onto a point of a vehicle (platform-local), to land there after T seconds whatever the vehicle does meanwhile.
   * The flight is solved anew every tick; the core only sees an ordinary projectile with gravity.
   */
  lob(r, { from, P, at, T, gravity, radius, damage }) {
    const world = P.toWorld(at, new Vector3()), ring = this.sys.fx('telegraph_circle', { pos: world.clone(), normal: UP.clone(), radius, time: T, platform: P }); const s = { P, at: at.clone(), rem: T, ring, p: null };
    s.p = this.sys.ctx.combat.spawnProjectile({ kind: 'mortar', pos: from, vel: this._launch(from, world, T, gravity, new Vector3()), team: 'enemy', damage: 0, radius: 0.1, life: T + 1.5, gravity, source: r, splash: { radius, damage, kind: 'small' }, onHit: () => ring.stop(), data: { at: world, time: T, platform: P } }); this.shells.push(s); return s;
  }
  /** Launch velocity for the core's integrator (gravity first, then the step, at 60 ticks a second). */
  _launch(a, b, T, g, out, dt = 1 / 60) { return out.set((b.x - a.x) / T, (b.y - a.y) / T + (g * (T + dt)) / 2, (b.z - a.z) / T); }
  _shells(dt) { for (let i = this.shells.length - 1; i >= 0; i--) { const s = this.shells[i]; if (!s.p.alive || !s.P.enabled) { this.shells.splice(i, 1); continue; } if (s.rem > dt * 1.5) this._launch(s.p.pos, s.P.toWorld(s.at, _v), s.rem, s.p.gravity, s.p.vel, dt); s.rem -= dt; } }
}
