// Where the Paymaster can go. It never leaves the graph of pm_* markers on the square: a position is always "so many metres along this link".
// Floor and roofs are separate networks; the links between a pm_step_* and its roof node are taken only by the climb.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';
import { FLOOR } from './arena.js';

/** Roof ends right under the high part of a ropeway line, which hangs lower than the vault is tall. */ const BARRED = ['roof_l5', 'roof_r5'];
export class Walker {
  constructor(P) {
    /** name -> {name, x, y, z, tier: 'floor' | 'roof', links: [names], up: roof node of a step | null} */ this.nodes = new Map(); const short = (n) => n.replace(/^pm_/, '');
    for (const m of P.markers.values()) if (m.type === 'path' && m.name.startsWith('pm_') && !BARRED.includes(short(m.name))) this.nodes.set(short(m.name), { name: short(m.name), x: m.pos.x, y: m.pos.y, z: m.pos.z, tier: m.pos.y > FLOOR + 1 ? 'roof' : 'floor', all: m.links.map(short), links: [], up: null });
    for (const n of this.nodes.values()) for (const k of n.all) { const q = this.nodes.get(k); if (!q) continue; if (q.tier === n.tier) n.links.push(k); else { n.up = k; } }
    this.pos = new Vector3(); this.vel = new Vector3(); this.reset('e2');
  }
  get(n) { return this.nodes.get(n); }
  /** Stand at a node. keep: with the pace and the direction it has. */
  reset(name, keep = false) { this.from = this.to = this.get(name); this.d = 0; this.len = 0; this.v = 0; this.path = []; /** Metres past the end of the last link: only a ram into an arcade does this. */ this.over = 0; if (!keep) { this.max = 2.4; this.acc = 4; this.brake = 6; this.dir = { x: 0, z: -1 }; } this.vel.set(0, 0, 0); this._pos(); }
  get tier() { return this.from.tier; }
  /** The node it is at, or null on the way. */ get at() { return this.d < 0.05 ? this.from : this.len - this.d < 0.05 ? this.to : null; }
  get still() { return !this.path.length && Math.abs(this.v) < 0.05; }
  /** Metres still to go. */
  left() { if (!this.path.length) return 0; let s = this.len - this.d, p = this.to; for (const q of this.path.slice(1)) { s += Math.hypot(q.x - p.x, q.z - p.z); p = q; } return s; }
  _pos() { const { from: a, to: b } = this, k = this.len > 0 ? clamp(this.d / this.len, 0, 1) : 0; this.pos.set(a.x + (b.x - a.x) * k + this.dir.x * this.over, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k + this.dir.z * this.over); }
  _link(a, b, d = 0) { this.from = a; this.to = b; this.len = Math.hypot(b.x - a.x, b.z - a.z); this.d = d; if (this.len > 0) { this.dir.x = (b.x - a.x) / this.len; this.dir.z = (b.z - a.z) / this.len; } }
  /** Metres from every node to `goal` along the links of its tier. */
  field(goal) { const D = new Map([[goal, 0]]), open = [goal]; while (open.length) { open.sort((p, q) => D.get(q) - D.get(p)); const n = open.pop(), g = this.get(n); for (const k of g.links) { const q = this.get(k), d = D.get(n) + Math.hypot(q.x - g.x, q.z - g.z); if (d < (D.get(k) ?? Infinity)) { D.set(k, d); open.push(k); } } } return D; }
  /** Set off for a node. False if there is no way there (another tier). */
  go(goal) {
    const D = this.field(goal), fwd = this.len - this.d + (D.get(this.to.name) ?? Infinity), back = this.d + (D.get(this.from.name) ?? Infinity); if (!Number.isFinite(Math.min(fwd, back))) return false;
    if (back < fwd - 1e-6 || this.len === 0) { if (this.len > 0) { this._link(this.to, this.from, this.len - this.d); this.v = 0; } } const path = [this.to]; while (path.at(-1).name !== goal) { const n = path.at(-1); path.push(this.get(n.links.reduce((a, k) => (D.get(k) + Math.hypot(this.get(k).x - n.x, this.get(k).z - n.z) < D.get(a) + Math.hypot(this.get(a).x - n.x, this.get(a).z - n.z) ? k : a)))); }
    this.path = path; if (this.len - this.d < 1e-3) this._next(); return true;
  }
  _next() { const at = this.path.shift(); if (!this.path.length) { this._link(at, at, 0); return false; } this._link(at, this.path[0], 0); return true; }
  /** Come to a stand where it is. */ stop() { this.path = []; }
  /** Does the way turn a corner at the next node? */ _corner() { const [n, q] = this.path; if (!q) return 0; const L = Math.hypot(q.x - n.x, q.z - n.z) || 1; return 1 - (this.dir.x * (q.x - n.x) + this.dir.z * (q.z - n.z)) / L; }
  update(dt) {
    const { pos } = this, x = pos.x, z = pos.z; let want = 0;
    if (this.path.length) { want = Math.min(this.max, Math.sqrt(2 * this.brake * Math.max(0, this.left() - 0.02)) + 0.15); if (this._corner() > 0.3) want = Math.min(want, Math.max(1.3, Math.sqrt(2 * this.brake * (this.len - this.d)))); }
    this.v = this.v < want ? Math.min(want, this.v + this.acc * dt) : Math.max(want, this.v - this.brake * 1.6 * dt);
    let step = this.v * dt; while (step > 0 && this.len > 0) { const rest = this.len - this.d; if (step < rest) { this.d += step; break; } this.d = this.len; if (!this.path.length) { this.v = 0; break; } step -= rest; if (!this._next()) { this.v = 0; break; } }
    this._pos(); this.vel.set((pos.x - x) / dt, 0, (pos.z - z) / dt);
  }
  /** Straight runs from where it stands: [{x, z (unit direction), len, end (node), ram}]. ram: the run ends at a step node, against the arcade. */
  runs() {
    const here = this.at, out = [], starts = here ? here.links.map((k) => [here, this.get(k), 0]) : [[this.from, this.to, this.d], [this.to, this.from, this.len - this.d]];
    for (const [a, b, d] of starts) { const L = Math.hypot(b.x - a.x, b.z - a.z), x = (b.x - a.x) / L, z = (b.z - a.z) / L; let len = L - d, n = b; for (;;) { const k = n.links.map((q) => this.get(q)).find((q) => { const l = Math.hypot(q.x - n.x, q.z - n.z); return ((q.x - n.x) * x + (q.z - n.z) * z) / l > 0.999; }); if (!k) break; len += Math.hypot(k.x - n.x, k.z - n.z); n = k; } out.push({ x, z, len, end: n, ram: n.name.startsWith('step_') && Math.abs(x) > 0.9 }); }
    return out;
  }
  /** Distance of a point (x, z) from the nearest link of a tier: for the tests. */
  off(x, z, tier) { let best = Infinity; for (const a of this.nodes.values()) if (a.tier === tier) for (const k of a.links) { const b = this.get(k), dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); best = Math.min(best, Math.hypot(a.x + dx * t - x, a.z + dz * t - z)); } return best; }
}
