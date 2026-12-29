// What moves on the Underwriter as far as one sees it: cells that stand, sag, hang in folds and fill, netting that drops, rip panels lit, dark and torn, streamers and wind gauges, ballast doors and blocks, gun blisters, the step at the side door,
// the wheel of the settling valve; and tail and nose, which are only looked at. It reads convoyArt.cells, gusts, ballast, blisters (src/convoy/air/ or src/stubs/air.js); nothing here is solid.
// Models: ship_<section>.glb (vehicle.js), ship_parts.glb, ship_tail.glb, ship_nose.glb.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshDepthMaterial, Object3D, Quaternion, RGBADepthPacking, Vector3 } from 'three';
import { clamp01, damp, noise1 } from '../core/math.js'; import { mergeStatic } from '../core/geometry.js'; import { getMaterial } from '../render/materials.js'; import { paletteMaterial, paletteSlot, palettize } from './palette.js'; import { BagMaterial, LAMP, bagVertex, shipGlobals } from './shipmat.js';
const TRAIN = 7, PARTS = 'convoy/ship_parts', ENDS = { tail: 'stern', nose: 'bow' }, WAX = 0xd4145a, _m = new Matrix4(), _v = new Vector3(), _w = new Vector3(), _q = new Quaternion(), _o = new Object3D(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), GONE = new Matrix4().makeScale(0, 0, 0);
/** Share of the open sky that gets to a thing that moves, by section: what is baked for the rest. */ const SKY = { stern: 0.32, keel: 0.05, back: 0.9, bow: 0.85 }, WATT = { stern: 190, keel: 200, back: 62, bow: 170 };
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); }, frac = (x) => x - Math.floor(x), rnd = (i, j) => frac(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453);
/** Light of the working lamps on a point of a section that looks along n: the bake of skit.py without its shadows. */
function lampAt(P, p, n) { let e = 0; for (const m of (P._shipLamps ??= P.markersOf('light'))) { const dx = m.pos.x - p.x, dy = m.pos.y - p.y, dz = m.pos.z - p.z, d2 = dx * dx + dy * dy + dz * dz + 0.2, c = (dx * n.x + dy * n.y + dz * n.z) / Math.sqrt(d2); if (c > 0) e += (WATT[P.id] * c) / (39.5 * d2); } return Math.sqrt(Math.min(1, (0.7 * (e / 0.5) ** 0.8) / LAMP)); }

// ── cells
/** Normals of an indexed mesh whose seams share a place. */
function normals(pos, index) {
  const n = pos.length / 3, key = new Map(), id = new Int32Array(n), sum = []; for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * 500)},${Math.round(pos[i * 3 + 1] * 500)},${Math.round(pos[i * 3 + 2] * 500)}`; let j = key.get(k); if (j === undefined) { j = sum.length; key.set(k, j); sum.push(new Vector3()); } id[i] = j; }
  const a = new Vector3(), b = new Vector3(), c = new Vector3(); for (let i = 0; i < index.length; i += 3) { a.fromArray(pos, index[i] * 3); b.fromArray(pos, index[i + 1] * 3).sub(a); c.fromArray(pos, index[i + 2] * 3).sub(a); b.cross(c); for (let k = 0; k < 3; k++) sum[id[index[i + k]]].add(b); }
  const out = new Float32Array(n * 3); for (const s of sum) s.normalize(); for (let i = 0; i < n; i++) sum[id[i]].toArray(out, i * 3); return out;
}
/** The envelope of a cell: a cushion that fills its box (or its drum), and the same cloth when the gas has gone: drawn up into folds, or lying in a heap. */
export function bagGeometry(def, seed = 1) {
  const [x0, y0, z0, x1, y1, z1] = def.box, h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], pos = [], uv = [], index = [], up = def.slack === 'up'; let step = 0.42;
  const quads = (s) => (def.round ? Math.ceil((2 * Math.PI * h[0]) / s) * (Math.ceil((2 * h[1]) / s) + Math.ceil(h[0] / s)) : [[0, 1], [1, 2], [2, 0]].reduce((n, [a, b]) => n + 2 * Math.ceil((2 * h[a]) / s) * Math.ceil((2 * h[b]) / s), 0)); while (quads(step) * 2 > 2900) step *= 1.06;
  const face = (nu, nv, f) => { const o = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, t] = f(i / nu, j / nv); pos.push(...p); uv.push(...t); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; index.push(a, b, e, a, e, d); } };
  if (def.round) { // a drum with soft edges
    const R = h[0], r = 0.55, n = Math.ceil((2 * Math.PI * R) / step / 4) * 4, m = Math.ceil((2 * h[1]) / step), k = Math.ceil(R / step), prof = (d, y) => { const qx = Math.max(0, d - (R - r)), qy = Math.max(0, y - (h[1] - r)), l = Math.hypot(qx, qy); return l > r ? [Math.min(d, R - r) + (qx / l) * r, Math.sign(y) * (Math.min(Math.abs(y), h[1] - r) + (qy / l) * r)] : [d, y]; };
    face(n, m, (u, v) => { const a = -u * Math.PI * 2, [d, y] = prof(R, (v * 2 - 1) * h[1]); return [[c[0] + Math.cos(a) * d, c[1] + y, c[2] + Math.sin(a) * d], [u * 2 * Math.PI * R, -v * 2 * h[1]]]; }); face(n, k, (u, v) => { const a = -u * Math.PI * 2, [d, y] = prof(R * (1 - v), h[1]); return [[c[0] + Math.cos(a) * d, c[1] + y, c[2] + Math.sin(a) * d], [Math.cos(a) * d, Math.sin(a) * d]]; });
  } else {
    const r = Math.min(def.kind === 'wall' && up ? 0.7 : 1.5, ...h.map((q) => q * 0.6)), soft = (p) => { const k = p.map((v, i) => Math.max(-(h[i] - r), Math.min(h[i] - r, v))), d = p.map((v, i) => v - k[i]), l = Math.hypot(...d); return k.map((v, i) => v + (l > r ? (d[i] / l) * r : d[i]) + c[i]); };
    for (const ax of [0, 1, 2]) for (const s of [-1, 1]) { const a = (ax + 1) % 3, b = (ax + 2) % 3, nu = Math.ceil((2 * h[a]) / step), nv = Math.ceil((2 * h[b]) / step); face(nu, nv, (u, v) => { const p = [0, 0, 0]; p[ax] = s * h[ax]; p[a] = (u * 2 - 1) * h[a] * s; p[b] = (v * 2 - 1) * h[b]; const w = [p[0] + c[0], p[1] + c[1], p[2] + c[2]]; return [soft(p), ax === 1 ? [w[0], w[2]] : ax === 0 ? [w[2] * s, -w[1]] : [w[0] * s, -w[1]]]; }); }
  }
  const slack = new Float32Array(pos.length), H = 2 * h[1], T = def.to; for (let i = 0; i < pos.length; i += 3) {
    let x = pos[i] - c[0], y = pos[i + 1] - y0, z = pos[i + 2] - c[2]; const l = Math.hypot(x / h[0], z / h[2]) || 1, a = Math.atan2(z / h[2], x / h[0]), per = a * (h[0] + h[2]) * 0.8, v = y / H;
    if (up) { // it draws itself up: pleats, deeper the lower, and the hem in swags
      const pleat = (0.5 + 0.5 * Math.cos(per * 5.2 + Math.sin(per * 1.7 + seed) * 1.6)) * (0.12 + 0.30 * (1 - v)), f = Math.max(0.2, 1 - (pleat / Math.min(h[0], h[2])) * Math.min(1, l * 1.2)); y = H - (H - y) * ((H - T) / H) + (1 - v) * 0.35 * (0.5 + 0.5 * Math.sin(per * 1.3 + seed)); x *= f; z *= f;
    } else { // it lies down: broad folds, a little wider than it stood
      const fold = 0.5 + 0.3 * Math.sin(x * 1.9 + Math.sin(z * 1.3 + seed) * 1.5) + 0.2 * Math.sin(z * 3.1 + x * 0.8 + seed * 2), low = Math.min(0.30, T * 0.3); y = y * (T / H) - smooth((v - 0.55) / 0.45) * low * fold; const w = def.round ? 1 + 0.07 * Math.sin(a * 9 + seed) * (1 - v) : 1; x *= w; z *= w;
    }
    slack[i] = x + c[0]; slack[i + 1] = y + y0; slack[i + 2] = z + c[2];
  }
  const g = new BufferGeometry(), F = (a, n) => new BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(normals(pos, index), 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('aSlack', F(slack, 3)); g.setAttribute('aSlackN', F(normals(slack, index), 3)); g.setIndex(index); g.computeBoundingSphere(); g.boundingSphere.radius += 1; return g;
}
const mask = (g, P, sky, a = 1) => { const p = g.attributes.position, n = g.attributes.normal, M = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); _w.fromBufferAttribute(n, i); M[i * 4] = Math.sqrt(sky * (0.72 + 0.28 * _w.y)); M[i * 4 + 2] = P ? lampAt(P, _v, _w) : 0; M[i * 4 + 3] = a; } g.setAttribute('masks', new BufferAttribute(M, 4)); return g; };

/** Streamers of a section: ribbons of cloth, worked out here because there are few of them. */
const SEG = 12, LEN = 2.3;
class Streamers {
  constructor(P) {
    this.P = P; this.list = P.markersOf('streamer').map((m, i) => ({ pos: m.pos.clone(), k: 0.1, a: Math.PI / 2, seed: i * 7.3, lanes: P.def.gusts.filter((g) => m.pos.z > g.rect[1] - 1.3 && m.pos.z < g.rect[3] + 1.3).map((g) => g.id) })); if (!this.list.length) return;
    const n = this.list.length * (SEG + 1) * 4, g = (this.g = new BufferGeometry()), ix = [], slots = [paletteSlot(getMaterial('M_a_wax')), paletteSlot(getMaterial('M_a_ivory'))], masks = new Float32Array(n * 4), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let v = 0;
    for (const s of this.list) for (const side of [0, 1]) for (let i = 0; i <= SEG; i++) for (const e of [0, 1]) { const o = v; masks.set([Math.sqrt(SKY[P.id]), 0, lampAt(P, s.pos, { x: 0, y: -0.7, z: 0.7 }) * 0.8, slots[(i >> 1) % 2]], o * 4); nor[o * 3 + 1] = side ? -1 : 1; uv[o * 2] = i * 0.2; uv[o * 2 + 1] = e * 0.2; if (i < SEG && e) { const a = o - 1, b = o, c = o + 1, d = o + 2; side ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); } v++; }
    g.setAttribute('position', (this.p = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('masks', new BufferAttribute(masks, 4)); g.setIndex(ix); this.mesh = new Mesh(g, paletteMaterial('metal')); this.mesh.name = 'streamers'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; P.object3D.add(this.mesh);
  }
  update(dt, t, gusts) {
    if (!this.mesh) return; const A = this.p.array; let o = 0;
    for (const s of this.list) {
      let want = 0.16, dir = Math.PI / 2 /* with the wind, towards +z */; for (const id of s.lanes) { const g = gusts?.get?.(this.P.id, id); if (!g || g.state === 'still') continue; const k = g.state === 'blow' ? 1 : 0.55 + 0.3 * clamp01(1 - g.t / 1.4); if (k > want) { want = k; dir = Math.atan2(g.def.dir[1], g.def.dir[0]); } }
      s.k = damp(s.k, want, want > s.k ? 5 : 1.6, dt); let da = dir - s.a; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI; s.a += da * (1 - Math.exp(-(1 + 6 * s.k) * dt)); s.level = s.k;
      const k = s.k, T = t * (1.6 + 9 * k) + s.seed, cx = Math.cos(s.a), cz = Math.sin(s.a), d = LEN / SEG; for (const side of [0, 1]) { let x = 0, y = 0, z = 0; for (let i = 0; i <= SEG; i++) { const u = i / SEG, tilt = -1.45 * (1 - k) ** 1.4 * (1 - 0.25 * u) + Math.sin(T - u * 7) * (0.05 + 0.22 * k) * u, sway = Math.sin(T * 0.83 - u * 5.5 + 1.1) * (0.10 + 0.28 * k) * u, w = 0.13 * (1 - 0.45 * u), roll = Math.sin(T * 0.6 - u * 4) * 0.7 * u; if (i) { const c = Math.cos(tilt) * d; x += cx * c - cz * sway * d; z += cz * c + cx * sway * d; y += Math.sin(tilt) * d; }
        for (const e of [-1, 1]) { const q = e * w, sx = -cz * Math.sin(roll), sz = cx * Math.sin(roll); A[o++] = s.pos.x + x + sx * q; A[o++] = s.pos.y + y + q * Math.cos(roll); A[o++] = s.pos.z + z + sz * q; } } }
    } this.p.needsUpdate = true;
  }
}

export class ShipArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) { this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.lamps = lamps; this.api = api; this.t = 0; this.bags = []; this.panels = []; this.streamers = []; this.needles = []; this.blisters = []; this.ends = []; this.blocks = []; ctx.assets.loadModel(PARTS); for (const n in ENDS) ctx.assets.loadModel(`convoy/ship_${n}`); }
  build() {
    const { ctx } = this, api = this.api(), scene = ctx.assets.scene(PARTS), kit = (this.kit = {}); if (scene) { palettize(scene); scene.updateMatrixWorld(true); for (const o of [...scene.children[0]?.isMesh || scene.children.length > 1 ? scene.children : scene.children[0]?.children ?? []]) { const g = new Group(); g.add(o); o.position.set(0, 0, 0); mergeStatic(g); kit[o.name] = g.children.filter((m) => m.isMesh); } }
    /** A part in the light of its section; what hangs outside on the hull has all the sky. */ const lit = (name, P, at, open = Math.abs(at.x) > 17 || at.y < -5) => (kit[name] ?? []).map((m) => { const g = m.geometry.clone(), M = g.attributes.masks.clone(), sky = Math.round(Math.sqrt(open ? 0.8 : SKY[P.id]) * 255), l = Math.round(lampAt(P, at, { x: 0, y: 0.6, z: 0.8 }) * 255); if (!/glow/.test(m.material.name)) for (let i = 0; i < M.count; i++) { M.array[i * 4] = sky; M.array[i * 4 + 2] = l; } g.setAttribute('masks', M); return [g, m.material]; });
    this.copy = (name, P, at) => { const g = new Group(); g.name = name; for (const [geo, mat] of lit(name, P, at)) { const m = new Mesh(geo, mat); m.castShadow = P.id !== 'keel' && !/glow|decal/.test(mat.name); m.receiveShadow = true; g.add(m); } return g; };
    const many = (name, P, count, at) => lit(name, P, at).map(([geo, mat]) => { const m = new InstancedMesh(geo, mat, count); m.name = `ship:${name}`; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.instanceMatrix.setUsage(DynamicDrawUsage); for (let i = 0; i < count; i++) m.setMatrixAt(i, GONE); P.object3D.add(m); return m; });
    for (const a of this.arts) {
      const P = a.platform; let seed = 1; P.object3D.updateMatrixWorld(true);
      // Cells one can see from outside themselves.
      for (const d of P.def.cells) if (d.box) { const mat = new BagMaterial(), m = new Mesh(mask(bagGeometry(d, seed++), P, SKY[P.id]), mat); m.name = `bag:${d.id}`; m.receiveShadow = true; m.castShadow = P.id === 'back' || P.id === 'bow'; if (m.castShadow) { const z = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); z.onBeforeCompile = (s) => bagVertex(s, mat.uCell); z.customProgramCacheKey = () => 'shipBagDepth'; m.customDepthMaterial = z; } P.object3D.add(m); this.bags.push({ P, id: d.id, m, u: mat.uCell.value, seed, flap: 0 }); if (d.net) this.net = this._net(P, P.collider(d.net), d.id); }
      // Rip panels.
      const at = P.markersOf('plate').map((m) => { _o.position.copy(m.pos); _o.quaternion.setFromAxisAngle(Y, m.ry); _o.scale.setScalar(1); _o.updateMatrix(); return { m, matrix: _o.matrix.clone() }; }), mid = at[0]?.m.pos ?? _v.set(0, 2, 0);
      if (at.length) { const set = { P, kinds: {}, rows: at.map(({ m, matrix }, i) => { const node = new Object3D(); node.position.copy(m.pos).addScaledVector(_v.set(-Math.sin(m.ry), 0, -Math.cos(m.ry)), 0.16); P.object3D.add(node); node.updateWorldMatrix(true, false); return { i, name: m.name, cell: m.cell ?? m.def?.cell, matrix, state: '', lamp: this.lamps.add({ platform: P, node, name: `ship_${m.name}`, color: 'amber', size: 1.0, intensity: 0.42 }) }; }) }; for (const k of ['frame', 'lit', 'dark', 'torn']) set.kinds[k] = many(`panel_${k}`, P, at.length, mid); for (const r of set.rows) for (const m of set.kinds.frame) m.setMatrixAt(r.i, r.matrix); this.panels.push(set); }
      const st = new Streamers(P); if (st.mesh) this.streamers.push(st);
      for (const m of P.markersOf('gauge')) { const g = this.copy('gauge', P, m.pos), n = this.copy('needle', P, m.pos); g.position.copy(m.pos); g.quaternion.setFromAxisAngle(Y, Math.PI); /* all of them look back at whoever comes up the walk; the marker of the first one looks out over the side */ g.add(n); P.object3D.add(g); this.needles.push({ P, n }); }
      for (const d of P.def.blisters) this._blister(P, d);
      const near = (n) => { const o = a.node(n); return o ? { o, q: o.quaternion.clone(), a: 0 } : null; }; if (P.id === 'keel') this.step = near('JOINT_step'); if (P.id === 'bow') this.wheel = near('JOINT_settle');
    }
    // Ballast: eight leaves, four blocks at most in the air at once.
    const back = ctx.convoy.get('back'), bays = back ? back.markersOf('ballast') : []; if (bays.length && kit.bay_l) { this.bays = bays.map((m) => { const node = new Object3D(); node.position.copy(m.pos).y -= 0.4; back.object3D.add(node); node.updateWorldMatrix(true, false); return { id: m.name, pos: m.pos, open: -1, lamp: this.lamps.add({ platform: back, node, name: `ship_${m.name}`, color: WAX, size: 3.2, intensity: 1.1 }) }; }); this.leaves = { l: many('bay_l', back, bays.length, bays[0].pos), r: many('bay_r', back, bays.length, bays[0].pos) }; }
    if (kit.block) for (let i = 0; i < 6; i++) { const g = new Group(); g.name = 'ship:block'; for (const m of kit.block) { const c = new Mesh(m.geometry, m.material); c.castShadow = false; c.receiveShadow = true; g.add(c); } g.visible = false; ctx.scene.add(g); this.blocks.push(g); }
    for (const n in ENDS) this._end(n, ctx.convoy.get(ENDS[n]));
    this.update(0);
  }
  /** The netting under a cell, rolled up at the top until it drops. */
  _net(P, c, cell) {
    const nu = 6, nv = 14, [z0, y0, z1, y1] = c.def.run, w = c.def.s[0], g = new BufferGeometry(), n = (nu + 1) * (nv + 1), uv = new Float32Array(n * 2), ix = [], L = Math.hypot(z1 - z0, y1 - y0); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const o = j * (nu + 1) + i; uv[o * 2] = (i / nu) * w; uv[o * 2 + 1] = (j / nv) * L; if (i < nu && j < nv) ix.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(ix); const N = { P, cell, c, g, nu, nv, w, z0, y0, z1, y1, x: c.center.x, k: -1 }; this._lay(N, 1); g.computeVertexNormals(); mask(g, P, SKY[P.id]); N.m = new Mesh(g, getMaterial('M_a_net')); N.m.name = `net:${cell}`; N.m.frustumCulled = false; P.object3D.add(N.m); this._lay(N, 0); return N;
  }
  _lay(N, k) { if (Math.abs(k - N.k) < 1e-3) return; N.k = k; const A = N.g.attributes.position, d = 0.10 + 0.90 * k; for (let j = 0; j <= N.nv; j++) for (let i = 0; i <= N.nu; i++) { const v = j / N.nv, u = i / N.nu, s = v * d, y = N.y1 + (N.y0 - N.y1) * s, z = N.z1 + (N.z0 - N.z1) * s; A.setXYZ(j * (N.nu + 1) + i, N.x + (u - 0.5) * N.w, y - 0.05 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * k + (1 - k) * 0.12 * Math.sin(v * 25 + u * 3), z + (1 - k) * 0.10 * Math.cos(v * 25)); } A.needsUpdate = true; }
  _blister(P, d) {
    const at = _v.set(...d.at).clone(), g = new Group(), part = (n) => { const o = this.copy(n, P, at); g.add(o); return o; }, b = { P, id: d.id, home: d.side > 0 ? -Math.PI / 2 : Math.PI / 2, g, up: part('blister_leaf_u'), down: part('blister_leaf_d'), collar: part('blister_collar'), wreck: part('blister_wreck'), gun: this.copy('blister_gun', P, at), open: 0 }; g.name = `blister:${d.id}`; g.position.copy(at); g.rotation.y = b.home; b.gun.position.copy(at); b.gun.rotation.order = 'YXZ'; P.object3D.add(g, b.gun);
    const node = new Object3D(); node.position.copy(at); node.position.x += d.side * 1.5; P.object3D.add(node); node.updateWorldMatrix(true, false); b.lamp = this.lamps.add({ platform: P, node, name: `ship_${d.id}`, color: WAX, size: 3.0, intensity: 1.2 }); this.blisters.push(b);
  }
  _end(name, P) {
    const scene = this.ctx.assets.scene(`convoy/ship_${name}`); if (!scene || !P) return; palettize(scene); const g = new Group(); g.name = `ship:${name}`; g.add(scene); P.object3D.add(g); P.object3D.updateMatrixWorld(true); const joints = []; scene.traverse((o) => { if (o.isMesh || /__mesh/.test(o.name)) return; if (o.name.startsWith('JOINT_')) joints.push(o); else if (o.name.startsWith('LIGHT_')) this.lamps.add({ platform: P, node: o, ...o.userData, name: `ship_${o.name.slice(6)}` }); });
    for (const o of joints) { g.attach(o); mergeStatic(o); } const keep = new Set(joints); mergeStatic(g, { skip: (o) => keep.has(o) }); g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); this.ends.push({ P, g, name, joints });
  }

  update(dt) {
    const on = this.ctx.convoy.train === TRAIN; if (!on) { if (this.was) { this.was = false; for (const b of this.blocks) b.visible = false; } if (dt > 0) return; } this.was = on; const A = this.api(); if (!A?.cells || !this.kit) return; const t = (this.t += dt); shipGlobals.uShipWind.value.x = t % 3600;
    this._cells(A, dt, t); this._panels(A); for (const s of this.streamers) if (s.P.object3D.visible || dt === 0) s.update(dt, t, A.gusts); for (const n of this.needles) n.n.rotation.z = ((120 - 240 * clamp01(A.gusts.gauge(n.P.id))) * Math.PI) / 180;
    this._guns(A, dt); this._ballast(A, dt); this._doors(A, dt); this._lampsInWind(A, t);
    const cam = this.ctx.camera.position, keel = Math.abs(cam.x) < 15.1 && cam.y > 397 && cam.y < 413 && cam.z < 56 && cam.z > -16; for (const e of this.ends) { e.g.visible = !(keel && e.name === 'nose'); for (const j of e.joints) { const w = noise1(t * 0.13, j.name.length) * 0.09; if (j.name === 'JOINT_rudder') j.rotation.y = w; else j.rotation.x = w * 0.7; } }
  }
  _cells(A, dt, t) {
    for (const b of this.bags) { const c = A.cells.get(b.P.id, b.id), a = (b.art ??= this.arts.find((q) => q.platform === b.P)); b.m.visible = a.root.visible && a.full !== false; /* vehicle.js knows what can be seen from here */ if (!c) continue; b.u.x = smooth(c.fill); b.u.y = t + b.seed * 3; b.u.z = c.state === 'warn' ? 2.5 : 1; b.flap = damp(b.flap, c.state === 'venting' ? 1 : c.state === 'filling' ? 0.45 : 0, 7, dt); b.u.w = b.flap; }
    const N = this.net; if (N) { const c = A.cells.get(N.P.id, N.cell), want = c && c.fill < 0.12 ? 1 : 0; N.drop = dt > 0 ? damp(N.drop ?? 0, want, want ? 7 : 5, dt) : N.drop ?? 0; if (N.c.enabled && N.drop > 0.97) N.drop = 1; if (!want && N.drop < 0.02) N.drop = 0; this._lay(N, N.drop); }
  }
  _panels(A) {
    for (const s of this.panels) { let dirty = false; const near = (s.art ??= this.arts.find((q) => q.platform === s.P)).root.visible; for (const k in s.kinds) for (const m of s.kinds[k]) m.visible = near; for (const r of s.rows) { const c = A.cells.get(s.P.id, r.cell); if (!c) continue; const i = c.def.panels.indexOf(r.name), gone = c.panels?.[i]?.alive === false || c.state === 'venting' || c.state === 'slack' || c.state === 'filling', state = gone ? 'torn' : c.locked || (c.state === 'warn' && frac(this.t * 9) > 0.5) ? 'dark' : 'lit'; r.lamp.on = state === 'lit' && s.P.object3D.visible; if (state === r.state) continue; r.state = state; dirty = true; for (const k of ['lit', 'dark', 'torn']) for (const m of s.kinds[k]) m.setMatrixAt(r.i, k === state ? r.matrix : GONE); } if (dirty) for (const k in s.kinds) for (const m of s.kinds[k]) m.instanceMatrix.needsUpdate = true; }
  }
  _guns(A, dt) {
    for (const b of this.blisters) { const q = A.blisters?.get?.(b.id); if (!q) continue; const dead = !q.alive, shown = q.open ?? (q.state === 'open' || q.state === 'firing' ? 1 : 0); b.open = dt > 0 && q.open === undefined ? damp(b.open, shown, 8, dt) : shown; const o = smooth(b.open); b.up.visible = b.down.visible = b.gun.visible = !dead; b.wreck.visible = dead; b.lamp.on = !dead && b.open > 0.3; if (dead) continue;
      b.up.rotation.x = o * 1.35; b.down.rotation.x = -o * 1.35; const yaw = q.yaw ?? b.home, pitch = q.pitch ?? 0, back = 0.55 * (1 - o) + 0.12 * (q.kick ?? 0); b.gun.rotation.set(pitch * o, b.home + (yaw - b.home) * o, 0); const p = b.g.position; b.gun.position.set(p.x + Math.sin(b.gun.rotation.y) * back, p.y, p.z + Math.cos(b.gun.rotation.y) * back); }
  }
  _ballast(A, dt) {
    const L = A.ballast?.blocks ?? []; if (this.bays) { let dirty = false; this.bays.forEach((b, i) => { const q = A.ballast?.bays.find((x) => x.id === b.id), due = L.some((k) => k.bay === b.id && k.v < 9), want = q?.open ?? (due ? 1 : 0), open = q?.open !== undefined || dt === 0 ? want : damp(Math.max(0, b.open), want, 6, dt); b.lamp.on = open > 0.03; if (Math.abs(open - b.open) < 1e-3) return; b.open = open; dirty = true; for (const [k, g] of [['l', -1], ['r', 1]]) { _o.position.set(b.pos.x + g * 1.25, b.pos.y - 0.08, b.pos.z); _o.quaternion.setFromAxisAngle(Z, g * smooth(open) * 1.75); _o.scale.setScalar(1); _o.updateMatrix(); for (const m of this.leaves[k]) m.setMatrixAt(i, _o.matrix); } }); if (dirty) for (const k in this.leaves) for (const m of this.leaves[k]) m.instanceMatrix.needsUpdate = true; }
    this.blocks.forEach((g, i) => { const q = L[i]; g.visible = !!q && !q.gone; if (!g.visible) return; const hang = Math.max(0, q.t ?? 0) > 0; g.position.copy(q.pos); g.position.y += 0.85 + (hang ? 0.9 : 0.9 * Math.max(0, 1 - q.v * 0.3)); const a = Math.max(0, q.v) ** 2 / 40; g.rotation.set((q.spin?.x ?? 0.35) * a * 0.12, (q.spin?.y ?? (typeof q.spin === 'number' ? q.spin : 0.6)) * a * 0.12, (q.spin?.z ?? 0.2) * a * 0.12); });
  }
  _doors(A, dt) {
    const s = this.step; if (s) { const open = !!A.isOpen?.('keel', 'side_door'); s.a = dt > 0 ? damp(s.a, open ? 1 : 0, 4, dt) : open ? 1 : 0; s.o.quaternion.copy(s.q).multiply(_q.setFromAxisAngle(Z, -1.62 * (1 - smooth(s.a)))); }
    const w = this.wheel; if (w) { w.a = A.settle?.pulled ? Math.min(1, w.a + dt / 4) : 0; w.o.quaternion.copy(w.q).multiply(_q.setFromAxisAngle(Z, -smooth(w.a) * Math.PI * 5)); }
  }
  /** The lamps on the rails shake in a gust. */
  _lampsInWind(A, t) { const P = this.ctx.convoy.get('back'); this.wind ??= this.lamps.list.filter((l) => l.platform === P && /^lamp_/.test(l.name ?? '')).map((l) => ({ l, k: l.intensity, z: l.local.z - P.position.z })); if (!P?.object3D.visible) return; const g = A.gusts.gauge('back'); for (const w of this.wind) w.l.intensity = w.k * (1 + (0.06 + 0.35 * Math.max(0, g - 0.3)) * noise1(t * 7, w.z)); }
  reset() { this.t = 0; for (const b of this.bags) b.flap = 0; if (this.net) this.net.drop = 0; for (const b of this.blisters) b.open = 0; for (const b of this.blocks) b.visible = false; for (const s of this.streamers) for (const r of s.list) { r.k = 0.1; r.a = Math.PI / 2; } if (this.step) this.step.a = 0; if (this.wheel) this.wheel.a = 0; if (this.kit) this.update(0); }
}
