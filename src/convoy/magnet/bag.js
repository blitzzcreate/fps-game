// Geometry made at runtime for the coils: turned, chamfered and riveted steel written straight into one buffer a paint, with the wear masks the paint wants (edges scratched, recesses dark). In a frame of its own: x right, y up, z out of the face.
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Vector3 } from 'three'; import { getMaterial } from '../../render/materials.js';
const _p = new Vector3(), _n = new Vector3(), TAU = Math.PI * 2;

export class Bag {
  constructor() { this.sets = new Map(); this.m = new Matrix4(); this.paint = 'iron'; /** Light a recess gets (red of the mask). */ this.ao = 1; }
  /** Everything from here on: this paint, in this frame. */
  use(paint, m = null) { this.paint = paint; if (m) this.m.copy(m); return this; }
  _v(s, x, y, z, nx, ny, nz, edge) { _p.set(x, y, z); const u = Math.abs(nz) > 0.7 ? x : Math.abs(nx) > 0.7 ? z : x, v = Math.abs(ny) > 0.7 ? z : y; _p.applyMatrix4(this.m); _n.set(nx, ny, nz).transformDirection(this.m); s.p.push(_p.x, _p.y, _p.z); s.n.push(_n.x, _n.y, _n.z); s.u.push(u, -v); s.k.push(this.ao, edge * 0.45, 1 - this.ao, 1); }
  /** Points [x, y, z] of a flat or curved face, counterclockwise from outside; n: one normal, or one each. */
  face(pts, n, edge = 0) { const s = this.sets.get(this.paint) ?? this.sets.set(this.paint, { p: [], n: [], u: [], k: [] }).get(this.paint), many = Array.isArray(n[0]), at = (i) => { const q = many ? n[i] : n; this._v(s, ...pts[i], ...q, edge); }; for (let i = 1; i < pts.length - 1; i++) { at(0); at(i); at(i + 1); } return this; }
  /** A box with its middle at c and its edges taken off by b. */
  box([cx, cy, cz], [w, h, d], b = 0.01) {
    const H = [w / 2, h / 2, d / 2], C = [cx, cy, cz], at = (a, i, j, u, v, s) => { const p = [0, 0, 0]; p[a] = C[a] + s * H[a]; p[i] = C[i] + u; p[j] = C[j] + v; return p; };
    for (let a = 0; a < 3; a++) { const i = (a + 1) % 3, j = (a + 2) % 3, U = H[i] - b, V = H[j] - b; for (const s of [-1, 1]) { const q = [[-U, -V], [U, -V], [U, V], [-U, V]].map(([u, v]) => at(a, i, j, u, v, s)), n = [0, 0, 0]; n[a] = s; this.face(s > 0 ? q : q.reverse(), n); } 
      /* the four edges along a */ for (const s of [-1, 1]) for (const t of [-1, 1]) { const L = H[a] - b, n = [0, 0, 0]; n[i] = s * Math.SQRT1_2; n[j] = t * Math.SQRT1_2; const e = (l, first) => { const p = [0, 0, 0]; p[a] = C[a] + l; p[i] = C[i] + s * (first ? H[i] : H[i] - b); p[j] = C[j] + t * (first ? H[j] - b : H[j]); return p; }, q = [e(-L, true), e(L, true), e(L, false), e(-L, false)]; this.face(s * t > 0 ? q.reverse() : q, n, 1); } }
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (const u of [-1, 1]) { const k = 1 / Math.sqrt(3), q = [[cx + s * H[0], cy + t * (H[1] - b), cz + u * (H[2] - b)], [cx + s * (H[0] - b), cy + t * H[1], cz + u * (H[2] - b)], [cx + s * (H[0] - b), cy + t * (H[1] - b), cz + u * H[2]]]; this.face(s * t * u > 0 ? q : q.reverse(), [s * k, t * k, u * k], 1); } return this;
  }
  /** Turned about z: profile [[r, z, edge?], ...] from the outside to the middle, seen from the front. from, to: only so much of the round. at: where its middle is. */
  turned(profile, seg = 32, { from = 0, to = TAU, at = [0, 0] } = {}) {
    for (let i = 0; i < profile.length - 1; i++) { const [r0, z0] = profile[i], [r1, z1, edge = 0] = profile[i + 1], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = (r0 - r1) / l; for (let k = 0; k < seg; k++) { const a = from + ((to - from) * k) / seg, b = from + ((to - from) * (k + 1)) / seg, p = (r, t, z) => [at[0] + r * Math.cos(t), at[1] + r * Math.sin(t), z], n = (t) => [nr * Math.cos(t), nr * Math.sin(t), nz]; if (r1 < 1e-6) this.face([p(r0, a, z0), p(r0, b, z0), p(0, a, z1)], [n(a), n(b), n((a + b) / 2)], edge); else if (r0 < 1e-6) this.face([p(0, a, z0), p(r1, b, z1), p(r1, a, z1)], [n((a + b) / 2), n(b), n(a)], edge); else this.face([p(r0, a, z0), p(r0, b, z0), p(r1, b, z1), p(r1, a, z1)], [n(a), n(b), n(b), n(a)], edge); } } return this;
  }
  /** A bead of wire laid round z at radius r. */
  bead(r, z, k, seg = 36) { const q = []; for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI; q.push([r + k * Math.cos(a), z + k * Math.sin(a)]); } return this.turned(q, seg); }
  /** Slanted dashes on a ring, for a painted edge of danger: n of them between radii r0 and r1. */
  dashes(r0, r1, z, n, lean = 0.5) { const w = TAU / n / 2; for (let i = 0; i < n; i++) { const a = i * w * 2, d = w * lean * 2, q = (r, t) => [r * Math.cos(t), r * Math.sin(t), z]; for (let k = 0; k < 2; k++) { const u = a + (w * k) / 2, v = a + (w * (k + 1)) / 2; this.face([q(r0, u), q(r1, u + d), q(r1, v + d), q(r0, v)], [0, 0, 1]); } } return this; }
  /** Slanted dashes along a strip: from x0 to x1, y0 to y1, at z. */
  stripes(x0, x1, y0, y1, z, step, lean = null) { const h = y1 - y0, L = lean ?? h, n = Math.max(1, Math.floor((x1 - x0 - L) / step)), s = (x1 - x0 - L) / n; for (let i = 0; i < n; i++) { const a = x0 + i * s, w = s * 0.5; this.face([[a, y0, z], [a + w, y0, z], [a + w + L, y1, z], [a + L, y1, z]], [0, 0, 1]); } return this; }
  /** The head of a rivet or a bolt. */
  stud(x, y, z, r, h, seg = 6) { return this.turned([[r, z], [r * 0.8, z + h * 0.7, 1], [0, z + h]], seg, { at: [x, y] }); }
  /** One of the many: a cone that the light takes for a round head. */
  rivet(x, y, z, r, h) { return this.turned([[r, z], [0, z + h]], 6, { at: [x, y] }); }
  /** One mesh a paint. */
  meshes() { return [...this.sets].map(([paint, s]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(s.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(s.n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(s.u), 2)); g.setAttribute('masks', new BufferAttribute(new Float32Array(s.k), 4)); const m = new Mesh(g, getMaterial(`M_magnet_${paint}`)); m.name = `magnet_${paint}`; m.castShadow = m.receiveShadow = true; return m; }); }
}
