// The floors of the pans as one sees them: one mesh a section with every pan of it, in the shared material of ctx.render.brine. It reads the pans and touches nothing.
// A pan is a grid of cells three quarters of a metre wide. Attribute `brine` (src/render/brine.js says what the shader makes of it): x 0 dry .. 1 wet, vertex by vertex while brine runs across from a standpipe, y how far the current has got, z about to go live, w metres to the nearest bar in this pan / 8. Which places stay wet longest is the shader's business.
// Brine lies two fingers over the clay; a cable trench fills up nearly to its grating, or nobody would see what it is. Written only while something changes.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Sphere, Vector3 } from 'three';
import { clamp01 } from '../../core/math.js'; import { VOLT } from '../../world/layout.js';
export const CELL = 0.75, DEEP = 0.03 /* m of brine */, FULL = 0.27 /* the same in a trench: up to a hand under its grating */, FAR = 8 /* m: w is 1 */; const BOIL = 0.9 /* s until the last puddle has gone off as steam */, STRIKE = 0.2 /* s for the light to run from the bar to the far corner */;
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); }, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
/** Metres in plan from a point to the piece of a bar from a to b. */ const off = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l > 0 ? clamp01(((x - ax) * dx + (z - az) * dz) / l) : 0; return Math.hypot(x - ax - dx * t, z - az - dz * t); };
/** The part of a - b that lies in a box, or null. */
const clip = (a, b, [x0, z0, x1, z1]) => { let t0 = 0, t1 = 1; for (const [p, q, lo, hi] of [[a[0], b[0], x0, x1], [a[1], b[1], z0, z1]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return null; continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return null; } const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return [at(t0), at(t1)]; };

export class Surface {
  constructor(ctx, works) { this.ctx = ctx; this.works = works; this.sections = []; const mat = ctx.render?.brine?.material?.({}); if (!mat) return; for (const P of works.place.Ps) this._section(P, mat); }
  _section(P, mat) {
    const own = this.works.pans.list.filter((p) => p.P === P), pans = []; let n = 0;
    for (const p of own) { const [x0, z0, x1, z1] = p.def.box, nx = Math.max(2, Math.round((x1 - x0) / CELL)), nz = Math.max(2, Math.round((z1 - z0) / CELL)); pans.push({ p, o: n, nx, nz, n: (nx + 1) * (nz + 1), x0, z0, dx: (x1 - x0) / nx, dz: (z1 - z0) / nz, /** Metres from the standpipe to the far corner. */ far: 0, /** Seconds since it went dry, and whether it was live before. */ boil: BOIL, lit: false, was: p.state, key: null }); n += (nx + 1) * (nz + 1); }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), brine = new Float32Array(n * 4), run = new Float32Array(n), rough = new Float32Array(n), index = [];
    for (const q of pans) {
      const { p } = q, { box, y } = p.def, pipe = P.def.pipes.find((w) => w.pan === p.id)?.at, bars = P.def.bars.filter((b) => b.pans.includes(p.id)).flatMap((b) => b.pts.slice(1).map((to, i) => (b.over?.includes(i) ? null : clip(b.pts[i], to, box))).filter(Boolean));
      for (let j = 0; j <= q.nz; j++) for (let i = 0; i <= q.nx; i++) {
        const v = q.o + j * (q.nx + 1) + i, x = q.x0 + i * q.dx, z = q.z0 + j * q.dz; let d = Infinity; for (const [a, b] of bars) d = Math.min(d, off(x, z, a, b)); pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3 + 1] = 1; uv[v * 2] = x; uv[v * 2 + 1] = z; brine[v * 4 + 3] = Number.isFinite(d) ? d / FAR : 4;
        run[v] = pipe ? Math.hypot(x - pipe[0], z - pipe[1]) : 0; rough[v] = 0.65 * noise(x * 0.6 + 9, z * 0.6) + 0.35 * noise(x * 1.9 + 40, z * 1.9); if (i < q.nx && j < q.nz) index.push(v, v + q.nx + 1, v + 1, v + 1, v + q.nx + 1, v + q.nx + 2);
      }
      q.near = Infinity; for (let v = q.o; v < q.o + q.n; v++) { q.far = Math.max(q.far, run[v]); q.near = Math.min(q.near, run[v]); }
    }
    const g = new BufferGeometry(), at = (name, a, k) => { const b = new BufferAttribute(a, k); g.setAttribute(name, b); return b; }, S = { P, pans, run, rough, pos: at('position', pos, 3).setUsage(DynamicDrawUsage), mask: at('brine', brine, 4).setUsage(DynamicDrawUsage) }; at('normal', nor, 3); at('uv', uv, 2); g.setIndex(index); g.boundingSphere = new Sphere(new Vector3(0, 1, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 2);
    const m = (S.mesh = new Mesh(g, mat)); m.name = `brine_${P.id}`; m.userData.brine = true; m.receiveShadow = true; P.object3D.add(m); this.sections.push(S);
  }

  update(dt) { for (const S of this.sections) { if (!S.P.object3D.visible) continue; let hit = false; for (const q of S.pans) { this._age(q, dt); const key = this._key(q); if (key !== null && key === q.key) continue; q.key = key; this._write(S, q); hit = true; } if (hit) S.pos.needsUpdate = S.mask.needsUpdate = true; } }
  _age(q, dt) { const { p } = q; if (p.state !== q.was) { if (p.state === 'dry') { q.boil = q.was === 'live' || q.was === 'wet' ? 0 : BOIL; q.lit = q.was === 'live'; } q.was = p.state; } q.boil = Math.min(BOIL, q.boil + dt); }
  /** A number that changes when the look of a pan does; null: it is moving, write it. */
  _key({ p, boil }) { if (this.works.marks.soon(p)) return null; if (p.state === 'wet') return 1; return p.state === 'dry' && boil >= BOIL ? 2 : null; }
  _write(S, q) {
    const { p, o } = q, A = S.pos.array, M = S.mask.array, { run, rough } = S, { y } = p.def, soon = this.works.marks.soon(p), z = soon ? 0.35 + 0.65 * smooth(1 - soon.t / Math.max(soon.span, 1e-3)) : 0;
    const flood = p.state === 'flooding' ? 1 - p.t / VOLT.flood : 1, front = q.near - 1.5 + flood * (q.far - q.near + 3), soak = p.state === 'draining' ? 1 - p.t / VOLT.soak : 0, live = p.state === 'live' ? VOLT.live - p.t : -1, gone = q.boil / BOIL;
    for (let v = o; v < o + q.n; v++) {
      let x = 1, l = 0; const r = rough[v];
      if (p.state === 'dry') { /* it goes off as steam */ x = gone < 1 ? clamp01(1 - gone * (1.15 - 0.3 * r)) : 0; l = q.lit ? 1 - smooth(gone * 3) : 0; }
      else if (p.state === 'flooding') x = p.from ? clamp01(0.5 + (front - run[v] - 1.4 * (r - 0.5)) / 1.5) : clamp01(flood * 1.2 - 0.2 * r); // from the pipe across, or up through the drain
      else if (p.state === 'draining') x = clamp01(1 - soak * (0.9 - 0.3 * r)); else if (p.state === 'live') { l = clamp01(live / STRIKE); x = 1 - 0.2 * smooth((live - VOLT.live + 0.5) / 0.5); }
      M[v * 4] = x; M[v * 4 + 1] = l; M[v * 4 + 2] = p.state === 'live' ? 0 : z; A[v * 3 + 1] = y - DEEP / 2 + (p.def.trench ? FULL : DEEP) * smooth(x);
    }
  }
  reset() { for (const S of this.sections) for (const q of S.pans) { q.was = q.p.state; q.boil = BOIL; q.lit = false; q.key = null; } }
}
