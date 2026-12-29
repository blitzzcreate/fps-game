// The ice as one sees it: one mesh a section with every sheet of it in the shared material of ctx.render.ice, and one with the broken edges of the holes and what floats in them. It reads the sheets and touches nothing.
// A sheet is a grid of half-metre cells. Attribute `ice` (see src/render/ice.js): x 1 ice .. 0 open water, y dark and wet, z grit, w metres to the nearest bank / 4. x is a ramp a metre wide with 0.5 on the edge itself (of a hole, of a front of ice), so a threshold at 0.5 with a little noise gives a clean line. uv: metres on the platform.
// Water lies SINK lower than ice, so that a hole has an edge. Written only while something changes.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Sphere, Vector3 } from 'three';
import { clamp01 } from '../../core/math.js'; import { inHole } from '../../core/ice.js'; import { ICE } from '../../world/layout.js';
export const CELL = 0.5, SINK = 0.08; const REACH = 4, GONE = 0.7 /* s from the last of the ice to open water */, WET = 1.2 /* s until fresh ice has dried */;
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); }, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
/** Metres from a point to a rectangle [x0, z0, x1, z1]: 0 inside. */ const away = (x, z, [x0, z0, x1, z1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
const flat = (c) => [c.aabb.min.x, c.aabb.min.z, c.aabb.max.x, c.aabb.max.z];
/** Metres from the edge of a hole, negative in it. k: how much of it is left while it skins over. */
const edge = (h, x, z, k = 1) => { if (!h.rect) return Math.hypot(x - h.x, z - h.z) - h.r * k; const [x0, z0, x1, z1] = h.rect, dx = Math.abs(x - (x0 + x1) / 2) - ((x1 - x0) / 2) * k, dz = Math.abs(z - (z0 + z1) / 2) - ((z1 - z0) / 2) * k; return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); };
/** How much of a hole is open. */ const left = (h) => (h.state === 'skin' ? Math.sqrt(clamp01(h.t / (h.skin ?? ICE.skin))) : 1);

export class Surface {
  constructor(ctx, ice) {
    this.ctx = ctx; this.ice = ice; this.sections = []; const mat = ctx.render?.ice?.material?.({}); if (!mat) return; for (const P of ice.place.Ps) this._section(P, mat);
  }
  _section(P, mat) {
    const own = this.ice.sheets.list.filter((s) => s.P === P), solid = P.colliders.filter((c) => c.solid && !c.tags.includes('dynamic') && !['bed', 'ice', 'header', 'hopper', 'trestle'].includes(c.kind)), pans = []; let n = 0;
    for (const s of own) { const [x0, z0, x1, z1] = s.def.box, nx = Math.max(2, Math.round((x1 - x0) / CELL)), nz = Math.max(2, Math.round((z1 - z0) / CELL)); pans.push({ s, o: n, nx, nz, n: (nx + 1) * (nz + 1), x0, z0, dx: (x1 - x0) / nx, dz: (z1 - z0) / nz, /** What it was when it began to change. */ from: 1, /** Seconds since the last of the ice went; seconds since it has set. */ gone: GONE, dry: WET, was: s.state, key: null }); n += (nx + 1) * (nz + 1); }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ice = new Float32Array(n * 4), run = new Float32Array(n), rough = new Float32Array(n), index = [];
    for (const p of pans) {
      const box = p.s.def.box, { level } = p.s.def, main = P.colliders.filter((c) => c.kind === 'header' && (c.name.startsWith(`header_${p.s.id}_`) || c.name.startsWith(`post_c_${p.s.id}_`))).map(flat); p.far = 0;
      const stone = solid.filter((c) => c.aabb.min.y < level - 0.05 && c.aabb.max.y > level - 0.02 && c.aabb.max.x > box[0] + 0.05 && c.aabb.min.x < box[2] - 0.05 && c.aabb.max.z > box[1] + 0.05 && c.aabb.min.z < box[3] - 0.05).map(flat);
      for (let j = 0; j <= p.nz; j++) for (let i = 0; i <= p.nx; i++) {
        const v = p.o + j * (p.nx + 1) + i, x = p.x0 + i * p.dx, z = p.z0 + j * p.dz; let bank = Math.min(x - box[0], box[2] - x, z - box[1], box[3] - z); for (const r of stone) bank = Math.min(bank, away(x, z, r)); let d = Infinity; for (const r of main) d = Math.min(d, away(x, z, r));
        pos[v * 3] = x; pos[v * 3 + 1] = level; pos[v * 3 + 2] = z; nor[v * 3 + 1] = 1; uv[v * 2] = x; uv[v * 2 + 1] = z; ice[v * 4 + 3] = clamp01(bank / REACH); run[v] = Number.isFinite(d) ? d : 0; p.far = Math.max(p.far, run[v]); rough[v] = 0.65 * noise(x * 0.7, z * 0.7) + 0.35 * noise(x * 2.1 + 40, z * 2.1); if (i < p.nx && j < p.nz) index.push(v, v + p.nx + 1, v + 1, v + 1, v + p.nx + 1, v + p.nx + 2);
      }
    }
    const g = new BufferGeometry(), at = (name, a, k) => { const b = new BufferAttribute(a, k); g.setAttribute(name, b); return b; }, S = { P, pans, run, rough, pos: at('position', pos, 3).setUsage(DynamicDrawUsage), mask: at('ice', ice, 4).setUsage(DynamicDrawUsage) }; at('normal', nor, 3); at('uv', uv, 2); g.setIndex(index); g.boundingSphere = new Sphere(new Vector3(0, 5, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 2);
    const m = (S.mesh = new Mesh(g, mat)); m.name = `ice_${P.id}`; m.userData.ice = true; m.receiveShadow = true; P.object3D.add(m); S.rims = new Rims(P, own, mat, stoneOf(solid.filter((c) => own.some(({ def: { box: b, level } }) => c.aabb.min.y < level && c.aabb.max.y > level - 0.05 && c.aabb.max.x > b[0] && c.aabb.min.x < b[2] && c.aabb.max.z > b[1] && c.aabb.min.z < b[3])))); this.sections.push(S);
  }

  update(dt) {
    for (const S of this.sections) {
      if (!S.P.object3D.visible) continue; let hit = false; for (const p of S.pans) { this._age(p, dt); const key = this._key(p); if (key !== null && key === p.key) continue; p.key = key; this._write(S, p); hit = true; } if (hit) { S.pos.needsUpdate = S.mask.needsUpdate = true; S.rims.write(); }
    }
  }
  _age(p, dt) {
    const { s } = p; if (s.state !== p.was) { if (s.state === 'freezing') p.from = p.was === 'water' ? 0 : 1; if (s.state === 'water') p.gone = p.was === 'thawing' ? 0 : GONE; if (s.state === 'ice') p.dry = p.was === 'freezing' ? 0 : WET; p.was = s.state; } p.gone = Math.min(GONE, p.gone + dt); p.dry = Math.min(WET, p.dry + dt);
  }
  /** A number that changes when the look of a sheet does; null: it is moving, write it. */
  _key({ s, gone, dry }) {
    if (s.t > 0 || (s.state === 'water' && gone < GONE) || (s.state === 'ice' && dry < WET)) return null; let k = s.state === 'ice' ? 1 : 2; const add = (v) => (k = (k * 31 + v) % 1e9);
    for (const h of s.holes) { if (h.state !== 'open' || h.seconds - h.t < 0.4) return null; add(Math.round((h.rect ? h.rect[0] * 7 + h.rect[1] : h.x * 7 + h.z) * 100) + 5000); } for (const g of s.grit) { if (g.span - g.t < 0.5 || g.t < 2) return null; add(Math.round((g.x * 7 + g.z) * 100) + 9000); } return k;
  }
  _write(S, p) {
    const { s, o, nx, nz } = p, A = S.pos.array, M = S.mask.array, { run, rough } = S, { level } = s.def, k = s.span ? 1 - s.t / s.span : 1, front = s.state === 'freezing' ? k * (p.far + 2) : 0, wet = s.state === 'thawing' ? smooth(k / 0.6) : s.state === 'ice' ? 0.5 * (1 - p.dry / WET) : 0, thin = s.state === 'thawing' ? 0.42 * smooth((k - 0.7) / 0.3) : 0, out = s.state === 'water' ? p.gone / GONE : 0;
    for (let v = o; v < o + p.n; v++) { let x = 1, y = wet * (0.55 + 0.45 * rough[v]); if (s.state === 'water') { x = Math.max(0, 0.58 - out * (0.62 + 1.6 * rough[v])); y = 1 - out; } else if (s.state === 'thawing') x = 1 - thin * (0.4 + 0.6 * rough[v]); else if (s.state === 'freezing') { x = p.from; if (p.from) y = 0; } M[v * 4] = x; M[v * 4 + 1] = clamp01(y); M[v * 4 + 2] = 0; }
    /** fn(vertex, x, z) round a circle or a rectangle, `by` metres further out. */ const near = (h, by, fn) => { const r = h.rect ?? [h.x - h.r, h.z - h.r, h.x + h.r, h.z + h.r], i0 = Math.max(0, Math.floor((r[0] - by - p.x0) / p.dx)), i1 = Math.min(nx, Math.ceil((r[2] + by - p.x0) / p.dx)), j0 = Math.max(0, Math.floor((r[1] - by - p.z0) / p.dz)), j1 = Math.min(nz, Math.ceil((r[3] + by - p.z0) / p.dz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(o + j * (nx + 1) + i, p.x0 + i * p.dx, p.z0 + j * p.dz); };
    for (const h of s.holes) {
      if (h.state === 'melt') { const q = 1 - h.t / (h.warn ?? ICE.melt), dark = smooth(q * 1.5); near(h, 1, (v, x, z) => { const d = edge(h, x, z) + (rough[v] - 0.5) * 0.5, a = smooth(0.5 - d) * dark; M[v * 4 + 1] = Math.max(M[v * 4 + 1], a); M[v * 4] = Math.min(M[v * 4], 1 - 0.4 * a * smooth((q - 0.6) / 0.4)); }); continue; }
      const open = smooth((h.seconds - h.t) / 0.15), size = left(h); near(h, 2, (v, x, z) => { const d = edge(h, x, z, size); M[v * 4] = Math.min(M[v * 4], 1 - (1 - clamp01(0.5 + d)) * (h.state === 'open' ? open : 1)); M[v * 4 + 1] = Math.max(M[v * 4 + 1], d > 0 ? 0.85 * Math.exp(-d * 1.8) : 0.4); });
    }
    for (const g of s.grit) { const a = smooth((g.span - g.t) / 0.35) * smooth(g.t / 2); near(g, 0.8, (v, x, z) => { const d = Math.hypot(x - g.x, z - g.z) - g.r + (rough[v] - 0.5) * 0.9; M[v * 4 + 2] = Math.max(M[v * 4 + 2], a * smooth(0.5 - d / 0.9)); }); }
    // The front runs over whatever was there. Just behind it the ice is new and wet.
    if (s.state === 'freezing') for (let v = o; v < o + p.n; v++) { const d = front - run[v] - 1.6 * (rough[v] - 0.3), x = clamp01(0.5 + d); if (x >= M[v * 4]) { M[v * 4] = x; M[v * 4 + 1] = p.from ? 0.3 : 0.5; } }
    for (let v = o; v < o + p.n; v++) A[v * 3 + 1] = level - SINK * (1 - smooth((M[v * 4] - 0.25) / 0.5));
  }
  reset() { for (const S of this.sections) { for (const p of S.pans) { p.was = p.s.state; p.gone = GONE; p.dry = WET; p.key = null; } } }
}
const stoneOf = (solid) => (x, y, z) => solid.some(({ aabb: { min, max } }) => x > min.x && x < max.x && z > min.z && z < max.z && y > min.y && y < max.y);

// ── the edges of the holes
const RIM = [[0.2, 0.004, 0.8], [0.04, 0.022, 0.55], [-0.05, -0.025, 0.7], [-0.02, -0.42, 1]] /* across it: metres out from the edge, over the ice, how wet */, STEP = 0.24, SEGS = 3400, BITS = 260;
/** Broken ice round every open hole, thirty-five centimetres of it, and pieces that float. One mesh a section, written when a hole changes. */
class Rims {
  constructor(P, sheets, mat, stone) {
    Object.assign(this, { P, sheets, stone }); const big = sheets.some((s) => s.def.floes), segs = big ? SEGS : 420, bits = big ? BITS : 60, n = segs * 4 + bits * 5, g = new BufferGeometry(), at = (k, s) => { const b = new BufferAttribute(new Float32Array(n * s), s).setUsage(DynamicDrawUsage); g.setAttribute(k, b); return b; };
    this.max = n; this.pos = at('position', 3); this.nor = at('normal', 3); this.uv = at('uv', 2); this.mask = at('ice', 4); this.index = new BufferAttribute(new Uint32Array(segs * 18 + bits * 15), 1).setUsage(DynamicDrawUsage); g.setIndex(this.index); g.setDrawRange(0, 0); g.boundingSphere = new Sphere(new Vector3(0, 5, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 2);
    const m = (this.mesh = new Mesh(g, mat)); m.name = `rims_${P.id}`; m.visible = false; m.receiveShadow = true; P.object3D.add(m); this.n = this.i = 0;
  }
  _v(x, y, z, nx, ny, nz, wet) { const v = this.n++; this.pos.setXYZ(v, x, y, z); this.nor.setXYZ(v, nx, ny, nz); this.uv.setXY(v, x, z); this.mask.setXYZW(v, 1, wet, 0, 1); return v; }
  _tri(a, b, c) { this.index.setX(this.i++, a); this.index.setX(this.i++, b); this.index.setX(this.i++, c); }
  /** Changes when an edge does: a hole more or less, one that closes. */ _key() { let k = 1; const add = (v) => (k = (k * 31 + v) % 1e9); for (const s of this.sheets) { add(s.state === 'water' ? 1 : 2); for (const h of s.holes) if (h.state !== 'melt') add(Math.round((h.rect ? h.rect[0] * 7 + h.rect[1] : h.x * 7 + h.z) * 100 + 5000 + left(h) * 1e6)); } return k; }
  write() {
    const key = this._key(); if (key === this.key) return; this.key = key;
    this.n = this.i = 0; for (const s of this.sheets) { const open = s.holes.filter((h) => h.state !== 'melt'); if (s.state === 'water') continue; for (const h of open) { const k = left(h); this._rim(s, h, k, open); if (k > 0.5) this._bits(s, h, k); } }
    const g = this.mesh.geometry; this.mesh.visible = this.i > 0; g.setDrawRange(0, this.i); if (this.i) { for (const a of [this.pos, this.nor, this.uv, this.mask, this.index]) { a.clearUpdateRanges(); a.addUpdateRange(0, (a === this.index ? this.i : this.n) * a.itemSize); a.needsUpdate = true; } }
  }
  /** Points along the edge with the way out of the hole: [x, z, out x, out z]. */
  _loop(h, k) {
    if (!h.rect) { const r = h.r * k, n = Math.max(10, Math.round((2 * Math.PI * r) / STEP)); return Array.from({ length: n + 1 }, (_, i) => { const a = ((i % n) / n) * Math.PI * 2; return [h.x + Math.cos(a) * r, h.z + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }); }
    const [x0, z0, x1, z1] = h.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = ((x1 - x0) / 2) * k, b = ((z1 - z0) / 2) * k, C = [[cx + a, cz - b], [cx + a, cz + b], [cx - a, cz + b], [cx - a, cz - b]], O = [[1, 0], [0, 1], [-1, 0], [0, -1]], out = [];
    for (let e = 0; e < 4; e++) { const p = C[e], q = C[(e + 1) % 4], n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / STEP)); for (let i = 0; i <= n; i++) out.push([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n, ...O[e]]); } return out;
  }
  /** Ice stands behind the edge at x, z: no other hole, no bank. */
  _ice(s, h, x, z, all) { const [x0, z0, x1, z1] = s.def.box; if (x < x0 || x > x1 || z < z0 || z > z1 || this.stone(x, s.def.level - 0.01, z)) return false; for (const o of all) if (o !== h && inHole(o, x, z)) return false; return true; }
  _rim(s, h, k, all) {
    const L = this._loop(h, k), y = s.def.level; let last = -1; for (let i = 0; i < L.length; i++) {
      const [x, z, ox, oz] = L[i]; if (!this._ice(s, h, x + ox * 0.1, z + oz * 0.1, all) || this.n + 4 > this.max || this.i + 18 > this.index.count) { last = -1; continue; } /* the same tooth at both ends of a round */ const t = (hash(Math.round(x * 50), Math.round(z * 50)) - 0.5) * 0.22, up = hash(Math.round(z * 50), Math.round(x * 50) + 7) * 0.03, a = this.n;
      for (let c = 0; c < 4; c++) { const [d, u, w] = RIM[c], D = d + (c && c < 3 ? t : c === 3 ? t * 0.5 : 0), ny = c === 0 ? 1 : c === 1 ? 0.8 : c === 2 ? 0.35 : 0, m = Math.sqrt(1 - ny * ny); this._v(x + ox * D, y + u + (c === 1 ? up : 0), z + oz * D, -ox * m, ny, -oz * m, w); }
      if (last >= 0 && last === a - 4) for (let c = 0; c < 3; c++) { this._tri(last + c, last + c + 1, a + c); this._tri(a + c, last + c + 1, a + c + 1); } last = a;
    }
  }
  /** Slabs that lie in the water, a hand's breadth under the edge. */
  _bits(s, h, k) {
    const [cx, cz, rx, rz] = h.rect ? [(h.rect[0] + h.rect[2]) / 2, (h.rect[1] + h.rect[3]) / 2, (h.rect[2] - h.rect[0]) / 2, (h.rect[3] - h.rect[1]) / 2] : [h.x, h.z, h.r, h.r], y = s.def.level - SINK + 0.018, seed = Math.round(cx * 17 + cz * 31); for (let i = 0; i < 13; i++) {
      const u = (q) => hash(seed + i * 3.1, q), a = u(1) * Math.PI * 2, r = 0.3 + 0.55 * Math.sqrt(u(2)), size = (0.12 + 0.34 * u(3) ** 2) * Math.min(1.4, rx / 2.4), x = cx + Math.cos(a) * rx * r * k, z = cz + Math.sin(a) * rz * r * k; if (this.n + 7 > this.max || this.i + 15 > this.index.count) return; if (this.stone(x, s.def.level - 0.01, z)) continue; const o = this.n, tilt = (u(4) - 0.5) * 0.12, n = 5; for (let j = 0; j < n; j++) { const b = (j / n) * Math.PI * 2 + u(5) * 6, q = size * (0.65 + 0.5 * u(6 + j)); this._v(x + Math.cos(b) * q, y + Math.cos(b) * q * tilt, z + Math.sin(b) * q, -tilt, 1, 0, 0.35); }
      for (let j = 1; j < n - 1; j++) this._tri(o, o + j + 1, o + j);
    }
  }
}
