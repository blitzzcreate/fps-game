// Small procedural models for things that stream past on the salt. Metres, origin on the ground, seen from 25 m and further.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV } from '../render/materials.js'; import { RNG, TAU } from '../core/math.js';

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3();
/** Place a geometry: position, rotation (radians), scale. */
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
export const box = (w, h, d, ...a) => at(new BoxGeometry(w, h, d), ...a), cyl = (r, l, seg, ...a) => at(new CylinderGeometry(r, r, l, seg), ...a);
/** Merge parts into one geometry with uv in metres and "masks" for WearMaterial. wear/grime per part via [g, wear, grime]. */
export function build(parts) {
  const gs = parts.map((p) => { const [g0, wear = 0.3, grime = 0.4] = Array.isArray(p) ? p : [p]; let g = g0.index ? g0.toNonIndexed() : g0; g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count, m = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const y = g.attributes.position.getY(i); m[i * 4] = 0.55 + 0.45 * Math.min(1, y / 1.2); m[i * 4 + 1] = wear; m[i * 4 + 2] = grime + 0.4 * Math.max(0, 1 - y); m[i * 4 + 3] = 1; } g.setAttribute('masks', new BufferAttribute(m, 4)); return g; }); const g = mergeGeometries(gs); boxUV(g); g.computeBoundingSphere(); return g;
}
const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new BufferAttribute(a, 3)); return g; };
/** Merge coloured parts [geometry, colour] for a vertex-coloured standard material. */
export const coloured = (parts) => { const g = mergeGeometries(parts.map(([g, c]) => { const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute('uv'); return paint(x, c); })); g.computeBoundingSphere(); return g; };

/** Harvested salt heap: a slumped cone with a lumpy skirt. */
export function mound(seed = 1) {
  const r = new RNG(seed), g = mergeVertices(new ConeGeometry(1, 1, 18, 6, true).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.10 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2) + r.range(-0.05, 0.05); const rad = Math.pow(1 - y, 0.82) * k; p.setXYZ(i, Math.cos(a) * rad, Math.max(0, y * 0.94 - 0.02 + (y > 0.02 && y < 0.95 ? r.range(-0.03, 0.03) : 0)), Math.sin(a) * rad); }
  g.computeVertexNormals(); return g;
}
/** Survey stake with a strip of tape. */
export const stake = () => coloured([[box(0.07, 2.3, 0.07, 0, 1.15, 0), 0x8a7f70], [box(0.085, 0.42, 0.085, 0, 1.95, 0), 0xc4500f], [box(0.085, 0.14, 0.085, 0, 1.45, 0), 0xe6e0d4], [box(0.02, 0.10, 0.62, 0.02, 2.02, 0.34, 0.12, 0.1, 0.16), 0xd8622a]]);
/** Marker post with reflector plate, taller, every few hundred metres. */
export const marker = () => coloured([[box(0.14, 4.2, 0.14, 0, 2.1, 0), 0x3a3b3a], [box(0.10, 1.1, 0.9, 0, 3.7, 0), 0xd0a012], [box(0.11, 0.18, 0.92, 0, 3.75, 0), 0x1b1d1f], [box(0.5, 0.25, 0.5, 0, 0.12, 0), 0x9a958a]]);
/** Lattice pylon about 24 m tall: four tapering legs, bracing, three cross arms. */
/** light: struts with three sides and no ends, half the triangles, for a pylon nobody comes near. */
export function pylon(light = false) {
  const P = [], H = 24, half = (y) => 2.3 * (1 - y / H) ** 1.25 + 0.42; const strut = (a, b, t = 0.16) => { const d = _s.subVectors(b, a), l = d.length(); const g = light ? new CylinderGeometry(t * 0.62, t * 0.62, l, 3, 1, true) : new BoxGeometry(t, l, t); const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()); g.applyMatrix4(new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new Vector3(1, 1, 1))); P.push([g, 0.35, 0.3]); }; const lv = [0, 4.2, 8, 11.4, 14.4, 17, 19.4, 21.6, H]; const c = (y, i) => { const h = half(y); return new Vector3(i & 1 ? h : -h, y, i & 2 ? h : -h); };
  for (let k = 0; k < lv.length - 1; k++) { for (let i = 0; i < 4; i++) strut(c(lv[k], i), c(lv[k + 1], i), 0.2); for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { strut(c(lv[k], i), c(lv[k + 1], j), 0.1); strut(c(lv[k + 1], i), c(lv[k + 1], j), 0.09); } }
  for (const [y, w] of [[15.6, 5.4], [18.8, 4.4], [21.8, 3.4]]) for (const s of [-1, 1]) { strut(new Vector3(0, y, 0.3), new Vector3(s * w, y + 0.2, 0), 0.14); strut(new Vector3(0, y, -0.3), new Vector3(s * w, y + 0.2, 0), 0.14); strut(new Vector3(0, y + 1.3, 0), new Vector3(s * w, y + 0.25, 0), 0.09); P.push([cyl(0.09, 0.9, 6, s * w, y - 0.35, 0), 0, 0.6]); }
  return build(P);
}
/** Where the wires hang on a pylon: [x, y]. */
export const WIRES = [[-5.4, 14.9], [5.4, 14.9], [-4.4, 18.1], [4.4, 18.1], [-3.4, 21.1], [3.4, 21.1]];

const wheel = (x, y, z, r, t = 0.16) => [[at(new TorusGeometry(r * 0.88, r * 0.13, 6, 16), x, y, z, 0, Math.PI / 2, 0, 1, 1, 1.4), 0.5, 0.4], [cyl(r * 0.22, t * 1.6, 8, x, y, z, 0, 0, Math.PI / 2), 0.4, 0.5], ...[0, 1, 2].map((i) => [box(t * 0.5, r * 1.7, 0.09, x, y, z, (i * Math.PI) / 3, 0, 0), 0.4, 0.4])];
/** Dead steam locomotive, stripped and leaning a little, as in the train graveyards at the edge of the salt. */
export function locomotive() {
  const P = [[cyl(1.02, 7.2, 18, 0, 2.55, -1.5, Math.PI / 2), 0.45, 0.4], [cyl(1.1, 0.35, 18, 0, 2.55, -5.0, Math.PI / 2), 0.4, 0.5], [cyl(0.95, 0.12, 18, 0, 2.55, -5.2, Math.PI / 2), 0.2, 0.7], [cyl(0.32, 1.0, 10, 0, 3.95, -4.1), 0.5, 0.5], [cyl(0.42, 0.22, 10, 0, 4.5, -4.1), 0.5, 0.5], [cyl(0.36, 0.7, 10, 0, 3.8, -1.9), 0.4, 0.4], [cyl(0.3, 0.55, 10, 0, 3.75, 0.2), 0.4, 0.4], [box(1.5, 0.42, 10.4, 0, 1.25, 0.2), 0.35, 0.6], [box(2.5, 0.14, 8.6, 0, 1.62, -0.9), 0.5, 0.5]];
  P.push([box(0.10, 2.5, 2.4, -1.35, 2.95, 3.6), 0.5, 0.4], [box(0.10, 1.2, 2.4, 1.35, 2.3, 3.6), 0.6, 0.4], [box(2.7, 2.3, 0.10, 0, 2.9, 2.4), 0.4, 0.4], [box(3.0, 0.10, 2.9, 0, 4.25, 3.6, 0.05, 0, 0.04), 0.6, 0.4], [box(0.1, 1.3, 0.1, 1.35, 3.5, 4.75), 0.5, 0.3], [box(2.4, 0.6, 0.35, 0, 1.2, -5.5), 0.5, 0.5]);
  for (const s of [-1, 1]) { for (const z of [-2.7, -1.0, 0.7]) P.push(...wheel(s * 0.98, 0.78, z, 0.78)); P.push(...wheel(s * 0.9, 0.46, -4.5, 0.46), ...wheel(s * 0.9, 0.46, 2.9, 0.46)); P.push([box(0.1, 0.16, 3.6, s * 1.16, 0.72, -1.0, 0.03), 0.5, 0.4], [cyl(0.34, 1.0, 10, s * 1.15, 1.0, -4.1, Math.PI / 2), 0.4, 0.5]); } return build(P);
}
/** Tank wagon off its rails. */
export function tankWagon() { const P = [[cyl(1.25, 8.4, 20, 0, 2.35, 0, Math.PI / 2), 0.35, 0.45], [cyl(0.42, 0.6, 12, 0, 3.75, 0.4), 0.4, 0.4], [box(2.3, 0.35, 9.6, 0, 0.98, 0), 0.4, 0.6], [box(0.5, 0.1, 8.6, 0, 3.66, 0), 0.5, 0.3]]; for (const s of [-1, 1]) for (const z of [-3.5, -2.1, 2.1, 3.5]) P.push(...wheel(s * 0.85, 0.46, z, 0.46)); for (const z of [-3.2, -1.1, 1.1, 3.2]) P.push([at(new TorusGeometry(1.27, 0.05, 5, 20), 0, 2.35, z), 0.6, 0.3]); return build(P); }
/** Stripped flat truck with a crushed cab. */
export function truck() { const P = [[box(0.95, 0.3, 8.4, 0, 0.95, 0.4), 0.5, 0.6], [box(2.35, 1.35, 1.7, 0, 1.85, -3.1, 0, 0, 0.05), 0.55, 0.4], [box(2.2, 0.75, 1.35, 0, 2.75, -2.95, 0.12, 0, 0.08), 0.5, 0.4], [box(2.2, 0.85, 1.4, 0, 1.45, -4.5, 0.05), 0.5, 0.5], [box(2.45, 0.12, 5.2, 0, 1.25, 1.9, 0.02, 0, 0.03), 0.6, 0.5], [box(0.08, 0.9, 4.6, -1.18, 1.75, 1.9, 0, 0, 0.35), 0.6, 0.4], [box(2.3, 1.1, 0.1, 0, 1.85, -0.7, 0.2), 0.6, 0.4]]; for (const [x, z] of [[-1.05, -4.2], [1.05, -4.2], [-1.05, 2.6], [-1.05, 3.8], [1.05, 3.8]]) P.push(...wheel(x, 0.52, z, 0.52, 0.3)); return build(P); }
/** Old sleeper, half sunk. */
export const sleeper = () => coloured([[box(2.5, 0.2, 0.26, 0, 0.04, 0), 0x4b4238]]);
/** Boulder of old crust pushed up by the ploughs. */
export function slab(seed = 3) { const r = new RNG(seed), g = new IcosahedronGeometry(0.5, 1), p = g.attributes.position; const h = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!h.has(k)) h.set(k, [r.range(0.8, 1.3), r.range(0.28, 0.5), r.range(0.8, 1.2)]); const s = h.get(k); p.setXYZ(i, p.getX(i) * s[0], p.getY(i) * s[1] + 0.12, p.getZ(i) * s[2]); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g; }

// ── The Char. Basalt breaks into six-sided columns; glass into blades.
const flat = (g) => { const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute('uv'); x.computeVertexNormals(); return x; };
/** A stand of basalt columns, broken off at different heights, about 7 m across and up to 6 m tall. */
export function columns(seed = 1) {
  const r = new RNG(seed), P = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = (i + (j & 1) * 0.5) * 0.92, z = j * 0.80, d = Math.hypot(x, z) / 3.6; if (d > 1 || r.next() < 0.10 + 0.45 * d * d) continue; const h = (1 - d ** 1.6) * r.range(3.4, 6.2) + r.range(0.3, 1.0); P.push(flat(at(new CylinderGeometry(0.50, 0.54, h, 6, 1), x + r.range(-0.04, 0.04), h / 2 - 0.3, z, r.range(-0.05, 0.05), Math.PI / 6 + r.range(-0.08, 0.08), r.range(-0.05, 0.05)))); }
  for (let i = 0; i < 9; i++) { const a = r.range(0, TAU), d = r.range(3.3, 5.4); P.push(flat(at(new CylinderGeometry(0.46, 0.5, r.range(0.8, 2.2), 6, 1), Math.cos(a) * d, 0.3, Math.sin(a) * d, Math.PI / 2, r.range(0, TAU), r.range(-0.2, 0.2)))); } const g = mergeGeometries(P); g.computeBoundingSphere(); return g;
}
/** Blades of black glass pushed up through the plain, leaning one way, up to 9 m. */
export function blades(seed = 2) {
  const r = new RNG(seed), P = []; for (let i = 0; i < 9; i++) { const h = i ? r.range(1.6, 6.5) : 9, w = h * r.range(0.11, 0.19), a = r.range(0, TAU), d = i ? r.range(0.8, 3.4) : 0, g = new CylinderGeometry(0.02, w, h, r.int(4, 6), 3), p = g.attributes.position, bend = new Map(); for (let k = 0; k < p.count; k++) { const y = p.getY(k), key = [p.getX(k).toFixed(3), y.toFixed(3), p.getZ(k).toFixed(3)].join(); if (!bend.has(key)) bend.set(key, [r.range(0.72, 1.25), r.range(0.72, 1.25)]); const b = bend.get(key); p.setXYZ(k, p.getX(k) * b[0], y, p.getZ(k) * b[1] * 0.55); } P.push(flat(at(g, Math.cos(a) * d, h * 0.44, Math.sin(a) * d, r.range(-0.18, 0.18), r.range(-0.7, 0.7), -0.26 + r.range(-0.2, 0.2)))); }
  const g = mergeGeometries(P); g.computeBoundingSphere(); return g;
}
/** Low cone of spatter around a vent. Its mouth and the cracks in its flank are ventGlow(). */
export function vent(seed = 5) {
  const r = new RNG(seed), g = mergeVertices(new CylinderGeometry(0.9, 3.4, 1.9, 18, 5, true).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.95, a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.16 * Math.sin(a * 2 + seed) + r.range(-0.10, 0.10); p.setXYZ(i, p.getX(i) * k, y - 0.25 + (y > 0.3 ? r.range(-0.12, 0.16) + (y > 1.7 ? 0.28 * Math.sin(a * 3 + 1) : 0) : 0), p.getZ(i) * k); } const x = flat(g); x.computeBoundingSphere(); return x;
}
export function ventGlow(seed = 5) { const r = new RNG(seed + 1), P = [flat(at(new CylinderGeometry(0.92, 0.92, 0.05, 14), 0, 1.05, 0))]; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + r.range(-0.4, 0.4), g = new BoxGeometry(1.5, 0.06, 0.09 + 0.08 * r.next()); P.push(flat(at(g, Math.cos(a) * 2.2, 0.76, Math.sin(a) * 2.2, 0, -a, -0.62))); } const g = mergeGeometries(P); g.computeBoundingSphere(); return g; }
/** Post of the Vesper's line: a rail driven into the glass, with a caged lamp on top. */
export const linePost = () => coloured([[box(0.09, 3.4, 0.12, 0, 1.7, 0), 0x2b2320], [box(0.36, 0.05, 0.36, 0, 3.72, 0), 0x211c1a], [box(0.30, 0.05, 0.30, 0, 3.40, 0), 0x211c1a], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [box(0.025, 0.32, 0.025, x * 0.14, 3.56, z * 0.14), 0x211c1a]), [box(0.6, 0.3, 0.6, 0, 0.1, 0), 0x2a2725]]);
export const linePostLamp = () => { const g = cyl(0.11, 0.26, 8, 0, 3.55, 0); g.computeBoundingSphere(); return g; };

/** Stand-in for a hauler train several hundred metres away: only its outline matters. 180 m long, front towards -Z. */
export function haulerSilhouette() { const c = 0x4e4a45, d = 0x2f2d2b, w = 0x8b857a, y = 0x9a6a14; const P = []; const car = (z, l, h = 7) => { P.push([box(13, 4.4, l, 0, h - 2.2, z), c], [box(9, 2.4, l - 4, 0, 1.4, z), d], [box(14, 0.5, l, 0, h, z), w]); }; car(-66, 50); car(-14, 46); car(34, 46); car(80, 40); P.push([box(12, 8, 34, 0, 11, -66), c], [box(8, 8, 9, 0, 18, -76), w], ...[-3.3, 3.3].flatMap((x) => [-58, -50].map((z) => [cyl(1.1, 8, 8, x, 19, z), d])), [cyl(4, 6, 14, -1, 10, -20), w], [cyl(3.4, 6, 14, 1, 10, -8), w], [box(1, 8, 1, -6, 11, 30), y], [box(1, 8, 1, 6, 11, 30), y], [box(14, 1.2, 1.4, 0, 15, 30), y], [box(9, 5, 12, 0, 9.5, 74), c], [box(6, 3, 8, 1, 8.5, 90), 0x7a3a18]); return coloured(P); }
export { TAU };
