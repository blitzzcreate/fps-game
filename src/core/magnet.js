// Magnets (part twelve, section 24 of docs/ARCHITECTURE.md): which coils are on, what a shot does on its way past them, what they pull, and which steel is a floor just now. ctx.physics.magnet.
//   - `Magnet` holds every coil and plate of plating of the sections on stage (from `coils`, `plating`, `scrap` in layout.js) and what state they are in. It works nothing: whoever runs the coils (src/convoy/magnet/, src/stubs/magnet.js) writes with set() from convoy.onTick(), before the player moves; everybody else reads.
//   - bend() is the one answer to where a shot goes: the hitscan and its trace (core/combat.js), the reticle, the robots. While no coil is on that could reach the line it is that line, two points, and costs nothing to speak of.
//   - What a coil holds, how steel flies to it and what it does to somebody in the way are its owner's business; the player who walks on plating is core/plating.js.
import { Vector3 } from 'three'; import { MAGNET } from '../world/layout.js';
const _l = new Vector3(), _c = new Vector3(), _ax = new Vector3(), _d = new Vector3(), _t = new Vector3(), _near = [];
/** What a coil can be. Only 'on' does anything. */ export const COIL = ['off', 'warn', 'on', 'spent'];
/** A piece of a bent path is so much of the way to the nearest coil long, but no shorter and no longer than this, metres. */ const PIECE = 0.42, SHORT = 1, LONG = 5;
/** Somebody is on a plate, or in front of one, when their feet are no further from its face than this, and no further over its edge than that, metres. */ const TOUCH = 0.6, EDGE = 0.05;
/** How strong a coil is at so many metres: 1 at its face, 0 where its reach ends. */ const strength = (rec, r) => (r >= rec.reach ? 0 : 1 - (r / rec.reach) ** 2);

export class Magnet {
  constructor(physics) { this.physics = physics; /** [{P, coils, plating}]. */ this.sections = []; /** The coils that are on, on any platform. */ this.lit = []; this._on = new Set(); }
  /**
   * Called by addPlatform for every platform whose def has `coils`. Its records: coil {coil (id), platform, def, state, by, pos, face (world), reach, plating: [records], scrap: [their data]}, plating {plating (id), platform, coil (record), def, normal (world), on}.
   * A ship lies still, so world places are worked out once, and again when she comes on stage.
   */
  section(P) {
    const coils = P.def.coils.map((d) => ({ coil: d.id, platform: P, def: d, state: 'off', by: null, pos: new Vector3(), face: new Vector3(), reach: d.reach, plating: [], scrap: (P.def.scrap ?? []).filter((s) => s.coil === d.id) }));
    const plating = (P.def.plating ?? []).map((d) => { const coil = coils.find((c) => c.coil === d.coil), r = { plating: d.id, platform: P, coil, def: d, normal: new Vector3(), collider: P.collider(`plating_${d.id}`) ?? null, get on() { return coil.state === 'on'; } }; coil.plating.push(r); return r; }), S = { P, coils, plating }; this.sections.push(S); this._place(S); return S;
  }
  _place(S) { for (const c of S.coils) { S.P.toWorld(c.pos.fromArray(c.def.at), c.pos); S.P.dirToWorld(c.face.fromArray(c.def.face), c.face); } for (const q of S.plating) S.P.dirToWorld(q.normal.fromArray(q.def.normal), q.normal); }
  _sec(id) { for (const S of this.sections) if (S.P.id === id) return S; return null; }
  /** Is any coil on? On trains 1 to 11 nothing below this line ever runs. */
  get any() { return this.lit.length > 0; }
  coil(platformId, id) { return this._sec(platformId)?.coils.find((c) => c.coil === id) ?? null; }
  plate(platformId, id) { return this._sec(platformId)?.plating.find((q) => q.plating === id) ?? null; }

  // ── the owner's
  /** What a coil is from now on: 'off' | 'warn' | 'on' | 'spent'. */
  set(rec, state, by = null) { const from = rec.state; rec.by = by; if (state === from) return; rec.state = state; const i = this.lit.indexOf(rec); if (state === 'on') { if (i < 0) this.lit.push(rec); } else if (i >= 0) this.lit.splice(i, 1); for (const fn of this._on) fn(rec, from); }
  /** Every coil off, at once (a reset, a change of train). onChange() hears of every one that was not. */
  still() { for (const S of this.sections) { this._place(S); for (const c of S.coils) this.set(c, 'off'); } }
  /** fn(record, state before) after every change. Returns a function that ends it. */
  onChange(fn) { this._on.add(fn); return () => this._on.delete(fn); }

  // ── everybody's
  /** The coils that are on and within whose reach a point (world) lies, nearest first. Fills and returns `out`. */
  live(p, out = []) { out.length = 0; for (let i = 0; i < this.lit.length; i++) { const c = this.lit[i]; if (c.pos.distanceToSquared(p) < c.reach * c.reach) out.push(c); } if (out.length > 1) out.sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p)); return out; }
  /** Metres along a line at which it first comes within reach of a coil that is on, or -1. */
  _enter(o, d, range) { let best = -1; for (let i = 0; i < this.lit.length; i++) { const c = this.lit[i]; _c.subVectors(c.pos, o); const b = _c.dot(d), q = _c.lengthSq() - c.reach * c.reach; if (q <= 0) return 0; const D = b * b - q; if (b <= 0 || D <= 0) continue; const t = b - Math.sqrt(D); if (t < range && (best < 0 || t < best)) best = t; } return best; }
  /**
   * The way of a shot from `origin` along `dir` (unit) for `range` metres past everything that is on: {points: [Vector3, ...], n: how many of them count, eaten: the coil (record) whose face it ends at, or null, bent, turn: radians in all, straight: metres until it leaves the line it was fired on}.
   * Walls are not asked: whoever follows it casts along the pieces. Keep `out` and pass it again: then nothing is allocated. Without it the answer is overwritten by the next one.
   */
  bend(origin, dir, range = 300, out = _path) {
    const pts = out.points, put = (p) => { (pts[out.n] ??= new Vector3()).copy(p); out.n++; }; out.n = 0; out.eaten = null; out.bent = false; out.turn = 0; out.straight = range; put(origin); const at = this.lit.length ? this._enter(origin, dir, range) : -1; if (at < 0) { put(_t.copy(dir).multiplyScalar(range).add(origin)); pts.length = out.n; return out; }
    const p = _p.copy(origin), d = _d.copy(dir); let left = range; if (at > 0) { p.addScaledVector(d, at); left -= at; put(p); }
    while (left > 1e-4) {
      const near = this.live(p, _near), last = out.n >= MAGNET.segments; if (!near.length || last) { let t = near.length || !this.lit.length ? -1 : this._enter(p, d, left); if (t >= 0 && !last) { t = Math.max(t, 0) + 0.01; p.addScaledVector(d, t); left -= t; put(p); continue; } /* the rest of it is straight again */ const e = near.length ? this._eats(near, p, d, left) : null; if (e) { left = e.t; out.eaten = e.rec; } p.addScaledVector(d, left); put(p); break; }
      const step = Math.min(left, Math.max(SHORT, Math.min(LONG, near[0].pos.distanceTo(p) * PIECE))); this._turn(near, p, d, step, out); if (out.turn > 1e-3 && !out.bent) { out.bent = true; out.straight = range - left; }
      const e = this._eats(near, p, d, step); if (e) { p.addScaledVector(d, e.t); put(p); out.eaten = e.rec; break; } p.addScaledVector(d, step); left -= step; put(p);
    }
    pts.length = out.n; return out;
  }
  /** Turn a direction towards the coils round about, for a piece of `step` metres: never past them, and never more than MAGNET.most in all. */
  _turn(near, p, d, step, out) { for (let i = 0; i < near.length; i++) { const c = near[i]; _c.subVectors(c.pos, p); const r = _c.length(); if (r < 1e-3) continue; _c.multiplyScalar(1 / r); const a = Math.acos(Math.max(-1, Math.min(1, _c.dot(d)))); if (a < 1e-4 || a > Math.PI - 1e-3) continue; const k = Math.min(a, MAGNET.bend * strength(c, r) * step, MAGNET.most - out.turn); if (k <= 0) continue; _ax.crossVectors(d, _c).normalize(); d.applyAxisAngle(_ax, k).normalize(); out.turn += k; } }
  /** Does a piece of a path come so near to a face that it stays there? The nearest one, and how far along. */
  _eats(near, p, d, step) { let best = null; for (let i = 0; i < near.length; i++) { const c = near[i]; _c.subVectors(c.pos, p); const b = _c.dot(d), q = _c.lengthSq() - MAGNET.eat ** 2; let t = 0; if (q > 0) { const D = b * b - q; if (b <= 0 || D <= 0) continue; t = b - Math.sqrt(D); } if (t <= step && (!best || t < best.t)) { _eat.t = t; _eat.rec = c; best = _eat; } } return best; }
  /** What the coils round about do to loose steel at a point, m/s²: towards the front of the face, also from behind it. */
  pull(p, out = new Vector3()) { out.set(0, 0, 0); for (let i = 0; i < this.lit.length; i++) { const c = this.lit[i]; _c.copy(c.pos).addScaledVector(c.face, 0.5).sub(p); const r = _c.length(); if (r < 1e-3 || r >= c.reach) continue; out.addScaledVector(_c, (MAGNET.pull * strength(c, r)) / r); } return out; }
  /** The coil whose face something at a point sticks to, or null. */
  holds(p) { for (let i = 0; i < this.lit.length; i++) if (this.lit[i].pos.distanceToSquared(p) < MAGNET.eat ** 2) return this.lit[i]; return null; }
  /** Metres from a point (world) to the face of a plate, and whether it is over it (`pad` metres more all round). */
  _off(q, p) { q.platform.toLocal(p, _l); const b = q.def.box, n = q.def.normal, i = n[0] ? 0 : n[1] ? 1 : 2; return (_l.getComponent(i) - (n[i] > 0 ? b[i + 3] : b[i])) * n[i]; }
  over(q, p, pad = EDGE) { q.platform.toLocal(p, _l); const b = q.def.box, n = q.def.normal; for (let i = 0; i < 3; i++) if (!n[i] && (_l.getComponent(i) < b[i] - pad || _l.getComponent(i) > b[i + 3] + pad)) return false; return true; }
  /** The live plate that somebody with their feet at p (world) stands on or has in front of them: {plate (record), normal (world), off: metres to its face}, or null. Without `out` the answer is overwritten by the next one. */
  plating(p, out = _plate, touch = TOUCH) { let best = touch, hit = null; for (let i = 0; i < this.lit.length; i++) { const L = this.lit[i].plating; for (let k = 0; k < L.length; k++) { const q = L[k]; if (!q.platform.enabled || !this.over(q, p)) continue; const d = this._off(q, p); if (d > -0.3 && Math.abs(d) < best) { best = Math.abs(d); hit = q; out.off = d; } } } if (!hit) return null; out.plate = hit; out.normal = hit.normal; return out; }
  /** What this coil would take if it were on: {scrap: [ids], lane: [[x0, y0, z0, x1, y1, z1], ...] from where a piece lies to the face, on the platform, plating: [ids]}. Fills and returns `out`. Where a piece is just now its owner knows better; robots in reach are for whoever knows robots. */
  reachOf(platformId, coilId, out = { scrap: [], lane: [], plating: [] }) { out.scrap.length = out.lane.length = out.plating.length = 0; const c = this.coil(platformId, coilId); if (!c) return out; for (const s of c.scrap) { out.scrap.push(s.id); out.lane.push([...s.at, ...c.def.at]); } for (const q of c.plating) out.plating.push(q.plating); return out; }
}
/** A path to be kept by somebody who asks every tick. */ export const makePath = () => ({ points: [], n: 0, eaten: null, bent: false, turn: 0, straight: 0 });
const _p = new Vector3(), _path = makePath(), _eat = { t: 0, rec: null }, _plate = { plate: null, normal: null, off: 0 };
