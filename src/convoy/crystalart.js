// Crystal: what the current leaves behind (part ten). The pillars of salt on the pan fields, which keep the outline of what they were; the crust along pans that have been live; Basin Nine under crystal for the opening and its going for the ending (`crust`), and the town in the rain (`rainfall`, which stationart.js hands out).
// It only looks: pillars are src/convoy/current/'s (convoyArt.pans.pillars, pillar:*), and what is solid of one is its collider. Models: crystal.glb (tools/blender/crystal/), material: ctx.render.crystal. Handoff: docs/handoff/crystalart.md.
//
// Everything is made of pieces: a cube of salt, or a stair of them. A piece grows out of its own middle when its time has come and, in a pillar, falls by itself. That is done here and not in a shader, so that the one material of the renderer serves it all; only what moves is written.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Sphere, Vector3 } from 'three';
import { TD } from '../world/layout.js'; import { mergeStatic } from '../core/geometry.js'; import { defineMaterial, sharedTexture, wearGlobals } from '../render/materials.js'; import { palettize } from './palette.js';

const TRAIN = 10, TOWN = 4, MODEL = 'convoy/crystal', /** Seconds: a pillar grows, starts to loosen before its end, falls and is gone. */ GROW = 0.62, LOOSE = 2.2, FALL = 1.7, /** Pillars that may be falling while all others stand. */ SPARE = 3, _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _v = new Vector3(), _w = new Vector3();
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** It comes a little too far and settles. */ const pop = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2);
/** What the crystal looks like where there is no renderer. */ defineMaterial('M_cr_salt', { paint: 0xdfe8f6, rough: 0.2, normal: 0.1, wear: 0, rust: 0, grime: 0, dust: 0 });
const material = (ctx) => ctx.render?.crystal?.material?.({}) ?? new MeshStandardMaterial({ name: 'M_crystal', color: 0xcfdcf4, roughness: 0.2, flatShading: true });

/** The pieces of a node of crystal.glb, as plain arrays in its own frame, one piece after the other: {n, verts, pos, nor, index, first (n + 1: first vertex of each), mid, at (when it comes, 0..1)}. */
export function piecesOf(node) {
  const mesh = node?.isMesh ? node : node?.getObjectByProperty?.('isMesh', true); if (!mesh) return null; node.updateWorldMatrix(true, true); _m.copy(node.matrixWorld).invert().multiply(mesh.matrixWorld); const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, count = P.count, order = Array.from({ length: count }, (_, i) => i), id = order.map((i) => Math.floor(U.getX(i) * 8192)); order.sort((a, b) => id[a] - id[b] || a - b);
  const to = new Uint32Array(count), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), first = [], at = []; let last = -1; order.forEach((o, i) => { to[o] = i; _v.fromBufferAttribute(P, o).applyMatrix4(_m).toArray(pos, i * 3); _v.fromBufferAttribute(N, o).transformDirection(_m).toArray(nor, i * 3); if (id[o] !== last) { last = id[o]; first.push(i); at.push(1 - U.getY(o)); } }); first.push(count);
  const n = at.length, mid = new Float32Array(n * 3), index = Uint32Array.from(g.index.array, (i) => to[i]); for (let p = 0; p < n; p++) for (let c = 0; c < 3; c++) { let lo = Infinity, hi = -Infinity; for (let i = first[p]; i < first[p + 1]; i++) { const x = pos[i * 3 + c]; if (x < lo) lo = x; if (x > hi) hi = x; } mid[p * 3 + c] = (lo + hi) / 2; } return { n, verts: count, pos, nor, index, first, mid, at };
}
/** uv in metres by the way a face looks, for materials that want one. */ const lay = (pos, nor, uv, i) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], a = Math.abs(nor[i * 3]), b = Math.abs(nor[i * 3 + 1]), c = Math.abs(nor[i * 3 + 2]); uv[i * 2] = a > b && a > c ? z : x; uv[i * 2 + 1] = b >= a && b >= c ? z : y; };
function geometry(pos, nor, uv, live, index) { const g = new BufferGeometry(), add = (n, a, s, norm) => { const b = new BufferAttribute(a, s, norm); g.setAttribute(n, b); return b; }; add('position', pos, 3).setUsage(DynamicDrawUsage); add('normal', nor, 3); add('uv', uv, 2); add('masks', new Uint8Array((pos.length / 3) * 4).fill(255).map((v, i) => (i % 4 === 1 || i % 4 === 2 ? 0 : 255)), 4, true); /* 0..1: how much of the blue is still in it (render/crystal.js). */ add('glow', live, 1, true); g.setIndex(new BufferAttribute(index, 1)); return g; }
/** Send only what has changed. */ const send = (a, from, to) => { if (to <= from) return; a.addUpdateRange(from * a.itemSize, (to - from) * a.itemSize); a.needsUpdate = true; };

/** Many pieces in one mesh that grow in place, in groups with a level of their own. parts: [{P: pieces, matrix, group, at (added to that of the piece), scale}] in the order of their groups. */
export class Growth {
  constructor(parts, mat, name) {
    let nv = 0, ni = 0, np = 0; for (const { P } of parts) { nv += P.verts; ni += P.index.length; np += P.n; } const pos = (this.rest = new Float32Array(nv * 3)), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); this.first = new Uint32Array(np + 1); this.mid = new Float32Array(np * 3); this.at = new Float32Array(np); this.k = new Float32Array(np); /** group -> [first piece, after the last]. */ this.groups = new Map(); let v = 0, i = 0, p = 0;
    for (const { P, matrix, group = 0, at = 0, span = 1 } of parts) {
      for (let a = 0; a < P.verts; a++) { _v.fromArray(P.pos, a * 3); _w.fromArray(P.nor, a * 3); if (matrix) { _v.applyMatrix4(matrix); _w.transformDirection(matrix); } _v.toArray(pos, (v + a) * 3); _w.toArray(nor, (v + a) * 3); lay(pos, nor, uv, v + a); } for (const x of P.index) index[i++] = x + v;
      const G = this.groups.get(group) ?? [p, p]; for (let a = 0; a < P.n; a++, p++) { this.first[p] = P.first[a] + v; _v.fromArray(P.mid, a * 3); if (matrix) _v.applyMatrix4(matrix); _v.toArray(this.mid, p * 3); this.at[p] = clamp01(at + P.at[a] * span); } G[1] = p; this.groups.set(group, G); v += P.verts;
    }
    this.first[np] = nv; const g = geometry(pos.slice(), nor, uv, new Uint8Array(nv).fill(255), index); g.computeBoundingSphere(); g.computeBoundingBox(); this.mesh = new Mesh(g, mat); this.mesh.name = name; this.mesh.castShadow = this.mesh.receiveShadow = true; for (const id of this.groups.keys()) this.show(0, id, true);
  }
  /** v 0..1: so much of a group has grown. Pieces swell over the last `W` of it. */
  show(v, group = 0, all = false) {
    const G = this.groups.get(group); if (!G) return; const W = 0.16, A = this.mesh.geometry.attributes.position, out = A.array, { rest, mid, first, at, k } = this; let lo = -1, hi = 0;
    for (let p = G[0]; p < G[1]; p++) { const s = pop(clamp01((v * (1 + W) - at[p]) / W)); if (s === k[p] && !all) continue; k[p] = s; const x = mid[p * 3], y = mid[p * 3 + 1], z = mid[p * 3 + 2]; for (let i = first[p] * 3; i < first[p + 1] * 3; i += 3) { out[i] = x + (rest[i] - x) * s; out[i + 1] = y + (rest[i + 1] - y) * s; out[i + 2] = z + (rest[i + 2] - z) * s; } if (lo < 0) lo = first[p]; hi = first[p + 1]; }
    if (lo >= 0) send(A, lo, hi);
  }
}

// ── Pillars of salt ─────────────────────────────────────────────────────────────────────────────
/** What stands for a type nobody has made a figure of. `light` and `heavy` are what script and boss may say; anything else that is no robot ('fix', 'none', ...) is a stand of crystal with no outline. */ const STANDS = { light: 'drudge', heavy: 'bulwark' };
/** All pillars of one section in one mesh. Each has a slot of its own in it, written while it grows, loosens or falls. */
class Pillars {
  constructor(P, figures, mat) {
    this.platform = P; this.figures = figures; const all = [...figures.values()].flat(), max = (this.max = Math.max(...all.map((f) => f.verts))), tri = (this.tri = Math.max(...all.map((f) => f.index.length))), n = P.colliders.filter((c) => c.kind === 'pillar' && /^pillar_\d+$/.test(c.name)).length + SPARE; this.slots = Array.from({ length: n }, (_, i) => ({ i, state: 'free', t: 0, fig: null, pos: new Float32Array(max * 3), nor: new Float32Array(max * 3), mid: null, key: null }));
    const g = geometry(new Float32Array(n * max * 3), new Float32Array(n * max * 3), new Float32Array(n * max * 2), new Uint8Array(n * max), n * max > 65535 ? new Uint32Array(n * tri) : new Uint16Array(n * tri)); g.attributes.normal.setUsage(DynamicDrawUsage); g.boundingSphere = new Sphere(new Vector3(0, 1, 0), Math.hypot(P.size[0], P.size[2]) / 2 + 3); this.mesh = new Mesh(g, mat); this.mesh.name = 'pillars'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; P.object3D.add(this.mesh);
  }
  /** key: its collider; at: where it stands, in the section. Returns the slot. */
  stand(key, at, what, yaw, seed) {
    const list = this.figures.get(what) ?? this.figures.get(STANDS[what]) ?? this.figures.get('none'), f = list[Math.floor(hash(seed) * list.length) % list.length], s = this.slots.find((q) => q.state === 'free') ?? this.slots.filter((q) => q.state === 'fall').sort((a, b) => b.t - a.t)[0] ?? this.slots[0]; Object.assign(s, { state: 'grow', t: 0, fig: f, key, what, seed, x: at.x, y: at.y, z: at.z, live: 1, mid: new Float32Array(f.n * 3) });
    const c = Math.cos(yaw), d = Math.sin(yaw), g = this.mesh.geometry, uv = g.attributes.uv.array, o = s.i * this.max, I = g.index.array, io = s.i * this.tri, put = (from, to, i, m) => { const x = from[i], z = from[i + 2]; to[i] = c * x + d * z + (m ? at.x : 0); to[i + 1] = from[i + 1] + (m ? at.y : 0); to[i + 2] = -d * x + c * z + (m ? at.z : 0); };
    for (let i = 0; i < f.verts * 3; i += 3) { put(f.pos, s.pos, i, true); put(f.nor, s.nor, i, false); } for (let i = 0; i < f.n * 3; i += 3) put(f.mid, s.mid, i, true); for (let i = 0; i < f.verts; i++) { const u = [0, 0]; lay(s.pos, s.nor, u, i); uv[(o + i) * 2] = u[0]; uv[(o + i) * 2 + 1] = u[1]; } for (let i = 0; i < this.tri; i++) I[io + i] = i < f.index.length ? f.index[i] + o : o;
    g.attributes.normal.array.set(s.nor.subarray(0, f.verts * 3), o * 3); send(g.attributes.normal, o, o + f.verts); send(g.attributes.uv, o, o + f.verts); g.index.addUpdateRange(io, this.tri); g.index.needsUpdate = true; this._live(s, 1); this._grow(s, 0); this._count(); return s;
  }
  _count() { let top = -1; for (const s of this.slots) if (s.state !== 'free') top = s.i; this.mesh.visible = top >= 0; this.mesh.geometry.setDrawRange(0, (top + 1) * this.tri); }
  _live(s, v) { s.live = v; const a = this.mesh.geometry.attributes.glow, o = s.i * this.max; a.array.fill(Math.round(v * 255), o, o + s.fig.verts); send(a, o, o + s.fig.verts); }
  /** Every piece moved by f(p, out: {x, y, z shift, s scale, q turn or null}). */
  _write(s, f, turns) {
    const { fig, pos, nor, mid } = s, A = this.mesh.geometry.attributes, out = A.position.array, on = A.normal.array, o = s.i * this.max * 3, M = { x: 0, y: 0, z: 0, s: 1, q: null }; for (let p = 0; p < fig.n; p++) { M.x = M.y = M.z = 0; M.s = 1; M.q = null; f(p, M); const x = mid[p * 3], y = mid[p * 3 + 1], z = mid[p * 3 + 2]; for (let i = fig.first[p] * 3; i < fig.first[p + 1] * 3; i += 3) { _v.set((pos[i] - x) * M.s, (pos[i + 1] - y) * M.s, (pos[i + 2] - z) * M.s); if (M.q) _v.applyQuaternion(M.q); out[o + i] = x + M.x + _v.x; out[o + i + 1] = y + M.y + _v.y; out[o + i + 2] = z + M.z + _v.z; if (turns) { _v.fromArray(nor, i); if (M.q) _v.applyQuaternion(M.q); _v.toArray(on, o + i); } } }
    send(A.position, s.i * this.max, s.i * this.max + fig.verts); if (turns) send(A.normal, s.i * this.max, s.i * this.max + fig.verts);
  }
  /** From the floor up, in GROW seconds. */ _grow(s, t) { const { at } = s.fig; this._write(s, (p, M) => { M.s = pop(clamp01(((t / GROW) * 1.3 - at[p]) / 0.3)); }); }
  /** v 0..1: it comes loose: every piece a finger's breadth from its place. */ _loosen(s, v) { const k = s.seed; this._write(s, (p, M) => { M.x = (hash(p + k) - 0.5) * 0.034 * v; M.z = (hash(p * 1.7 + k) - 0.5) * 0.034 * v; M.y = -hash(p * 2.3 + k) * 0.014 * v; }); }
  /** Each piece for itself, the crown first: down, a short hop on the floor, and then it is only salt. */
  _tumble(s, t) {
    const { fig, mid } = s, k = s.seed, floor = s.y; this._write(s, (p, M) => {
      const h0 = mid[p * 3 + 1] - floor, u = t - (1 - fig.at[p]) * 0.34 - hash(p * 3.1 + k) * 0.12; if (u <= 0) { M.x = (hash(p + k) - 0.5) * 0.034; M.z = (hash(p * 1.7 + k) - 0.5) * 0.034; return; } const rest = 0.03, vy = 0.5 * hash(p * 5.3 + k), g = 9.8, land = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, h0 - rest))) / g, a = Math.atan2(mid[p * 3 + 2] - s.z, mid[p * 3] - s.x) + (hash(p * 7.7 + k) - 0.5) * 1.2, v = 0.35 + 1.0 * hash(p * 9.1 + k), f = Math.min(u, land), w = u - land, out = v * f + (w > 0 ? 0.35 * v * (1 - Math.exp(-4 * w)) : 0);
      M.x = Math.cos(a) * out; M.z = Math.sin(a) * out; M.y = w <= 0 ? vy * f - 0.5 * g * f * f : rest - h0 + Math.max(0, 0.9 * w - 0.5 * g * w * w); M.s = 1 - smooth(0.25, 0.95, w); const spin = (2 + 5 * hash(p * 4.4 + k)) * (f + (w > 0 ? 0.25 * (1 - Math.exp(-5 * w)) : 0)); M.q = _q.setFromAxisAngle(_w.set(Math.sin(a), 0.3 * (hash(p) - 0.5), -Math.cos(a)).normalize(), -spin);
    }, true);
  }
  fall(s) { s.state = 'fall'; s.t = 0; s.key = null; }
  free(s) { s.state = 'free'; s.key = null; this._write(s, (p, M) => { M.s = 0; }); this._count(); }
  /** left: seconds until it goes, of those that stand. */
  update(dt, left) {
    for (const s of this.slots) {
      if (s.state === 'free') continue; s.t += dt; if (s.state === 'grow') { this._grow(s, s.t); if (s.t >= GROW) { s.state = 'stand'; s.t = 0; } } else if (s.state === 'stand') { const l = left(s); if (l < LOOSE) this._loosen(s, (s.loose = clamp01(1 - l / LOOSE))); else if (s.loose) { s.loose = 0; this._loosen(s, 0); } } else { this._tumble(s, s.t); if (s.t >= FALL) { this.free(s); continue; } }
      const to = s.state === 'grow' ? 1 : s.state === 'fall' ? 0 : 0.3 + 0.7 * Math.exp(-s.t * 0.7); if (Math.abs(to - s.live) > 0.02) this._live(s, s.state === 'fall' ? Math.max(0, s.live - dt * 2.5) : to);
    }
  }
  clear() { for (const s of this.slots) if (s.state !== 'free') this.free(s); }
}

// ── The crust along the pans ────────────────────────────────────────────────────────────────────
/** How much of the edge of a pan is under crystal: at first, more with every time it has been live, and what the brine leaves of it. */ const EDGE = { rest: 0.16, live: 0.34, wet: 0.30 };
const FEET = new Set(['boards', 'bar', 'post', 'cell', 'standpipe', 'rick', 'windpump', 'transformer', 'blastwall', 'board', 'gantry']);
class Edges {
  constructor(P, tufts, mat) {
    this.platform = P; const parts = [], r = ((n) => () => hash((n += 1.37)))(P.id.length * 17.3 + P.size[0]);
    for (const d of P.def.pans) {
      if (d.trench) continue; const [x0, z0, x1, z1] = d.box, list = [], far = 0.55, solids = P.colliders.filter((c) => FEET.has(c.kind) && c.type === 'box' && !c.rotated && c.center.y - c.half.y < d.y + 0.3 && c.center.x + c.half.x > x0 && c.center.x - c.half.x < x1 && c.center.z + c.half.z > z0 && c.center.z - c.half.z < z1), under = (x, z) => solids.some((c) => Math.abs(x - c.center.x) < c.half.x - 0.01 && Math.abs(z - c.center.z) < c.half.z - 0.01);
      /** Along an edge from a to b; n looks into the pan. */ const edge = (ax, az, bx, bz, nx, nz, off = 0.03) => { const l = Math.hypot(bx - ax, bz - az), m = Math.floor(l / far); for (let i = 0; i < m; i++) { const t = (i + r()) / m, q = off + 0.16 * r() ** 3, x = ax + (bx - ax) * t + nx * q, z = az + (bz - az) * t + nz * q; if (x > x0 && x < x1 && z > z0 && z < z1 && !under(x, z)) list.push([x, z, Math.atan2(-nx, -nz)]); } };
      edge(x0, z0, x1, z0, 0, 1); edge(x0, z1, x1, z1, 0, -1); edge(x0, z0, x0, z1, 1, 0); edge(x1, z0, x1, z1, -1, 0); for (const c of solids) { const a = c.center.x - c.half.x, b = c.center.x + c.half.x, e = c.center.z - c.half.z, f = c.center.z + c.half.z; edge(a, e, b, e, 0, -1); edge(a, f, b, f, 0, 1); edge(a, e, a, f, -1, 0); edge(b, e, b, f, 1, 0); }
      while (list.length > 95) list.splice(Math.floor(r() * list.length), 1); for (const [x, z, yaw] of list) { const s = 0.6 + 0.9 * r() ** 2, m = new Matrix4().compose(new Vector3(x, d.y, z), new Quaternion().setFromEuler(new Euler(0, yaw + (r() - 0.5) * 0.7, 0)), new Vector3(s, s, s)); parts.push({ P: tufts[Math.floor(r() * tufts.length) % tufts.length], matrix: m, group: d.id, at: 0.02 + 0.94 * r(), span: 0 }); }
    }
    this.pans = P.def.pans.filter((d) => !d.trench).map((d) => ({ id: d.id, v: EDGE.rest, to: EDGE.rest, shown: -1, was: null })); if (!parts.length) return; this.growth = new Growth(parts, mat, 'pan_crust'); this.growth.mesh.castShadow = false; /* a hand high */ P.object3D.add(this.growth.mesh);
  }
  update(dt, pans) {
    if (!this.growth) return; for (const e of this.pans) { const p = pans.get(this.platform.id, e.id), s = p?.state; if (s !== e.was) { if (e.was === 'live') e.to = Math.min(1, e.to + EDGE.live); e.was = s; } if (s === 'wet' && e.to > EDGE.wet) e.to = Math.max(EDGE.wet, e.to - dt * 0.05); const d = e.to - e.v, m = dt * (d > 0 ? 0.45 : 0.1); e.v += Math.max(-m, Math.min(m, d)); if (Math.abs(e.v - e.shown) > 0.004 || (e.v === e.to && e.v !== e.shown)) this.growth.show((e.shown = e.v), e.id); }
  }
  reset() { for (const e of this.pans) { e.v = e.to = EDGE.rest; e.was = null; } }
}

// ── Basin Nine ──────────────────────────────────────────────────────────────────────────────────
const inTown = (ctx) => ctx.convoy.train === TOWN && !!ctx.convoyArt?.breakfast?.on;
/** A group in the frame of a section of the town, filled when it is first seen. */ const frameOf = (root, id) => { const g = new Group(); g.name = `${root.name}_${id}`; g.matrixAutoUpdate = false; g.userData.section = id; root.add(g); return g; }, seat = (ctx, root) => { for (const g of root.children) { const P = ctx.convoy.get(g.userData.section)?.object3D; if (!P) continue; P.updateWorldMatrix(true, false); g.matrix.copy(P.matrixWorld); g.matrixWorldNeedsUpdate = true; } };
/** What crust(v, seconds) does: Basin Nine under crystal on top of breakfast(true), train 4 on stage. It comes from the stove over the table to the chairs, from the far end along the handrail of the halt, and along the pipes of the brine works from the flats inwards. The stove and the handrail stand from the first crust(...) after breakfast(true) until breakfast is cleared away, also at 0. */
export class Crust {
  constructor(ctx) { this.ctx = ctx; this.v = this.from = this.to = this.t = this.dur = 0; this.on = false; this.root = null; this.grown = []; ctx.events.on('convoy:train', () => this.off()); }
  build(model, mat) {
    const root = (this.root = new Group()); root.name = 'crust'; root.visible = false; this.ctx.scene?.add(root); if (!model) return; for (const id of ['halt', 'works']) { const P = piecesOf(model.getObjectByName(id)); if (!P) continue; const G = new Growth([{ P }], mat, `crust_${id}`), g = frameOf(root, id); if (id === 'works') G.mesh.castShadow = false; g.add(G.mesh); this.grown.push(G); if (id === 'halt') { const o = model.getObjectByName('halt_props')?.clone(true); if (o) { const h = new Group(); h.name = 'props'; h.add(o); palettize(h); mergeStatic(h); g.add(h); } } }
  }
  set(v = 0, seconds = 0) { const to = clamp01(+v || 0); if (this.ctx.convoy.train !== TOWN) { if (to === 0) this.off(); return 0; } this.from = this.v; this.to = to; this.t = 0; this.dur = Math.max(0, seconds); this.on = true; if (!this.dur) this._show(to); return this.dur; }
  off() { if (!this.on && this.v === 0) return; this.on = false; this.to = this.from = 0; const mine = this.ctx.convoy.train === TOWN; this._show(0, mine); if (this.root) this.root.visible = false; }
  _show(v, mine = this.ctx.convoy.train === TOWN) { this.v = v; if (mine || this.lit) { wearGlobals.uCrust.value = mine ? v : 0; const u = this.ctx.render?.crystal?.uLive; if (u && !mine) u.value = 0; this.lit = mine && v > 0; } for (const G of this.grown) G.show(v); }
  update(dt) {
    if (!this.on) return; if (this.ctx.convoy.train !== TOWN) return this.off(); if (this.v !== this.to) { this.t += dt; const k = this.dur > 0 ? clamp01(this.t / this.dur) : 1; this._show(k >= 1 ? this.to : this.from + (this.to - this.from) * k); }
    /* The mains are in it: fifty cycles one cannot see, and the slow beat one can. */ const u = this.ctx.render?.crystal?.uLive, t = (this.clock = (this.clock ?? 0) + dt); if (u) u.value = this.v > 0 ? smooth(0, 0.4, this.v) * (0.40 + 0.13 * Math.sin(t * 2.6) + 0.06 * Math.sin(t * 7.3)) * (1 - 0.7 * wearGlobals.uRain.value) /* a dark day makes it look brighter than it is */ : 0; if (!this.root) return; const seen = inTown(this.ctx); if (seen && !this.root.visible) seat(this.ctx, this.root); this.root.visible = seen;
  }
}

/** Water that falls in a line: aFall: along the line (m), down from its top (m), how high it is (m), how thick (0..1). */
class Streams extends MeshBasicMaterial {
  constructor(u) { super({ color: 0xffffff, transparent: true, depthWrite: false, side: DoubleSide }); this.name = 'rain_streams'; this.u = u; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.u, { tDetail: { value: sharedTexture('wear_detail') } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFall; varying vec4 vFall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFall = aFall;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFall; uniform float uRainTime, uRainAt; uniform sampler2D tDetail;').replace('#include <map_fragment>', /* glsl */`{
      float th = vFall.w, col = floor(vFall.x * mix(26.0, 60.0, th)), h = fract(sin(col * 91.7) * 4373.3), w = abs(fract(vFall.x * mix(26.0, 60.0, th)) - 0.5) * 2.0; float t = uRainTime * (0.9 + 0.3 * h) + h * 7.0, y = vFall.y;
      // it falls: what is lower has fallen for longer, so the drops draw apart
      float s = sqrt(max(y, 0.0) * 0.204), p = (t - s) * mix(1.6, 5.0, h), d = fract(p), drop = smoothstep(0.0, 0.10, d) * (1.0 - smoothstep(0.10, 0.10 + mix(0.22, 0.5, th) / (0.5 + s * 2.0), d)) * step(0.62 - 0.55 * th, fract(floor(p) * 0.618 + h * 7.0)) * step(0.55 - th, fract(h * 13.7));
      float n = texture2D(tDetail, vec2(vFall.x * 0.55, y * 0.10 - uRainTime * 0.55)).g, sheet = smoothstep(0.6, 1.0, th) * smoothstep(0.30, 0.85, n + 0.30 - 0.12 * y); float a = max(drop * (1.0 - w * w) * mix(0.30, 0.7, th), sheet * 0.55) * uRainAt * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(vFall.z - 0.12, vFall.z, y) * 0.6);
      diffuseColor = vec4(mix(vec3(0.20, 0.23, 0.24), vec3(0.42, 0.46, 0.47), 0.4 * drop + 0.5 * n), a); }`);
  }
  customProgramCacheKey() { return 'rainStreams'; }
}
/** Water on the street: it stands in the low places and rings where the rain hits it. aRun: how much of a gutter this is (0 a street, 1 a gutter in spate), and which way it runs (x, z). */
class Puddles extends MeshStandardMaterial {
  constructor(u) { super({ color: 0x4a5254, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.name = 'rain_puddles'; this.u = u; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.u, { tDetail: { value: sharedTexture('wear_detail') } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRun; varying vec3 vRun; varying vec3 vWet;').replace('#include <project_vertex>', '#include <project_vertex>\nvRun = aRun; vWet = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec3 vRun, vWet; uniform float uRainTime, uRainAt; uniform sampler2D tDetail;
      vec2 rings(vec2 p, float k) { vec2 c = floor(p * k), o = vec2(0.0); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = c + vec2(i, j), h = fract(sin(vec2(dot(q, vec2(127.1, 311.7)), dot(q, vec2(269.5, 183.3)))) * 43758.5); float t = uRainTime * (1.1 + 0.5 * h.x) + h.y * 9.0, e = floor(t); t -= e; vec2 m = fract(h + e * vec2(0.754, 0.569)); vec2 d = p * k - q - m; float l = length(d), r = t * 0.95; o += d / max(l, 0.02) * sin(clamp((l - r) * 26.0, -3.14, 3.14)) * (1.0 - t) * (1.0 - t); } return o; }`)
      .replace('#include <map_fragment>', /* glsl */`float pool; { vec2 p = vWet.xz; vec4 a = texture2D(tDetail, p * 0.043 + 0.17), b = texture2D(tDetail, p * 0.21); pool = a.g * 0.72 + b.g * 0.20 + b.r * 0.08; float lim = mix(1.02, 0.36, uRainAt); pool = smoothstep(lim, lim + 0.34, pool); pool *= pool;
        float run = vRun.x; if (run > 0.0) { vec2 dir = normalize(vRun.yz + 1e-5); float al = dot(p, dir), ac = dot(p, vec2(-dir.y, dir.x)); float f = texture2D(tDetail, vec2(ac * 0.9, al * 0.16 - uRainTime * 0.34)).g; pool = max(pool, uRainAt * smoothstep(0.25, 0.65, run + 0.5 * (f - 0.5))); }
        diffuseColor.a = pool * 0.78; if (pool < 0.01) discard; }`)
      .replace('#include <normal_fragment_maps>', /* glsl */`{ float far = length(vViewPosition); vec2 k = (rings(vWet.xz, 3.1) + rings(vWet.xz + 5.3, 4.7) * 0.7) * 0.16 * smoothstep(26.0, 6.0, far) * uRainAt; float run = vRun.x; if (run > 0.0) { vec2 dir = normalize(vRun.yz + 1e-5); float al = dot(vWet.xz, dir), ac = dot(vWet.xz, vec2(-dir.y, dir.x)); vec2 q = vec2(ac * 1.1, al * 0.22 - uRainTime * 0.46); k += dir * (texture2D(tDetail, q).g - texture2D(tDetail, q + vec2(0.0, 0.03)).g) * 1.6 * run + vec2(-dir.y, dir.x) * (texture2D(tDetail, q).g - texture2D(tDetail, q + vec2(0.05, 0.0)).g) * 0.9 * run; } normal = normalize(normal + (viewMatrix * vec4(k.x, 0.0, k.y, 0.0)).xyz); }`);
  }
  customProgramCacheKey() { return 'rainPuddles'; }
}
/** What rainfall(on) does: Basin Nine in the rain on top of breakfast(true), train 4 on stage: everything outdoors wet (wearGlobals.uRain), water standing in the street and running along the houses, the big awning out over the table, every edge dripping. The rain in the air is the environment's (`downpour`), splashes are fx's. */
export class Rainfall {
  constructor(ctx) { this.ctx = ctx; this.on = false; this.v = 0; this.root = null; this.u = { uRainTime: { value: 0 }, uRainAt: { value: 0 } }; ctx.events.on('convoy:train', () => this.off()); }
  build(model) {
    const { ctx } = this, root = (this.root = new Group()); root.name = 'rainfall'; root.visible = false; ctx.scene?.add(root); const frames = Object.fromEntries(['halt', 'rows', 'works', 'square'].map((id) => [id, frameOf(root, id)])), o = model?.getObjectByName('halt_awning')?.clone(true); if (o) { const h = new Group(); h.name = 'awning'; h.add(o); palettize(h); mergeStatic(h); frames.halt.add(h); }
    const still = new Puddles(this.u), falls = new Streams(this.u); for (const [id, g] of Object.entries(frames)) {
      const P = ctx.convoy.get(id); if (!P) continue; const streets = [], lines = [], boxes = P.colliders.filter((c) => c.type === 'box'); streets.push([0, 0, P.size[0] / 2 - 0.4, P.size[2] / 2, 0, 0, 0]);
      const low = (x, z) => boxes.some((c) => c.enabled && ['house', 'front', 'dock', 'stall', 'crate', 'platform'].includes(c.kind) && Math.abs(x - c.center.x) < c.half.x && Math.abs(z - c.center.z) < c.half.z && c.center.y - c.half.y < TD + 1);
      for (const c of boxes) { const a = c.center, h = c.half, x0 = a.x - h.x, x1 = a.x + h.x, z0 = a.z - h.z, z1 = a.z + h.z, side = a.x < 0 ? 1 : -1, x = side > 0 ? x1 : x0;
        if (c.kind === 'awning' && a.y < 5) { const y = a.y - h.y - 0.12; if (!/^shelter/.test(c.name) && z1 - z0 > x1 - x0) lines.push([x + side * 0.03, y, z0, x + side * 0.03, y, z1, 0.25]); else { lines.push([x0, y, z1 + 0.03, x1, y, z1 + 0.03, 0.25]); lines.push([x0, y, z0 - 0.03, x1, y, z0 - 0.03, 0.25]); lines.push([x + side * 0.03, y, z0, x + side * 0.03, y, z1, 0.25]); } }
        if ((c.kind === 'house' || (c.kind === 'front' && h.x > 2)) && h.z > 2.5 && Math.abs(a.x) > 4 && !/_wall_|_slab/.test(c.name)) { /* a gutter along its foot, and spouts that feed it */ const gx = x + side * 0.42; if (!low(gx, a.z) && Math.abs(gx) < P.size[0] / 2 - 0.5) { streets.push([gx, a.z, 0.36, h.z, 1, 0, 1]); if (c.kind === 'house') for (let z = z0 + 1.1; z < z1; z += Math.max(2.4, (z1 - z0) / 2.2)) { if (low(x + side * 0.4, z)) continue; lines.push([x + side * 0.30, a.y + h.y - 0.28, z - 0.055, x + side * 0.30, a.y + h.y - 0.28, z + 0.055, 1]); } } } }
      if (id === 'halt') lines.push([-3.31, 2.40, 23.2, -3.31, 2.40, 26.5, 0.3], [-3.31, 2.42, 23.12, -7.9, 3.1, 23.12, 0.2], [-3.31, 2.42, 26.58, -7.9, 3.1, 26.58, 0.2]);
      { const pos = [], run = [], ix = []; streets.forEach(([x, z, w, l, k, dx, dz], i) => { const n = pos.length / 3, y = TD + 0.014 + (i ? 0.006 : 0); const cut = k ? [[-w, 0], [-w * 0.45, k], [w * 0.45, k], [w, 0]] : [[-w, 0], [w, 0]]; for (const e of [-l, l]) for (const [q, kk] of cut) { pos.push(x + q, y, z + e); run.push(kk, dx, dz); } const m = cut.length; for (let j = 0; j < m - 1; j++) ix.push(n + j, n + m + j, n + j + 1, n + j + 1, n + m + j, n + m + j + 1); }); const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3)); q.setAttribute('aRun', new BufferAttribute(new Float32Array(run), 3)); q.setIndex(ix); q.computeBoundingSphere(); const m = new Mesh(q, still); m.name = 'puddles'; m.receiveShadow = true; m.renderOrder = 1; g.add(m); }
      if (lines.length) { const pos = [], fall = [], ix = []; let along = 0; for (const [ax, ay, az, bx, by, bz, th] of lines) { const n = pos.length / 3, l = Math.hypot(bx - ax, bz - az); pos.push(ax, ay, az, bx, by, bz, ax, TD, az, bx, TD, bz); for (const [x, y, h] of [[0, 0, ay - TD], [l, 0, by - TD], [0, ay - TD, ay - TD], [l, by - TD, by - TD]]) fall.push(along + x, y, h, th); along += l + 3.7; ix.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); } const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('aFall', new BufferAttribute(new Float32Array(fall), 4)); q.setIndex(ix); q.computeBoundingSphere(); const m = new Mesh(q, falls); m.name = 'streams'; m.renderOrder = 3; g.add(m); }
    }
  }
  /** At once wet if `now`, else over a few seconds. */
  set(on = true) { if (!on) { this.off(); return 0; } if (this.ctx.convoy.train !== TOWN) return 0; this.on = true; return 0; }
  off() { if (!this.on && this.v === 0) return; this.on = false; this._wet(0); if (this.root) this.root.visible = false; }
  /** The environment wets the world by itself in `downpour`; this does it where the weather has not. */ _wet(v) { this.v = v; this.u.uRainAt.value = v; const w = wearGlobals.uRain; if (v > w.value) { w.value = v; this.mine = v; } else if (v === 0) { if (this.mine === w.value && !(this.ctx.environment?.weather === 'downpour')) w.value = 0; this.mine = -1; } }
  update(dt) { if (!this.on) return; if (this.ctx.convoy.train !== TOWN) return this.off(); this.u.uRainTime.value += dt; if (this.v < 1) this._wet(Math.min(1, this.v + dt / 7)); if (!this.root) return; const seen = inTown(this.ctx); if (seen && !this.root.visible) seat(this.ctx, this.root); this.root.visible = seen; }
}
/** One per game, whoever asks first: stationart.js hands `rainfall` out, CrystalArt builds and runs it. */ const RAIN = new WeakMap(); export const rainfallOf = (ctx) => { let r = RAIN.get(ctx); if (!r) RAIN.set(ctx, (r = new Rainfall(ctx))); return r; };

export class CrystalArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.convoyArt = api; ctx.assets?.loadModel?.(MODEL); this.town = new Crust(ctx); this.rain = rainfallOf(ctx); /** Section id -> Pillars, Edges. */ this.fields = new Map(); this.edges = new Map(); /** Who was taken just now, and which way it looked: {pos, yaw, at}. */ this.taken = []; this.fallen = []; this.clock = 0;
    /** crust(v, seconds) -> seconds: how much crystal stands on Basin Nine (train 4 on stage, on top of breakfast(true)). */ const { town } = this, crust = Object.defineProperty((v = 0, seconds = 0) => town.set(v, seconds), 'v', { get: () => town.v, set: (v) => { town.set(v, 0); } }); this.api = { crust };
    const note = ({ enemy: e, pos }) => { if (ctx.convoy.train !== TRAIN || !e?.root) return; _e.setFromQuaternion(e.root.getWorldQuaternion(_q), 'YXZ'); this.taken.push({ pos: (pos ?? e.root.getWorldPosition(new Vector3())).clone(), yaw: _e.y, at: this.clock }); if (this.taken.length > 12) this.taken.shift(); }; ctx.events.on('enemy:shock', note); ctx.events.on('enemy:death', note); ctx.events.on('pillar:fall', (e) => { if (ctx.convoy.train === TRAIN && e.pos) this.fallen.push({ platform: e.platform, pos: e.pos.clone() }); }); ctx.events.on('convoy:train', () => this._clear());
  }
  build() {
    const { ctx } = this, model = ctx.assets?.scene?.(MODEL) ?? null, mat = (this.mat = material(ctx)); const soft = (what, make) => { try { make(); } catch (e) { console.warn('[convoy] crystal:', what, e); } };
    if (model) { const figures = (this.figures = new Map()), tufts = []; for (const o of model.children) { const [, name, n] = /^([a-z]+)_(\d+)$/.exec(o.name) ?? []; if (!n) continue; const P = piecesOf(o); if (!P) continue; if (name === 'tuft') tufts.push(P); else (figures.get(name) ?? figures.set(name, []).get(name)).push(P); } for (const a of this.arts) soft(a.id, () => { /* the boxes vehicle.js puts for what moves and has no model */ a.platform.object3D.traverse((o) => { if (/^DYN_pillar_\d+$/.test(o.name)) o.clear(); }); this.fields.set(a.id, new Pillars(a.platform, figures, mat)); if (tufts.length) this.edges.set(a.id, new Edges(a.platform, tufts, mat)); }); }
    soft('town', () => this.town.build(model, mat)); soft('rain', () => this.rain.build(model));
  }
  _clear() { for (const f of this.fields.values()) f.clear(); for (const e of this.edges.values()) e.reset(); this.taken.length = this.fallen.length = 0; }
  /** Which way whoever stood here looked; anything, if nobody did. */
  _yaw(pos, seed) { let best = null; for (const t of this.taken) if (this.clock - t.at < 0.6 && Math.hypot(t.pos.x - pos.x, t.pos.z - pos.z) < 0.9) best = t; return best ? best.yaw : hash(seed * 3.3) * Math.PI * 2; }
  /** The list of what stands is the truth; the events only say what came down and did not just go. */
  _pillars(dt) {
    const list = this.convoyArt()?.pans?.pillars; if (!list) return; const now = new Map(); for (const q of list) now.set(q.collider ?? q, q);
    for (const [id, f] of this.fields) for (const s of f.slots) { if (!s.key) continue; const q = now.get(s.key); if (q && q.platform === id && Math.hypot(q.pos.x - s.wx, q.pos.z - s.wz) < 0.05) { s.q = q; continue; } const i = this.fallen.findIndex((e) => e.platform === id && Math.hypot(e.pos.x - s.wx, e.pos.z - s.wz) < 0.05); if (i >= 0 || q) f.fall(s); else f.free(s); }
    for (const [key, q] of now) { const f = this.fields.get(q.platform); if (!f || f.slots.some((s) => s.key === key)) continue; const seed = Math.round(q.pos.x * 97 + q.pos.z * 31 + 1000) % 9973, s = f.stand(key, f.platform.toLocal(q.pos, new Vector3()), q.what ?? 'light', this._yaw(q.pos, seed), seed); s.q = q; s.wx = q.pos.x; s.wz = q.pos.z; } this.fallen.length = 0;
    for (const f of this.fields.values()) if (f.mesh.visible) f.update(dt, (s) => s.q?.t ?? Infinity);
  }
  update(dt) { this.town.update(dt); this.rain.update(dt); if (this.ctx.convoy.train !== TRAIN || !this.fields.size) return; this.clock += dt; if (dt > 0) this._pillars(dt); const pans = this.convoyArt()?.pans; if (pans && dt > 0) for (const [, e] of this.edges) e.update(dt, pans); if (dt > 0) this._light(dt); }
  /** All crystal of the works answers when the current runs, and has none in it once it has gone to earth. */ _light(dt) { const u = this.ctx.render?.crystal?.uLive, A = this.convoyArt(); if (!u || !A) return; const off = !!A.earthswitch?.thrown, to = off ? 0 : A.bars?.list?.some((b) => b.state === 'live') ? 0.85 : 0.10 + 0.14 * (A.station?.charge ?? 0), k = dt * (to > u.value ? 6 : off ? 0.5 : 0.9); u.value += Math.max(-k, Math.min(k, to - u.value)); }
  reset() { this.town.off(); this.rain.off(); this._clear(); const u = this.ctx.render?.crystal?.uLive; if (u) u.value = 0; }
}
