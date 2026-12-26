// Things that hurt whoever stands in the wrong place: the Vesper's drop hammers and ladles (owned by the convoy art, robots only keep out
// of their way), burning patches of floor left by stokers, and the thumpers' shells on their way down.
import { Vector3 } from 'three';

/** Length of each phase of a hammer's cycle, seconds. Blow at the end of 'drop'. */
export const PRESS = { up: 1.5, warn: 0.45, drop: 0.12, down: 0.5, rise: 0.85 };
const ORDER = ['up', 'warn', 'drop'], MARGIN = 0.55, CLEAR = 0.62; // CLEAR: seconds into the rise until a robot fits underneath
const MAX_FIRES = 14, _v = new Vector3(), _w = new Vector3(), UP = new Vector3(0, 1, 0);

export class Hazards {
  constructor(sys) { this.sys = sys; this.pours = []; this.fires = []; this.shells = []; this.press = new Map(); this.fireT = 0; }
  init() {
    const e = this.sys.ctx.events; e.on('convoy:train', () => this.press.clear());
    e.on('ladle:pour', ({ platform, marker, pos, stage, time = 1.4 }) => { if (stage !== 'telegraph') return; const P = typeof platform === 'string' ? this.sys.ctx.convoy.get(platform) : platform, m = P?.markers.get(marker); if (!P || !(m || pos)) return; if (m) _v.copy(m.pos); else P.toLocal(pos, _v); this.pours.push({ P, x: _v.x, y: _v.y, z: _v.z, r: m?.def?.r ?? m?.r ?? 1.5, t: time + 1.2 + 4 }); });
  }
  clear() { for (const f of this.fires) f.fx.stop(); for (const s of this.shells) s.ring?.stop?.(); this.pours.length = this.fires.length = this.shells.length = 0; this.press.clear(); }

  update(dt) {
    for (const h of this.press.values()) h.fresh = false;
    for (let i = this.pours.length - 1; i >= 0; i--) if ((this.pours[i].t -= dt) <= 0) this.pours.splice(i, 1);
    this._fires(dt); this._shells(dt);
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
    for (const q of this.pours) {
      if (q.P !== r.platform || Math.abs(q.y - p.y) > 1.2) continue; let dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < 0.1) { dx = Math.sign(-q.x || 1) * 0.1; dz = 0; d = 0.1; } const R = q.r + 0.75; if (d < R) { const v = Math.max(r.def.run, 2.6); w.set((dx / d) * v, 0, (dz / d) * v); continue; }
      if (d < R + 0.5) { const n = (w.x * dx + w.z * dz) / d; if (n < 0) { w.x -= (dx / d) * n; w.z -= (dz / d) * n; } } // slide around the edge
    }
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
