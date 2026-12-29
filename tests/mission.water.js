// The Cut as the test pilot sees it: where one can stand, swim, drop, climb and step onto a barge, on a grid over a section, and the shortest way through it with the water as it is now.
import { Vector3 } from 'three'; import { WASH } from '../src/world/layout.js'; import { DRAFT } from '../src/core/water.js';
const G = 0.5, _v = new Vector3(), _w = new Vector3(), DOWN = new Vector3(0, -1, 0), FLOORS = new Map(), DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
/** Every place to stand on a platform, on the grid of the platform itself: [{i, k, x, y, z}]. Whatever moves (leaves, doors) is left out and looked at when a way is asked for. */
function floors(ctx, P) {
  const key = P.def.barge ? `kind_${P.def.barge}` : P.id; if (FLOORS.has(key)) return FLOORS.get(key); const ph = ctx.physics, out = [], [w, , l] = P.size, nx = Math.floor(w / G) - 1, nz = Math.floor(l / G) - 1, dyn = P.colliders.filter((c) => c.enabled && c.tags.includes('dynamic')); for (const c of dyn) c.enabled = false;
  const fits = (x, y, z) => { P.toWorld(_v.set(x, y + 0.5, z), _v); for (const c of P.colliders) if (c.enabled && c.solid) { P.toLocal(_v, _w); for (const h of [0, 0.5, 1]) { _w.y = y + 0.42 + h; if (c.distance(_w, _n) < 0.33) return false; } } return true; };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = -w / 2 + G * (i + 1), z = -l / 2 + G * (k + 1); let y = P.def.barge ? 3 : 15; for (let n = 0; n < 6; n++) { const h = ph.raycast(P.toWorld(_v.set(x, y, z), new Vector3()), DOWN, 30, { platforms: [P], solidOnly: true, salt: false }); if (!h) break; const top = P.toLocal(h.point, _w).y, r = h.collider.rotated; if (h.normal.y > 0.65 && fits(x, top + (r ? 0.2 : 0.03), z)) out.push({ i, k, x, y: top, z, kind: h.collider.kind }); y = top - 0.05; } }
  for (const c of dyn) c.enabled = true; FLOORS.set(key, out); return out;
}
const _n = new Vector3();
export class WaterWays {
  constructor(ctx, P) { this.ctx = ctx; this.P = P; this.base = floors(ctx, P); this.at = new Map(); for (const f of this.base) { const k = f.i * 1000 + f.k; if (!this.at.has(k)) this.at.set(k, []); this.at.get(k).push(f); } this.rungs = P.markersOf('rung').map((m) => { const ix = -Math.sin(m.ry), iz = -Math.cos(m.ry); return { m, ix, iz, top: this.base.filter((b) => Math.abs(b.y - m.top) < 0.1 && Math.hypot(b.x - m.pos.x - ix * 1.1, b.z - m.pos.z - iz * 1.1) < 0.6), feet: this.base.filter((a) => Math.hypot(a.x - m.pos.x, a.z - m.pos.z) < 0.8 && a.y > m.pos.y - 1 && a.y < m.top - 0.4) }; }); }
  cell(x, z) { return [Math.round((x + this.P.size[0] / 2) / G) - 1, Math.round((z + this.P.size[2] / 2) / G) - 1]; }
  /** The section as it is now: which water is deep, which barge lies where, what is shut. */
  _now() {
    const { ctx, P } = this, C = ctx.convoy; this.extra = new Map(); this.shut = P.colliders.filter((c) => c.enabled && c.solid && c.tags.includes('dynamic')).map((c) => c.aabb); this.deep = ctx.physics.waters.list.filter((w) => w.platform === P && w.level - w.bed > 1.35);
    this.lanes = (ctx.convoyArt.gates?.danger?.(P.id) ?? []).filter((d) => d.kind === 'race' || d.kind === 'pound').map((d) => d);
    for (const v of C.barges) { const B = v.platform; if (!B.enabled || B.def.home.platform !== P.id) continue; const y = B.position.y - P.position.y; for (const f of floors(ctx, B)) { P.toLocal(B.toWorld(_v.set(f.x, f.y, f.z), _v), _v); const [i, k] = this.cell(_v.x, _v.z), key = i * 1000 + k; if (!this.extra.has(key)) this.extra.set(key, []); const list = this.extra.get(key); if (list.length) continue; list.push({ i, k, x: _v.x, y: y + f.y, z: _v.z, kind: 'barge', on: B.id }); } }
  }
  _wet(f) { for (const w of this.deep) if (f.y < w.level - 1.35) for (const [x0, z0, x1, z1] of w.rects) if (f.x > x0 && f.x < x1 && f.z > z0 && f.z < z1) return w; return null; }
  /** Nodes of a column with what they are now: y is where the feet are, for a swimmer DRAFT under the surface. */
  _col(i, k) { const key = i * 1000 + k, c = this.cache.get(key); if (c) return c; const out = []; for (const f of this.at.get(key) ?? []) { const w = this._wet(f); out.push(w ? { f, x: f.x, z: f.z, y: w.level - DRAFT, swim: true } : { f, x: f.x, z: f.z, y: f.y, swim: false }); } for (const f of this.extra.get(key) ?? []) { for (let n = out.length - 1; n >= 0; n--) if (out[n].y < f.y + 0.2 && out[n].y > f.y - 5) out.splice(n, 1); out.push({ f, x: f.x, z: f.z, y: f.y, swim: false, barge: true }); } const no = out.filter((n) => !this.shut.some((b) => n.x > b.min.x - 0.36 && n.x < b.max.x + 0.36 && n.z > b.min.z - 0.36 && n.z < b.max.z + 0.36 && n.y < b.max.y - 0.1 && n.y + 1.7 > b.min.y)); this.cache.set(key, no); return no; }
  near(p, r = 3) { let best = null, bs = 1e9; const [ci, ck] = this.cell(p.x, p.z), R = Math.ceil(r / G); for (let i = ci - R; i <= ci + R; i++) for (let k = ck - R; k <= ck + R; k++) for (const n of this._col(i, k)) { const s = Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - p.y) * 1.5; if (s < bs) { bs = s; best = n; } } return best; }
  /** Way from a to b (both on the section), or null: [{x, y, z, how: 'walk' | 'hop' | 'drop' | 'swim' | 'out' | 'rung', rung}]. If b can not be reached, as near to it as one gets. */
  path(a, b, { max = 14000 } = {}) {
    this._now(); this.cache = new Map(); const s = this.near(a), t = this.near(b); if (!s || !t) return null; const open = [], push = (n) => { open.push(n); let i = open.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (open[q].e <= open[i].e) break; [open[q], open[i]] = [open[i], open[q]]; i = q; } }, pop = () => { const r = open[0], x = open.pop(); if (open.length) { open[0] = x; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].e < open[c].e) c++; if (open[i].e <= open[c].e) break; [open[c], open[i]] = [open[i], open[c]]; i = c; } } return r; };
    const H = (n) => Math.hypot(n.x - t.x, n.z - t.z) + Math.abs(n.y - t.y) * 0.4, id = (n) => n.f; const g = new Map([[id(s), { c: 0, from: null, how: 'walk', n: s }]]); push({ n: s, c: 0, e: H(s) }); let end = null, best = s, bh = H(s), count = 0;
    while (open.length && count++ < max) {
      const { n, c } = pop(); if (c > g.get(id(n)).c + 1e-6) continue; if (id(n) === id(t)) { end = n; break; } const h = H(n); if (h < bh) { bh = h; best = n; }
      const [i, k] = this.cell(n.x, n.z), add = (m, how, cost, rung = null) => { const nc = c + cost, o = g.get(id(m)); if (o && o.c <= nc) return; g.set(id(m), { c: nc, from: n, how, rung, n: m }); push({ n: m, c: nc, e: nc + H(m) }); };
      for (const [di, dk] of DIRS) for (const m of this._col(i + di, k + dk)) {
        const up = m.y - n.y, far = Math.hypot(m.x - n.x, m.z - n.z); if (far > 2) continue; let how = n.swim && m.swim ? 'swim' : 'walk', cost = far * (n.swim || m.swim ? 2.6 : 1); if (Math.abs(di) + Math.abs(dk) > 1 && how === 'walk' && Math.abs(up) < 0.5 && !this._through(n, m)) continue;
        if (n.swim && !m.swim) { if (up > DRAFT + WASH.out - 0.1 || up < -0.3) continue; how = 'out'; cost += 1.5; } else if (up > 0.5) { if (up > (this.lift ?? 1.35) || n.swim) continue; how = 'hop'; cost += 1.6; if (!this._over(n, m)) continue; } else if (up < -0.5) { how = 'drop'; cost += 1 + Math.min(4, -up) * 0.4; if (!this._over(m, n)) continue; }
        for (const d of this.lanes) if (m.x > d.rect[0] - 0.4 && m.x < d.rect[2] + 0.4 && m.z > d.rect[1] - 0.4 && m.z < d.rect[3] + 0.4 && m.y > d.y0 - 0.3 && m.y < d.y1) { cost += 12; break; } add(m, how, cost);
      }
      for (const r of this.rungs) if (r.feet.includes(n.f) || (n.swim && Math.hypot(n.x - r.m.pos.x, n.z - r.m.pos.z) < 0.8 && n.y < r.m.top - 0.4)) for (const f of r.top) for (const m of this._col(f.i, f.k)) if (m.f === f) add(m, 'rung', 2.5 + (r.m.top - n.y) * 1.2, r);
    }
    const out = []; for (let q = g.get(id(end ?? best)); q; q = q.from ? g.get(id(q.from)) : null) out.unshift({ x: q.n.x, y: q.n.y, z: q.n.z, how: q.how, rung: q.rung, swim: q.n.swim }); out.whole = !!end; return out;
  }
  /** Is there room at the height of the upper place for the way between the two? */
  _over(low, high) { return this._line(low.x, low.z, high.x, high.z, high.y + 0.5); }
  _through(a, b) { return this._line(a.x, a.z, b.x, b.z, Math.max(a.y, b.y) + 0.6); }
  /** Room for a body, not only for a line. */
  _broad(a, b) { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, ox = (-dz / l) * 0.36, oz = (dx / l) * 0.36, y = Math.max(a.y, b.y) + 0.55; for (const s of [-1, 0, 1]) if (!this._line(a.x + ox * s, a.z + oz * s, b.x + ox * s, b.z + oz * s, y)) return false; const n = Math.ceil(l / 0.45); /* and floor (or water) all the way */ for (let i = 1; i < n; i++) { const k = i / n, x = a.x + dx * k, z = a.z + dz * k, h = a.y + (b.y - a.y) * k; for (const s of [-0.8, 0.8]) if (!this._col(...this.cell(x + ox * s, z + oz * s)).some((q) => Math.abs(q.y - h) < 0.5)) return false; } return true; }
  _line(x0, z0, x1, z1, y) { const a = this.P.toWorld(new Vector3(x0, y, z0), new Vector3()), b = this.P.toWorld(new Vector3(x1, y, z1), new Vector3()), d = b.clone().sub(a), l = d.length(); return l < 1e-3 || !this.ctx.physics.raycast(a, d.divideScalar(l), l, { solidOnly: true, salt: false }); }
  /** Somewhere dry to stand from where a point (platform space, just off what it is on) can be seen, near `me`. ok(node): further conditions. */
  vantage(me, q, { min = 2.5, max = 26, ok = () => true } = {}) {
    this._now(); this.cache = new Map(); const w = this.P.toWorld(q.clone(), new Vector3()); let best = null, bs = 1e9; const seen = new Set(); for (const f of this.base) { if ((f.i + f.k) % 2) continue; const d = Math.hypot(f.x - q.x, f.z - q.z); if (d < min || d > max) continue; const s = Math.hypot(f.x - me.x, f.z - me.z) + Math.abs(f.y - me.y) * 4 + d * 0.15; if (s >= bs || (/bed|gatewalk|ladder/.test(f.kind) && !this._ice?.(f.x, f.z)) || this._wet(f) || seen.has(f)) continue; if (!ok(f)) continue; const e = this.P.toWorld(new Vector3(f.x, f.y + 1.62, f.z), new Vector3()); if (!this.ctx.physics.clearLine(e, w)) continue; bs = s; best = f; } return best && new Vector3(best.x, best.y, best.z);
  }
}
