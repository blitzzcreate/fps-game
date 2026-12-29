// The water of the Cut as one sees it: one mesh a section with every pound, every by-wash and the falls at their ends, in the shared material of ctx.render.water; and the wet line on the walls. It reads pounds and gates and touches nothing.
// The sheet is a grid of cells of about a metre. Attribute `foam`: x foam 0..1, y metres to the nearest stone / 4, z and w the flow along x and z / 12 m/s. uv: metres on the platform. Both and the heights are written only while something moves.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshStandardMaterial, Sphere, Vector3 } from 'three';
import { clamp01 } from '../../core/math.js'; import { CUT, WASH } from '../../world/layout.js';
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); }, FRONT = 14 /* m/s: how fast the head of a race comes down */, ENDS = 1.4 /* s until its foam has gone */, FALL = 8 /* rows of a fall */, FILM = 0.1 /* m of water that always runs down a by-wash */, REACH = 4;
/** Threads of foam in a torrent, drawn out along it: u metres down the lane, lat across. 0 to 1. */ const streaks = (u, lat) => clamp01(0.5 + 0.62 * Math.sin(lat * 7.3 + 1.7 * Math.sin(u * 0.31)) * Math.sin(lat * 3.1 + u * 0.47 + 2.1 * Math.sin(u * 0.13 + lat)) + 0.25 * Math.sin(lat * 13.7 + u * 0.23));
/** Kinds of masonry a wet line can lie on. */ const STONE = new Set(['quay', 'wall', 'culvert']);

/** A rectangle of water in cells. A fall is one too, but it hangs over an edge. */
class Patch {
  constructor(rect, o) {
    const [x0, z0, x1, z1] = rect; Object.assign(this, { rect, pound: null, wash: null, fall: null, sea: false, lanes: [], sinks: [], leak: null }, o); const across = 0.25, along = 0.6, dir = this.wash?.dir, cells = (d, c) => Math.max(1, Math.round(d / c)); // torrents in finer cells, for their streaks
    this.nx = cells(x1 - x0, dir ? (dir[0] ? along : across) : 1); this.nz = cells(z1 - z0, dir ? (dir[0] ? across : along) : 1); if (this.fall) this[this.fall.dir[0] ? 'nx' : 'nz'] = FALL;
    this.n = (this.nx + 1) * (this.nz + 1); this.last = NaN; this.live = true;
  }
}

export class Surface {
  constructor(ctx, water) {
    this.ctx = ctx; this.water = water; this.t = 0; this.sections = []; /** What a race looks like: seconds since it broke loose, how strong it still is. */ this.runs = water.gates.list.map((g) => { const { rect: [x0, z0, x1, z1], dir: [dx, dz] } = g.lane; return { g, t: 0, k: 0, was: 0, x0, z0, x1, z1, dx, dz, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, L: dx ? x1 - x0 : z1 - z0, half: (dx ? z1 - z0 : x1 - x0) / 2 }; });
    const mat = ctx.render?.water?.material?.({ tint: 0x05090b, foam: 1 }); if (!mat) return; this.wetMat = wetMaterial(); for (const P of water.place.Ps) this._section(P, mat);
  }
  _section(P, mat) {
    const { pounds, leaves } = this.water, d = P.def, patches = [], own = pounds.list.filter((p) => p.P === P), quay = Math.max(...own.map((p) => p.def.bed)) + 5.2;
    const touches = (r, [x0, z0, x1, z1]) => r.x0 < x1 && r.x1 > x0 && r.z0 < z1 && r.z1 > z0, mine = this.runs.filter((r) => r.g.P === P);
    for (const p of own) {
      const rects = [p.def.box]; if (p.def.culvert) rects.push(p.def.culvert); if (p.def.channel) rects.push([p.def.channel[0], -38.45, p.def.channel[2], p.def.channel[3]]);
      // Up to the leaves: the gateways are cut into the dams, outside the pound's own box.
      for (const l of leaves) if (l.P === P) { const [x0, z0, x1, z1] = l.box, m = (z0 + z1) / 2, [a, b, c, e] = p.def.box; if (x0 < a - 0.01 || x1 > c + 0.01) continue; if (b >= z1 && b - z1 < 1.6) rects.push([x0, m, x1, b]); if (e <= z0 && z0 - e < 1.6) rects.push([x0, e, x1, m]); }
      for (const r of rects) patches.push(new Patch(r, { pound: p, box: r === p.def.box, lanes: mine.filter((q) => (q.g.a === p || q.g.b === p) && touches(q, r)), sinks: mine.filter((q) => q.g.a === p && !touches(q, p.def.box)).map((q) => { const v = P.marker(q.g.def.valve).pos, [x0, z0, x1, z1] = p.def.box; return { r: q, x: Math.min(x1 - 0.6, Math.max(x0 + 0.6, v.x)), z: Math.min(z1 - 0.6, Math.max(z0 + 0.6, v.z)) }; }) }));
    }
    for (const w of d.bywash) { const run = mine.find((q) => q.g.id === w.gate), g = run.g, hidden = w.floor === null, rect = hidden ? [w.rect[0], -17, w.rect[2], -16.2] : [...w.rect], dir = g.lane.dir; if (!hidden && d.id === 'dock') rect[1] = 25; /* there its bed ends, and the hole begins */ const wash = { run, floor: hidden ? 0.4 : w.floor, hidden, dir, deep: hidden ? 2.9 : g.top - w.floor, crown: g.lane.y1 > quay && !hidden ? 0.55 : 0 }; patches.push(new Patch(rect, { wash, lanes: [run] }), new Patch(rect, { wash, lanes: [run], fall: { dir, edge: dir[0] > 0 ? rect[2] : dir[0] < 0 ? rect[0] : dir[1] > 0 ? rect[3] : rect[1] } })); }
    const sea = d.leaves.some((l) => l.id === 'leaf_sea') ? leaves.find((l) => l.id === 'leaf_sea') : null; if (sea) { const c = own[0].def.channel; patches.push(new Patch([c[0], c[1], c[2], -38.45], { sea: true, lanes: mine.filter((q) => q.g.lane.open) })); }
    const n = patches.reduce((s, p) => s + p.n, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), foam = new Float32Array(n * 4), index = []; let o = 0;
    for (const p of patches) {
      const { nx, nz } = p, [x0, z0, x1, z1] = p.rect; p.o = o; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const v = o + j * (nx + 1) + i, x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz; pos[v * 3] = x; pos[v * 3 + 2] = z; nor[v * 3 + 1] = 1; uv[v * 2] = x; uv[v * 2 + 1] = z; foam[v * 4 + 1] = 1; if (!p.fall) foam[v * 4 + 1] = clamp01(this._shore(P, patches, p, x, z) / REACH); if (i < nx && j < nz) index.push(v, v + nx + 1, v + 1, v + 1, v + nx + 1, v + nx + 2); } o += p.n;
    }
    const g = new BufferGeometry(), at = (name, a, k) => { const b = new BufferAttribute(a, k).setUsage(DynamicDrawUsage); g.setAttribute(name, b); return b; }; const s = { P, patches, sea, geo: g, pos: at('position', pos, 3), nor: at('normal', nor, 3), foam: at('foam', foam, 4), leak: leaves.filter((l) => l.P === P && l.def.open === 'never').map((l) => ({ x0: l.box[0], x1: l.box[2], z: (l.box[1] + l.box[3]) / 2 })) }; at('uv', uv, 2); g.setIndex(index); g.boundingSphere = new Sphere(new Vector3(0, 5, 0), Math.hypot(d.size[0], d.size[2]) / 2 + 6);
    const m = (s.mesh = new Mesh(g, mat)); m.name = `water_${d.id}`; m.userData.water = true; m.receiveShadow = true; P.object3D.add(m); s.wet = new Wet(P, own, this.wetMat); this.sections.push(s);
  }
  /** Metres from a point of a patch to the nearest edge with stone behind it, not with more water. */
  _shore(P, patches, p, x, z) {
    const inside = (a, b) => patches.some((q) => q !== p && !q.fall && (q.pound === p.pound || q.wash === p.wash) && a > q.rect[0] - 0.01 && a < q.rect[2] + 0.01 && b > q.rect[1] - 0.01 && b < q.rect[3] + 0.01), [x0, z0, x1, z1] = p.rect, w = p.wash; let best = REACH;
    for (const [d, a, b] of [[x - x0, x0 - 0.05, z], [x1 - x, x1 + 0.05, z], [z - z0, x, z0 - 0.05], [z1 - z, x, z1 + 0.05]]) if (d < best && !inside(a, b) && !(w && (w.dir[0] ? (a - x) * w.dir[0] > 0.04 && b === z : (b - z) * w.dir[1] > 0.04 && a === x))) best = d; return best;
  }

  update(dt) {
    this.t += dt; for (const r of this.runs) { r.was = r.k; if (r.g.state === 'running') { if (!r.k) r.t = 0; r.t += dt; r.k = Math.min(1, r.k + dt * 5); } else if (r.k) { r.t += dt; r.k = Math.max(0, r.k - dt / ENDS); } }
    for (const s of this.sections) if (s.P.object3D.visible) { let hit = false; for (const p of s.patches) hit = this._write(s, p) || hit; if (hit) s.pos.needsUpdate = s.nor.needsUpdate = s.foam.needsUpdate = true; s.wet.update(); }
  }
  reset() { for (const r of this.runs) r.k = r.t = r.was = 0; for (const s of this.sections) { for (const p of s.patches) p.last = NaN; s.wet.last = NaN; } }

  /** Heights, normals and foam of one patch, if anything about it has changed. */
  _write(s, p) {
    const { P } = s, seaY = (this.ctx.environment?.sea ?? CUT.sea.low) - P.position.y, base = p.pound ? p.pound.level : p.sea ? seaY : p.wash.floor + FILM; let live = false; for (const r of p.lanes) if (r.k || r.was) live = true; for (const { r } of p.sinks) if (r.k || r.was) live = true;
    const open = s.sea && (p.sea || p.pound) ? +s.sea.isOpen : 0, key = base + open * 100 + (open ? seaY * 0.01 : 0); if (!live && key === p.last) return false; p.last = key; const { nx, nz, o } = p, A = s.pos.array, N = s.nor.array, F = s.foam.array, t = this.t, q = p.pound, moving = q && q.t > 0 ? Math.sin(Math.PI * clamp01(q.t / q.span)) : 0; if (moving) p.last = NaN; /* once more, when it stands */
    if (p.fall) { this._fall(p, A, N, F, base); return true; }
    let rough = false; for (let v = o; v < o + p.n; v++) {
      const x = A[v * 3], z = A[v * 3 + 2], shore = F[v * 4 + 1] * REACH; let h = base, f = 0, fx = 0, fz = 0;
      for (const r of p.lanes) {
        if (!r.k) continue; const { dx, dz, L } = r, u = dx ? (dx > 0 ? x - r.x0 : r.x1 - x) : dz > 0 ? z - r.z0 : r.z1 - z, lat = dx ? z - r.cz : x - r.cx, w = Math.abs(lat) / r.half; if (w > 2.6) continue;
        const head = FRONT * r.t - u, on = r.k * smooth(head / 2.5 + 0.3), chop = 0.07 * Math.sin(u * 2.1 - t * 17 + lat * 1.3) + 0.05 * Math.sin(u * 3.7 - t * 23 - lat * 2.3);
        if (p.wash) { const c = p.wash; h += on * (c.deep * (0.72 + 0.28 * smooth(u / 4)) * (1 - 0.16 * clamp01(u / L)) - FILM + c.crown * (1 - Math.min(1, w ** 4)) + chop * 1.6); f = Math.max(f, on * (0.12 + 0.5 * streaks(u - t * 9, lat) + 0.3 * Math.exp(-Math.max(0, u) / 2) + 0.25 * Math.exp(-head * head / 3))); fx += dx * on; fz += dz * on; rough = true; continue; }
        const side = 1 - smooth((w - 0.7) / 0.5), a = on * side * (u < -0.6 ? 0 : 1); if (q && r.g.b === q) h += a * (0.5 * Math.exp(-Math.max(0, u) / 8) + 0.14 + chop); else if (!p.sea) h -= a * (0.12 * smooth(u / L) - chop);
        const eddy = r.k * (1 - smooth((w - 1) / 1.6)) * smooth(head / 4) * (0.5 + 0.5 * Math.sin(u * 1.9 + lat * 2.7 - t * 3)); f = Math.max(f, a * (0.5 + 0.28 * Math.exp(-Math.max(0, u) / 6) + 0.12 * Math.sin(lat * 2.1 + 1.2 * Math.sin(u * 0.4)) + 0.2 * Math.exp(-head * head / 4)), 0.34 * eddy); fx += dx * a; fz += dz * a; rough = true;
      }
      for (const k of p.sinks) { const r = k.r; if (!r.k) continue; const d = Math.hypot(x - k.x, z - k.z); h -= r.k * 0.4 * Math.exp(-d * d / 2.2); f = Math.max(f, r.k * 0.75 * Math.exp(-((d - 1) ** 2) / 1.4)); fx += (r.k * 0.35 * (k.x - x)) / (1 + d * d) - (r.k * 0.5 * (z - k.z)) / (1 + d * d); fz += (r.k * 0.35 * (k.z - z)) / (1 + d * d) + (r.k * 0.5 * (x - k.x)) / (1 + d * d); rough = true; }
      if (open) { const go = smooth((p.sea ? 1 : (-27 - z) / 11)), drop = Math.max(0, base - seaY); if (p.pound && drop > 0.05) { h -= go * drop * 0.62; f = Math.max(f, go * Math.min(1, drop)); fz -= go; rough = true; } else if (p.sea) { const over = Math.max(0, s.patches[0].pound.level - seaY), under = Math.max(0, seaY - s.patches[0].pound.level); h -= under * (1 - smooth((-38.5 - z) / 1.5)); /* a tide that stands higher than the basin: a slope, not a step */ h += over * 0.38 * smooth((z + 41.5) / 3); f = Math.max(f, Math.min(1, over)); fz -= Math.min(1, over); rough = true; } }
      if (moving) { f = Math.max(f, moving * 0.45 * (1 - smooth(shore / 1.3))); h += moving * 0.025 * Math.sin(x * 1.3 + z * 0.9 + t * 5); rough = true; }
      if (q && !q.def.reach) /* thin jets through a leaf that never opens, while the water on this side is down */ for (const l of s.leak) { const d = Math.hypot(Math.max(l.x0 + 0.4 - x, 0, x - l.x1 + 0.4), z - l.z), high = q.def.high - base; if (high > 0.5) f = Math.max(f, 0.55 * Math.min(1, high / 3) * Math.exp(-d * d / 2)); }
      A[v * 3 + 1] = p.wash?.hidden && !live ? base - 0.6 : h; F[v * 4] = clamp01(f); F[v * 4 + 2] = fx; F[v * 4 + 3] = fz;
    }
    if (rough || p.tilted) { p.tilted = rough; const w = nx + 1, dx = (p.rect[2] - p.rect[0]) / nx, dz = (p.rect[3] - p.rect[1]) / nz; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const v = o + j * w + i, i0 = i ? 1 : 0, i1 = i < nx ? 1 : 0, j0 = j ? w : 0, j1 = j < nz ? w : 0, gx = (A[(v + i1) * 3 + 1] - A[(v - i0) * 3 + 1]) / (dx * (i0 + i1)), gz = (A[(v + j1) * 3 + 1] - A[(v - j0) * 3 + 1]) / (dz * ((j0 + j1) / w)), l = 1 / Math.hypot(gx, 1, gz); N[v * 3] = -gx * l; N[v * 3 + 1] = l; N[v * 3 + 2] = -gz * l; } }
    return true;
  }
  /** Over the edge: a film that clings to the wall while nothing runs, a thrown sheet when a race comes. */
  _fall(p, A, N, F, base) {
    const { nx, nz, o, wash: c, fall: { dir: [dx, dz], edge } } = p, r = c.run, [x0, z0, x1, z1] = p.rect, L = dx ? x1 - x0 : z1 - z0, on = r.k * smooth((FRONT * r.t - L) / 2.5 + 0.3), top = base + on * (c.deep * 0.84 - FILM), v0 = 0.5 + 6.5 * on, gone = c.hidden && !on;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const v = o + j * (nx + 1) + i, k = dx ? (dx > 0 ? i : nx - i) : dz > 0 ? j : nz - j, w = dx ? j / nz : i / nx, s = k * (on ? 0.14 : 0.13), out = edge + (dx || dz) * v0 * s; A[v * 3] = dx ? out : x0 + (x1 - x0) * w; A[v * 3 + 2] = dx ? z0 + (z1 - z0) * w : out; A[v * 3 + 1] = gone ? base - 0.6 : top - 4.9 * s * s + on * c.crown * (1 - (2 * w - 1) ** 4); if (gone) { if (dx) A[v * 3] = edge; else A[v * 3 + 2] = edge; } const g = 9.8 * s, l = 1 / Math.hypot(g, v0); N[v * 3] = dx * g * l; N[v * 3 + 1] = v0 * l; N[v * 3 + 2] = dz * g * l; F[v * 4] = clamp01(0.22 + 0.05 * k + on * (0.1 + 0.6 * streaks(L - this.t * 9 + k, (w - 0.5) * (dx ? z1 - z0 : x1 - x0)))); F[v * 4 + 1] = 1; F[v * 4 + 2] = dx * (0.2 + on); F[v * 4 + 3] = dz * (0.2 + on); }
  }
}

// ── the wet line
/** A film on the stone between where the water stands and where it stood: dark and shining, ragged at the top, gone in DRY seconds (pounds.js). One mesh a section; only where there is masonry behind it. */
class Wet {
  constructor(P, pounds, mat) {
    this.P = P; this.last = NaN; this.runs = []; const solid = P.colliders.filter((c) => STONE.has(c.kind) && !c.tags.includes('dynamic')), stone = (x, y, z) => solid.some(({ aabb: { min, max } }) => x > min.x && x < max.x && y > min.y && y < max.y && z > min.z && z < max.z);
    const covered = (p, x, z) => [p.def.culvert, p.def.channel].some((r) => r && x > r[0] && x < r[2] && z > r[1] && z < r[3]);
    for (const p of pounds) for (const [r, sea] of [[p.def.box, 0], [p.def.channel, 1]]) {
      if (!r) continue; const [x0, z0, x1, z1] = r; for (const [ax, az, bx, bz, nx, nz] of [[x0, z1, x0, z0, 1, 0], [x1, z0, x1, z1, -1, 0], [x0, z0, x1, z0, 0, 1], [x1, z1, x0, z1, 0, -1]]) {
        if (sea && nz) continue; const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.8)); for (let i = 0; i < n; i++) { const at = (s) => [ax + (bx - ax) * s, az + (bz - az) * s], a = at(i / n), b = at((i + 1) / n), m = at((i + 0.5) / n), back = [m[0] - nx * 0.08, m[1] - nz * 0.08]; if (!sea && covered(p, ...back)) continue; let y0 = null; for (let y = p.def.low; y <= p.def.high + 0.41; y += 0.2) { const on = y <= p.def.high + 0.2 && stone(back[0], y, back[1]); if (on && y0 === null) y0 = y; if (!on && y0 !== null) { this.runs.push({ p, a, b, nx, nz, y0: y0 - 0.3, y1: y - 0.1, u: i * (L / n) }); y0 = null; } } }
      }
    }
    if (!this.runs.length) return; const n = this.runs.length * 6, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 4), index = []; this.runs.forEach((r, k) => { for (let j = 0; j < 3; j++) for (const [i, q] of [r.a, r.b].entries()) { const v = k * 6 + j * 2 + i; pos[v * 3] = q[0] + r.nx * 0.025; pos[v * 3 + 2] = q[1] + r.nz * 0.025; nor[v * 3] = r.nx; nor[v * 3 + 2] = r.nz; uv[v * 2] = r.u + i * 0.8; } const v = k * 6; index.push(v, v + 1, v + 3, v, v + 3, v + 2, v + 2, v + 3, v + 5, v + 2, v + 5, v + 4); });
    const g = new BufferGeometry(), at = (k, a, s) => { const b = new BufferAttribute(a, s).setUsage(DynamicDrawUsage); g.setAttribute(k, b); return b; }; this.pos = at('position', pos, 3); at('normal', nor, 3); this.uv = at('uv', uv, 2); this.col = at('color', col, 4); g.setIndex(index); g.boundingSphere = new Sphere(new Vector3(0, 5, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 6); const m = (this.mesh = new Mesh(g, mat)); m.name = `wet_${P.id}`; m.renderOrder = -1; P.object3D.add(m); this.pounds = pounds;
  }
  update() {
    if (!this.mesh) return; let key = 0; for (const p of this.pounds) key = key * 31 + p.level + p.wet * 7 + Math.round(p.damp * 60) * 3; if (key === this.last) return; this.last = key; const A = this.pos.array, U = this.uv.array, K = this.col.array; let any = false;
    this.runs.forEach(({ p, y0, y1 }, k) => { const lo = Math.min(y1, Math.max(y0, p.level - 0.05)), hi = Math.max(lo, Math.min(y1, p.wet + 0.12)), mid = Math.max(lo, hi - 0.35), damp = 0.25 + 0.75 * p.damp, wet = hi - lo > 0.2 ? Math.min(1, p.damp * 5) * damp : 0; if (wet) any = true; for (let i = 0; i < 6; i++) { const v = k * 6 + i, y = i < 2 ? lo : i < 4 ? mid : hi; A[v * 3 + 1] = y; U[v * 2 + 1] = y; K[v * 4 + 3] = i < 4 ? wet : 0; } });
    this.mesh.visible = any; if (any) this.pos.needsUpdate = this.uv.needsUpdate = this.col.needsUpdate = true;
  }
}
export function wetMaterial() {
  const m = new MeshStandardMaterial({ name: 'M_wet', color: 0x030506, roughness: 0.16, metalness: 0, transparent: true, opacity: 0.72, depthWrite: false, vertexColors: true, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFilm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFilm = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec2 vFilm; float fh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }`)
    .replace('#include <color_fragment>', `float film = vColor.a, run = 0.65 * fn(vec2(vFilm.x * 5.0, vFilm.y * 0.45)) + 0.35 * fn(vec2(vFilm.x * 13.0, vFilm.y * 1.1)); diffuseColor.a *= smoothstep(0.0, 0.55, film * (0.55 + 0.9 * run)) * film;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + 0.35 * run;'); };
  m.customProgramCacheKey = () => 'cutWet'; return m;
}
