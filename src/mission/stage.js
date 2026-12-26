// Moves the vehicles for the mission: trucks keep station beside something, pull away, get wrecked, and cars are cut loose.
import { Vector3 } from 'three';
import { clamp, damp, noise1 } from '../core/math.js';

const _v = new Vector3();
export class Stage {
  constructor(m) { this.m = m; this.ctx = m.ctx; this.convoy = m.ctx.convoy; this.stations = new Map(); this.smoking = []; /** The train that is not on stage, shown as scenery: {cars, x, z, vx, vz, ax, az} or null. */ this.ghost = null; }
  vehicle(id) { return this.convoy.vehicle(id); }
  /** Edge-to-edge distance in metres between two platforms sideways, for example how far a leap is. */
  gap(a, b) { const A = this.vehicle(a), B = this.vehicle(b); return Math.max(0, Math.abs(A.base.x - B.base.x) - (A.platform.size[0] + B.platform.size[0]) / 2); }

  place(id, x, z) { this.stations.delete(id); const v = this.convoy.place(id, x, z); v.yaw = 0; /* place() straightens the truck but remembers its old heading: without this it snaps back to it next tick and throws off whoever stands on it */ return v; }
  hide(...ids) { for (const id of ids) { this.stations.delete(id); this.convoy.hide(id); } }
  /**
   * Keep a truck at a moving spot: at() returns {x, z} in the convoy frame. It is steered with drive(), corrected for the lag of a moving target.
   * opts: {maxSpeed, smooth, weave}
   */
  station(id, at, { maxSpeed = 12, smooth = 1.4, weave = 0.6 } = {}) { const p = at(), s = { at, maxSpeed, smooth, weave, x: p.x, z: p.z, vx: 0, vz: 0 }; this.stations.set(id, s); this.convoy.drive(id, { x: p.x, z: p.z, maxSpeed, smooth, weave }); return this.vehicle(id); }
  /** Drive to a fixed spot. */
  drive(id, x, z, o = {}) { return this.station(id, () => ({ x, z }), o); }
  /** True once a truck is within `tol` metres of its station. */
  settled(id, tol = 1) { return () => { const s = this.stations.get(id), v = this.vehicle(id); return !s || Math.hypot(v.base.x - s.x, v.base.z - s.z) < tol; }; }
  /** Cut vehicles loose. brake is how hard they slow down (m/s2); change it later with brake(). */
  sever(ids, { brake = 2.6, delay = 0 } = {}) { for (const id of ids) this.stations.delete(id); this.convoy.sever(ids, { brake, delay }); }
  brake(ids, b) { for (const id of ids) { const v = this.vehicle(id); if (v) v.brake = b; } }

  // ── the other train ──
  /**
   * Both trains use the same stretch of the world, so only one can be on stage. The other can still be seen: this shows its cars at an offset
   * (x sideways, z along the line) without any collision. except: ids to leave out. moveGhost() steers it, dropGhost() takes it away.
   */
  showGhost(train, x, z = 0, { except = [] } = {}) { this.dropGhost(); const cars = [...this.convoy.vehicles.values()].filter((v) => v.isCar && v.def.train === train && v.hidden && !except.includes(v.id)); this.ghost = { train, cars, x, z, tx: x, tz: z, vx: 0, vz: 0, smooth: 4, max: 12 }; this._ghost(0); return this.ghost; }
  moveGhost(x, z, { smooth = 4, maxSpeed = 12 } = {}) { if (this.ghost) Object.assign(this.ghost, { tx: x, tz: z, smooth, max: maxSpeed }); }
  dropGhost() { const g = this.ghost; this.ghost = null; if (g) for (const v of g.cars) if (v.hidden) { v.platform.teleport(v.home.x, 0, v.home.z); v.platform.object3D.visible = false; } }
  _ghost(dt) {
    const g = this.ghost; if (dt > 0) for (const [p, t, v] of [['x', 'tx', 'vx'], ['z', 'tz', 'vz']]) { const want = clamp((g[t] - g[p]) / g.smooth, -g.max, g.max); g[v] = damp(g[v], want, 1.2, dt); g[p] += g[v] * dt; }
    g.cars = g.cars.filter((v) => v.hidden); /* one that came on stage is not ours any more */ for (const v of g.cars) { v.platform.teleport(v.home.x + g.x, noise1(this.convoy.t * 0.6, v.idx * 7 + 3) * 0.03, v.home.z + g.z); v.platform.object3D.visible = true; }
  }

  update(dt) {
    if (dt <= 0) return; if (this.ghost) this._ghost(dt);
    for (const [id, s] of this.stations) {
      const v = this.vehicle(id); if (!v || v.severed || v.hidden) { this.stations.delete(id); continue; } const p = s.at();
      s.vx = (p.x - s.x) / dt; s.vz = (p.z - s.z) / dt; s.x = p.x; s.z = p.z; if (!v.target) continue;
      // drive() trails a moving target by speed * smooth, so aim that far ahead of it.
      if (Math.abs(s.vx) + Math.abs(s.vz) > 0.02 && Math.abs(s.vz) < 40) { v.target.x = p.x + s.vx * v.smooth; v.target.z = p.z + s.vz * v.smooth; } else { v.target.x = p.x; v.target.z = p.z; }
    }
  }
  /** Truck engine dies: explosions along its side, smoke, then it drops back. */
  *wreck(id, { bangs = 3, brake = 3.2 } = {}) {
    const P = this.convoy.get(id); if (!P?.enabled) return;
    for (let i = 0; i < bangs; i++) { _v.set((i % 2 ? 1 : -1) * 1.8, 5.2, 5 - i * 4); this.boom(P.toWorld(_v, new Vector3()), i === bangs - 1 ? 'large' : 'medium', P); this.convoy.jolt(id, { roll: (i % 2 ? -1 : 1) * 0.35, pitch: 0.12, heave: 0.8 }); if (i === 0) this.sever([id], { brake, delay: 0.5 }); yield 0.45; }
  }
  /** Explosion for show: it hurts nobody. */
  boom(pos, kind = 'medium', platform = null) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius: { small: 2, medium: 4, large: 8, boss: 16 }[kind] ?? 4, kind, team: 'neutral', platform, source: 'mission', normal: new Vector3(0, 1, 0) }); }
  /** ghosts: false keeps the other train in the picture (the moment after a death). */
  reset({ ghosts = true } = {}) { this.stations.clear(); if (ghosts) this.dropGhost(); }
}
