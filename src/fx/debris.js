// Solid bits: wreckage and the bodies of projectiles. One InstancedMesh per shape, drawn only while in use, simulated on the CPU.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, Quaternion, TorusGeometry, Vector2, Vector3 } from 'three';
import { WearMaterial, ensureWearAttributes } from '../render/materials.js';
import { floorUnder, rnd, rr } from './util.js';

/** Merge simple geometries into one with colour, metalness, roughness and glow per vertex. part: [geometry, {c, m, r, g, at, rot, s}] */
function build(parts) {
  let nv = 0; const L = parts.map(([geo, o]) => { let g = geo.index ? geo.toNonIndexed() : geo; const e = new Matrix4(), q = new Quaternion(); if (o.rot) { const v = new Vector3(...o.rot); q.setFromAxisAngle(v.clone().normalize(), v.length()); } e.compose(new Vector3(...(o.at ?? [0, 0, 0])), q, new Vector3(...(o.s ?? [1, 1, 1]))); g.applyMatrix4(e); if (o.flat) g.computeVertexNormals(); nv += g.attributes.position.count; return [g, o]; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), M = new Float32Array(nv * 3), c = new Color(); let v = 0; for (const [g, o] of L) { const n = g.attributes.position.count; P.set(g.attributes.position.array.subarray(0, n * 3), v * 3); N.set(g.attributes.normal.array.subarray(0, n * 3), v * 3); c.set(o.c ?? 0x888888); for (let i = 0; i < n; i++) { C[(v + i) * 3] = c.r; C[(v + i) * 3 + 1] = c.g; C[(v + i) * 3 + 2] = c.b; M[(v + i) * 3] = o.m ?? 0.8; M[(v + i) * 3 + 1] = o.r ?? 0.45; M[(v + i) * 3 + 2] = o.g ?? 0; } v += n; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setAttribute('aMr', new BufferAttribute(M, 3)); g.computeBoundingSphere(); return g;
}
const lathe = (pts, seg = 10) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);
const X90 = [Math.PI / 2, 0, 0];
/** Wreckage geometry: non-indexed triangles with box-projected UVs and wear masks (occlusion, edge wear, grime, paint). */
function wreck(tris) { // tris: [[p, p, p, edge0, edge1, edge2], ...]
  const n = tris.length * 3, P = new Float32Array(n * 3), M = new Float32Array(n * 4); let v = 0; for (const t of tris) for (let i = 0; i < 3; i++) { P.set(t[i], v * 3); M[v * 4] = 0.85; M[v * 4 + 1] = t[3 + i]; M[v * 4 + 2] = 0.5; M[v * 4 + 3] = 1; v++; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('masks', new BufferAttribute(M, 4)); g.computeBoundingSphere(); return ensureWearAttributes(g);
}
/** A plate ripped out of a hull: irregular outline, buckled along a crease, with one folded lip. */
function shard(seed, bend, n = 11) {
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const crease = r() * 3.14, cc = Math.cos(crease), cs = Math.sin(crease), t = 0.022, T = []; const h = (x, z) => { const d = x * cc + z * cs; return bend * Math.abs(d) * (0.7 + 0.5 * Math.abs(d)) + 0.05 * Math.sin(x * 9 + seed) * Math.sin(z * 8); };
  const rim = [], mid = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + (r() - 0.5) * 0.35, q = 0.34 + 0.24 * r() * (i % 2 ? 1 : 0.55), x = Math.cos(a) * q * 1.3, z = Math.sin(a) * q * 0.85, lip = r() < 0.3 ? 0.09 : 0; rim.push([x, h(x, z) + lip, z]); const m = 0.5 + 0.12 * r(); mid.push([x * m, h(x * m, z * m), z * m]); }
  const c = [0, h(0, 0), 0], lo = (p) => [p[0], p[1] - t, p[2]]; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rim[i], b = rim[j], d = mid[i], e = mid[j]; T.push([c, e, d, 0, 0.1, 0.1], [d, e, b, 0.1, 0.1, 1], [d, b, a, 0.1, 1, 1], [lo(c), lo(d), lo(e), 0, 0.1, 0.1], [lo(d), lo(b), lo(e), 0.1, 1, 0.1], [lo(d), lo(a), lo(b), 0.1, 1, 1], [a, b, lo(b), 1, 1, 1], [a, lo(b), lo(a), 1, 1, 1]); } return wreck(T);
}
/** Angle iron bent and snapped at both ends. */
function strut(seed) {
  const T = [], N = 7, L = 0.92, w = 0.1, t = 0.014, bow = (u) => 0.16 * Math.sin(u * 2.2 + seed) * u, tw = (u) => 0.5 * (u - 0.5) * Math.sin(seed); const ring = (i) => { const u = i / N, a = tw(u), ca = Math.cos(a), sa = Math.sin(a), z = (u - 0.5) * L; return [[0, 0], [w, 0], [w, t], [t, t], [t, w], [0, w]].map(([x, y], k) => { const X = x - 0.03, Y = y - 0.03, j = i === 0 || i === N ? ((k * 37) % 11) * 0.006 * (i ? 1 : -1) : 0; return [X * ca - Y * sa + bow(u), X * sa + Y * ca + bow(u) * 0.4, z + j]; }); };
  for (let i = 0; i < N; i++) { const A = ring(i), B = ring(i + 1), e0 = i === 0 ? 1 : 0.25, e1 = i === N - 1 ? 1 : 0.25; for (let k = 0; k < 6; k++) { const m = (k + 1) % 6; T.push([A[k], A[m], B[m], e0, e0, e1], [A[k], B[m], B[k], e0, e1, e1]); } } for (const [R, f] of [[ring(0), 1], [ring(N), 0]]) for (const [a, b, c, d] of [[0, 1, 2, 3], [0, 3, 4, 5]]) { if (f) T.push([R[a], R[c], R[b], 1, 1, 1], [R[a], R[d], R[c], 1, 1, 1]); else T.push([R[a], R[b], R[c], 1, 1, 1], [R[a], R[c], R[d], 1, 1, 1]); } return wreck(T);
}
/** A lump of machinery: flange, shaft and a broken housing, merged. */
function lump() {
  const T = [], q = new Quaternion(), m = new Matrix4(), v = new Vector3(), add = (g, at, rot, edge) => { g = g.toNonIndexed(); q.setFromAxisAngle(new Vector3(...rot).normalize(), new Vector3(...rot).length()); m.compose(new Vector3(...at), q, new Vector3(1, 1, 1)); const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const t = [0, 1, 2].map((k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m).toArray()); T.push([...t, edge, edge, edge]); } };
  add(new CylinderGeometry(0.21, 0.21, 0.06, 14), [0, -0.05, 0], [0, 0.01, 0], 0.5); add(new CylinderGeometry(0.13, 0.17, 0.16, 12), [0, 0.05, 0], [0, 0.01, 0], 0.15); add(new CylinderGeometry(0.05, 0.05, 0.36, 8), [0.01, 0.12, 0], [0.12, 0, 0.1], 0.6); for (let i = 0; i < 6; i++) add(new CylinderGeometry(0.018, 0.018, 0.03, 6), [Math.cos(i * 1.047) * 0.175, -0.01, Math.sin(i * 1.047) * 0.175], [0, 0.01, 0], 0.9); add(new BoxGeometry(0.24, 0.09, 0.13, 2, 1, 1), [0.15, 0.06, 0.05], [0.2, 0.7, 0.35], 0.35); add(new BoxGeometry(0.05, 0.2, 0.09), [-0.13, 0.08, -0.06], [0.4, 0.1, -0.5], 0.6); return wreck(T);
}
/** Names of the wreckage shapes. */
export const CHUNKS = ['plate', 'strut', 'lump', 'plate2'];
/** Brass that lies around: drawn and moved by casings.js. */
export const CASE_SHAPES = {
  // Casings lie along +Y (mouth up); a little larger than life so they read.
  brass: () => build([[lathe([[0, 0], [0.0062, 0], [0.0062, 0.0014], [0.005, 0.002], [0.0062, 0.0034], [0.006, 0.036], [0.0042, 0.041], [0.0041, 0.049], [0.0034, 0.049], [0.0034, 0.03]]), { c: 0xa87d42, m: 1, r: 0.3 }]]),
  hull: () => build([[lathe([[0.0125, 0.016], [0.0125, 0.068], [0.0115, 0.071], [0.0095, 0.071], [0.0095, 0.03]]), { c: 0x9c1710, m: 0, r: 0.4 }], [lathe([[0, 0], [0.0145, 0], [0.0145, 0.002], [0.0129, 0.003], [0.0129, 0.018], [0.0125, 0.0185]]), { c: 0xa87d42, m: 1, r: 0.3 }]]),
  case40: () => build([[lathe([[0, 0], [0.036, 0], [0.036, 0.008], [0.03, 0.011], [0.0345, 0.018], [0.032, 0.2], [0.0245, 0.225], [0.0245, 0.27], [0.021, 0.27], [0.021, 0.2]], 14), { c: 0xa07638, m: 1, r: 0.34 }]]),
  /** Revolver: short, fat, rimmed. */
  slug: () => build([[lathe([[0, 0], [0.0098, 0], [0.0098, 0.0018], [0.0084, 0.0026], [0.0088, 0.0036], [0.0085, 0.036], [0.0072, 0.036], [0.0072, 0.006]]), { c: 0xb08a4c, m: 1, r: 0.26 }]]),
};
/** A stone of ballast, about 5 cm across. */
function stone() { const g = new IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = 0.74 + 0.36 * Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7)); p.setXYZ(i, x * h * 0.034, y * h * 0.023, z * h * 0.028); } return build([[g, { c: 0x8b857b, m: 0, r: 0.95, flat: true }]]); }
/** A board torn out of a wagon's side, long axis Z: slats of different lengths with raw wood at the ends. */
function board(L, w, t, n) { const out = [], s = w / n; for (let i = 0; i < n; i++) { const a = Math.sin(i * 7.3 + L) * 0.09 * L, b = Math.sin(i * 4.1 + 2 + L) * 0.1 * L, l = L + a - b, m = (a + b) / 2, x = (i + 0.5) * s - w / 2, e = 0.09 * L; out.push([new BoxGeometry(s, t, l), { c: i % 2 ? 0x8d8274 : 0x9a8f80, m: 0, r: 0.9, at: [x, 0, m] }]); for (const q of [1, -1]) out.push([new ConeGeometry(s * 0.62, e * 2.4, 4), { c: 0xd9b987, m: 0, r: 0.85, at: [x, 0, m + q * (l / 2 + e)], rot: [q * Math.PI / 2, 0, 0], s: [1, 1, t / s] }]); } return build(out); }
const SHAPES = {
  plank: () => board(1.5, 0.22, 0.032, 3), splinter: () => board(0.5, 0.05, 0.022, 1), stone,
  /** Half a door: boards on two battens, long axis Z, 1.1 x 2.2 m. */ leaf: () => { const out = []; for (let i = 0; i < 6; i++) { const l = 2.2 - (i === 2 ? 0.55 : i === 3 ? 0.3 : 0.04 * (i % 3)); out.push([new BoxGeometry(0.17, 0.036, l), { c: i % 2 ? 0x8c8c8c : 0xa0a0a0, m: 0, r: 0.8, at: [(i - 2.5) * 0.18, 0, (2.2 - l) / 2 * (i % 2 ? 1 : -1)] }]); } for (const z of [-0.72, 0.68]) out.push([new BoxGeometry(1.02, 0.05, 0.13), { c: 0x7c7c7c, m: 0, r: 0.85, at: [0, -0.04, z], rot: [0, z * 0.05, 0] }]); return build(out); },
  /** A scrip token: brass with a hole, lies in XZ, 0.16 m across. */ token: () => build([[lathe([[0.024, -0.008], [0.08, -0.008], [0.08, 0.008], [0.024, 0.008], [0.024, -0.008]], 12), { c: 0xb8842e, m: 1, r: 0.34, flat: true }]]),
  /** A message canister of the pneumatic post, long axis Z: brass, felt rings, a glass belly full of ink-blue light. */
  canister: () => build([[new CylinderGeometry(0.062, 0.062, 0.2, 12), { c: 0x1a48ff, m: 0, r: 0.3, g: 3.2, rot: X90 }], ...[1, -1].flatMap((q) => [[lathe([[0, 0.1], [0.045, 0.1], [0.07, 0.075], [0.07, 0], [0, 0]], 12), { c: 0xa9782c, m: 1, r: 0.32, at: [0, 0, q * 0.09], rot: [q * Math.PI / 2, 0, 0] }], [new CylinderGeometry(0.08, 0.08, 0.035, 12), { c: 0x2a2320, m: 0, r: 0.95, at: [0, 0, q * 0.125], rot: X90 }]]), ...[0, 1, 2].map((i) => [new BoxGeometry(0.014, 0.014, 0.2), { c: 0xa9782c, m: 1, r: 0.35, at: [Math.cos(i * 2.094) * 0.066, Math.sin(i * 2.094) * 0.066, 0] }])]),
  /** One link of a coupling chain, long axis Z. */ link: () => build([[new TorusGeometry(0.046, 0.0155, 5, 10), { c: 0x4b4640, m: 0.75, r: 0.5, rot: [0, Math.PI / 2, 0], s: [1.75, 1, 1] }]]),
  /** A slab off the roof, about half a metre: a lens of salt with broken edges. */
  slab: () => { const g = new IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = 0.72 + 0.3 * Math.abs(Math.sin(x * 9.1 + y * 5.3 + z * 13.7)); p.setXYZ(i, x * h * 0.36, Math.sign(y) * Math.min(Math.abs(y), 0.5) * h * 0.2, z * h * 0.26); } return build([[g, { c: 0xaaa49b, m: 0, r: 0.8, flat: true }]]); },
  /** A block of cut salt, 0.9 m, with the grooves of the picks across it. */
  block: () => { const g = new BoxGeometry(0.9, 0.8, 0.9, 2, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = 1 - 0.13 * Math.abs(Math.sin(x * 17 + y * 29 + z * 11)); p.setXYZ(i, x * h, y * h, z * h); } return build([[g, { c: 0xb4aca1, m: 0, r: 0.75, flat: true }], ...[-0.24, 0, 0.24].map((y) => [new BoxGeometry(0.8, 0.03, 0.8), { c: 0x6f675f, m: 0, r: 0.95, at: [0, y, 0] }])]); },
  /** A blasting stick, long axis Z: three cartridges in tape and a red lamp. */
  stick: () => build([...[0, 1, 2].map((i) => [new CylinderGeometry(0.026, 0.026, 0.26, 8), { c: 0x8d7a5a, m: 0, r: 0.8, at: [Math.cos(i * 2.094) * 0.03, Math.sin(i * 2.094) * 0.03, 0], rot: X90 }]), [new CylinderGeometry(0.06, 0.06, 0.05, 10), { c: 0x26221e, m: 0, r: 0.9, rot: X90 }], [new CylinderGeometry(0.018, 0.018, 0.04, 8), { c: 0xff2408, m: 0, r: 0.6, g: 9, at: [0, 0, 0.15], rot: X90 }]]),
  plate: () => shard(3, 0.42), plate2: () => shard(29, -0.62, 9), strut: () => strut(2.2), lump,
  grenade: () => build([[lathe([[0, -0.062], [0.026, -0.058], [0.036, -0.04], [0.037, 0.03], [0.03, 0.044], [0.016, 0.05], [0.016, 0.07], [0, 0.07]], 12), { c: 0x3c4038, m: 0.4, r: 0.5 }], [new CylinderGeometry(0.0385, 0.0385, 0.012, 12), { c: 0xff7a18, m: 0, r: 0.5, g: 5, at: [0, 0.006, 0] }], [new BoxGeometry(0.012, 0.075, 0.018), { c: 0xb0aba0, m: 1, r: 0.3, at: [0.028, 0.044, 0], rot: [0, 0, -0.35] }]]),
  /** A rivet as long as a finger: hot collar, blue steel shank, points along -Z. */
  rivet: () => build([[lathe([[0, 0.1], [0.012, 0.075], [0.0135, 0.05], [0.0135, -0.03], [0, -0.03]], 8), { c: 0x5a5f66, m: 1, r: 0.3, rot: [-Math.PI / 2, 0, 0] }], [lathe([[0, 0], [0.027, 0], [0.027, -0.012], [0.018, -0.026], [0, -0.03]], 10), { c: 0xb8b2a6, m: 1, r: 0.35, at: [0, 0, 0.02], rot: [-Math.PI / 2, 0, 0] }], [new CylinderGeometry(0.0185, 0.0185, 0.011, 10), { c: 0xff7a20, m: 0, r: 0.6, g: 7, at: [0, 0, 0.004], rot: X90 }]]),
  // Missiles, rockets, shells and harpoons point along -Z.
  missile: () => build([[lathe([[0, 0.62], [0.045, 0.55], [0.085, 0.42], [0.095, 0.3], [0.095, -0.5], [0.07, -0.56], [0.05, -0.62], [0, -0.62]], 12), { c: 0xb8b0a0, m: 0.3, r: 0.45, rot: [-Math.PI / 2, 0, 0] }], [new CylinderGeometry(0.098, 0.098, 0.09, 12), { c: 0xc4350c, m: 0.2, r: 0.5, at: [0, 0, -0.24], rot: X90 }], ...[0, 1, 2, 3].map((i) => [new BoxGeometry(0.012, 0.17, 0.26), { c: 0x2b2a28, m: 0.6, r: 0.5, at: [Math.cos(i * 1.5708 + 0.785) * 0.15, Math.sin(i * 1.5708 + 0.785) * 0.15, 0.42], rot: [0, 0, i * 1.5708 - 0.785] }]), [new CylinderGeometry(0.05, 0.062, 0.05, 10), { c: 0xffa040, m: 0, r: 1, g: 14, at: [0, 0, 0.625], rot: X90 }]]),
  shell: () => build([[lathe([[0, 0.2], [0.03, 0.14], [0.05, 0.04], [0.05, -0.16], [0, -0.16]], 10), { c: 0xffb060, m: 0.3, r: 0.4, g: 9, rot: [-Math.PI / 2, 0, 0] }]]),
  // A mortar bomb: fat body with a glowing belly band and fuse, four fins at the tail (+Z).
  mortar: () => build([[lathe([[0, 0.2], [0.03, 0.19], [0.075, 0.13], [0.098, 0.05], [0.1, -0.02], [0.085, -0.1], [0.04, -0.17], [0.03, -0.25], [0, -0.25]], 14), { c: 0x2c2724, m: 0.7, r: 0.5, rot: [-Math.PI / 2, 0, 0] }], [new CylinderGeometry(0.103, 0.103, 0.05, 14), { c: 0xff6a18, m: 0, r: 0.8, g: 11, at: [0, 0, -0.01], rot: X90 }], [new CylinderGeometry(0.022, 0.034, 0.04, 8), { c: 0xffa040, m: 0, r: 0.8, g: 14, at: [0, 0, -0.2], rot: X90 }], ...[0, 1, 2, 3].map((i) => [new BoxGeometry(0.008, 0.085, 0.1), { c: 0x4a423c, m: 0.7, r: 0.5, at: [Math.cos(i * 1.5708) * 0.06, Math.sin(i * 1.5708) * 0.06, 0.21], rot: [0, 0, i * 1.5708 - 1.5708] }])]),
  harpoon: () => build([[new CylinderGeometry(0.055, 0.055, 2.0, 10), { c: 0x8b8880, m: 1, r: 0.32, rot: X90 }], [new ConeGeometry(0.13, 0.5, 4), { c: 0xb9b6ae, m: 1, r: 0.22, at: [0, 0, -1.2], rot: [-Math.PI / 2, 0, 0], flat: true }], ...[0, 1, 2].map((i) => [new BoxGeometry(0.03, 0.1, 0.42), { c: 0x9c988f, m: 1, r: 0.3, at: [Math.cos(i * 2.094) * 0.13, Math.sin(i * 2.094) * 0.13, -0.82], rot: [0, 0, i * 2.094 + 1.57] }]), [new TorusGeometry(0.09, 0.022, 6, 12), { c: 0xd09a12, m: 0.3, r: 0.5, at: [0, 0, 1.0] }], [new CylinderGeometry(0.075, 0.075, 0.24, 10), { c: 0xc4500f, m: 0.2, r: 0.5, at: [0, 0, 0.6], rot: X90 }]]),
};
/** cap, mass-like settle behaviour, whether it casts shadows. */
const KIND = { plate: { cap: 64, r: 0.03, life: 14, sh: true }, plate2: { cap: 48, r: 0.2, life: 14, sh: true }, strut: { cap: 40, r: 0.04, life: 14, sh: true }, lump: { cap: 48, r: 0.08, life: 14, sh: true }, grenade: { cap: 8 }, rivet: { cap: 80 }, missile: { cap: 24, sh: true }, shell: { cap: 8 }, mortar: { cap: 16, sh: true }, harpoon: { cap: 2, sh: true }, /** flat: comes to rest on its face. */ plank: { cap: 40, r: 0.016, life: 10, sh: true, flat: true }, splinter: { cap: 56, r: 0.012, life: 9, flat: true }, leaf: { cap: 6, r: 0.03, life: 12, sh: true, flat: true }, token: { cap: 200, r: 0.01, life: 9, flat: true }, /** Comes to rest on its side. */ canister: { cap: 48, r: 0.08, life: 12, sh: true }, stone: { cap: 96, r: 0.02, life: 6, flat: true }, slab: { cap: 44, r: 0.09, life: 8, sh: true, flat: true }, block: { cap: 16, sh: true }, stick: { cap: 12 }, link: { cap: 380, r: 0.02, life: 5, sh: true, flat: true } };

const _q = new Quaternion(), _q2 = new Quaternion(), _s = new Vector3(), _p = new Vector3(), _ax = new Vector3(), _m = new Matrix4();
export class Debris {
  constructor(ctx, { cap = 260 } = {}) {
    this.ctx = ctx; const mat = (this.material = new MeshStandardMaterial({ name: 'fx_props', vertexColors: true, metalness: 1, roughness: 1 }));
    mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMr; varying vec3 vMr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr = aMr;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMr;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMr.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMr.x;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vMr.z;'); };
    /** Wreckage wears the same scratched paint and rust as the vehicles; the instance colour tints it. */ const scrap = (this.scrap = new WearMaterial({ paint: 0xd6d2c8, rough: 0.5, metal: 0.25, scale: 1.6, wear: 0.95, rust: 0.4, grime: 0.95, dust: 0.1, normal: 0.5, bare: 0xe8e4dc })); scrap.name = 'fx_scrap';
    this.meshes = {}; this.group = []; for (const k in SHAPES) { const m = new InstancedMesh(SHAPES[k](), CHUNKS.includes(k) ? scrap : mat, KIND[k].cap); m.name = `fx_${k}`; m.instanceMatrix.setUsage(DynamicDrawUsage); m.setColorAt(0, new Color(1, 1, 1)); m.instanceColor.array.fill(1); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = !!KIND[k].sh; m.receiveShadow = true; this.meshes[k] = m; this.group.push(m); }
    this.items = Array.from({ length: cap }, () => ({ on: false, kind: '', p: new Vector3(), v: new Vector3(), q: new Quaternion(), qt: new Quaternion(), ease: 0, w: new Vector3(), r: 1, g: 1, b: 1, s: 1, t: 0, life: 1, floor: 0, plat: null, rest: false, chk: 0, edge: 9, trail: null, smoke: 0, snd: false })); this.cur = 0; this.onBounce = null; this.live = 0;
  }
  clear() { for (const i of this.items) { i.on = false; i.trail = null; } for (const m of this.group) { m.count = 0; m.visible = false; } this.live = 0; }
  spawn(kind, pos, vel, { platform = null, size = 1, spin = 12, color = null, life = 0, quat = null } = {}) {
    let it = null; for (let k = 0; k < this.items.length; k++) { const x = this.items[(this.cur + k) % this.items.length]; if (!x.on) { it = x; this.cur = (this.cur + k + 1) % this.items.length; break; } } if (!it) { it = this.items[this.cur]; this.cur = (this.cur + 1) % this.items.length; }
    it.on = true; it.kind = kind; it.p.copy(pos); it.v.copy(vel); if (quat) it.q.copy(quat); else it.q.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); it.w.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(2 * spin); it.s = size; it.t = 0; it.life = life || KIND[kind].life * rr(0.8, 1.2); it.plat = platform; it.rest = false; it.chk = 0; if (it.trail) it.trail.open = false; it.trail = null; it.smoke = 0; it.snd = false; if (color) { it.r = color[0]; it.g = color[1]; it.b = color[2]; } else it.r = it.g = it.b = 1;
    const f = floorUnder(this.ctx.physics, pos); it.floor = f.y; it.plat = f.platform ?? platform; it.edge = f.edge; return it;
  }
  update(dt) {
    if (dt <= 0) return; const phys = this.ctx.physics, sp = this.ctx.convoy.speed, wind = this.wind; let live = 0;
    for (const it of this.items) {
      if (!it.on) continue; it.t += dt; if (it.t > it.life || it.p.z > 320) { it.on = false; continue; } live++; const K = KIND[it.kind], rad = K.r * it.s;
      if (it.plat) { if (!it.plat.enabled) { it.on = false; continue; } it.p.applyMatrix4(it.plat.delta); it.floor = it.floor + it.plat.delta.elements[13]; }
      if (it.rest) { if (it.ease > 0) { it.ease -= dt; it.q.slerp(it.qt, Math.min(1, dt * 16)); if (it.ease <= 0) it.q.copy(it.qt); } if (!it.plat) it.p.z += sp * dt; continue; }
      it.v.y -= 16 * dt; if (!it.plat && it.floor < -1e3 && it.v.y < -45) { it.on = false; continue; } /* 60 m under the ship: nobody sees it any more */ if (wind) { const k = 0.25 * dt / Math.max(0.3, it.s); it.v.x += (wind.x - it.v.x) * k; it.v.z += (wind.z - it.v.z) * k; } it.p.addScaledVector(it.v, dt); const wl = it.w.length(); if (wl > 0.01) { _q2.setFromAxisAngle(_ax.copy(it.w).multiplyScalar(1 / wl), wl * dt); it.q.premultiply(_q2); }
      if ((it.chk -= dt) <= 0) { it.chk = 0.12; const f = floorUnder(phys, _p.copy(it.p).setY(it.p.y + 0.2)); it.floor = f.y; it.plat = f.platform; }
      if (it.p.y - rad < it.floor && it.v.y < 0) {
        const vy = -it.v.y; it.p.y = it.floor + rad; const e = 0.3; it.v.y = vy * e; it.v.x *= 0.62; it.v.z *= 0.62; it.w.multiplyScalar(0.6); it.w.x += (rnd() - 0.5) * vy * 3; it.w.z += (rnd() - 0.5) * vy * 3; if (!it.plat) { it.v.z += (sp - it.v.z) * 0.7; } if (vy > 1 && this.onBounce) this.onBounce(it, vy);
        if (vy < 1.1) { it.rest = true; it.v.set(0, 0, 0); this._settle(it); }
      }
    }
    this.live = live;
  }
  /** Lay it flat: casings and struts on their side, plates on their face. The last turn is eased in update(). */
  _settle(it) {
    const k = it.kind; if (KIND[k].flat) { _ax.set(0, 1, 0).applyQuaternion(it.q); _p.set(0, _ax.y < 0 ? -1 : 1, 0); } else if (k === 'plate' || k === 'plate2' || k === 'lump') { _ax.set(0, 1, 0).applyQuaternion(it.q); _p.set(0, 1, 0); } else { if (k === 'strut' || k === 'canister') _ax.set(0, 0, 1); else _ax.set(0, 1, 0); _ax.applyQuaternion(it.q); _p.set(_ax.x, 0, _ax.z); }
    if (_p.lengthSq() < 1e-4) _p.set(1, 0, 0); _q2.setFromUnitVectors(_ax, _p.normalize()); it.qt.copy(it.q).premultiply(_q2); it.ease = 0.22;
  }
  /** Per frame: begin(), then the simulated items, then any projectile bodies through put(), then end(). */
  begin() { const cam = this.ctx.camera.position; for (const m of this.group) m.count = 0; for (const it of this.items) if (it.on) { if (cam.distanceToSquared(it.p) < (KIND[it.kind].sh ? (0.7 + it.s) ** 2 : 0.1)) continue; /* nothing big right in front of the eyes */ const left = it.life - it.t, k = Math.min(1, left / 0.6) * it.s; this._put(it.kind, it.p, it.q, k, it.r, it.g, it.b); } }
  _put(kind, p, q, s, r, g, b) { const m = this.meshes[kind]; if (m.count >= KIND[kind].cap) return; _m.compose(p, q, _s.set(s, s, s)); const i = m.count++; _m.toArray(m.instanceMatrix.array, i * 16); const c = m.instanceColor.array; c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; }
  /** Draw a projectile body this frame, pointing along dir. */
  put(kind, pos, dir, size = 1, roll = 0) { _q.setFromUnitVectors(_ax.set(0, 0, -1), dir); if (roll) _q.multiply(_q2.setFromAxisAngle(_ax.set(0, 0, 1), roll)); this._put(kind, pos, _q, size, 1, 1, 1); }
  end() { for (const m of this.group) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, m.count * 3); m.instanceColor.needsUpdate = true; } } }
}
