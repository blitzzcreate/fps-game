// Basin Nine outside its walls: streets of flat white roofs either side, the brine works that stands over the town (graduation frames, boiler house, stacks), the ropeway with its
// buckets, and far behind, over the salt, the yard and the two stalled trains. Nothing scrolls. The four sections themselves belong to src/convoy; see free() for what is kept clear of them.
// The far houses are boxes: all their shutters, doors and plaster are one picture (tools/textures/env_town.py) and a shader that deals out its cells.
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, ShaderChunk, ShaderMaterial, TextureLoader, TorusGeometry, Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { LAYERS } from '../core/layers.js'; import { RNG, TAU, clamp, clamp01, damp, lerp, smoothstep } from '../core/math.js'; import { CARS4 } from '../world/layout.js';
import { at, box, cyl, haulerSilhouette, mound } from './shapes.js'; import { shadowMat } from './scatter.js'; import { TOWN, loadTower, towerMesh } from './office.js'; import { LAMP_GLSL, LIT, Mast, TownLights, WINDOW_GLOW } from './townlights.js';

/** Cells of town.webp: columns run on from row to row. */
export const CELL = { WALL: 0, ROOF: 16, ROOF2: 17, WORKS: 18, PLASTER: 19, OXIDE: 20, GALV: 21, TIMBER: 22, CORR: 23, THORN: 24, BRICK: 25, STRIPE: 26, BOARDS: 27, GREY: 28, IRON: 29, PAINT: 30, BRICK2: 31 };
const C = CELL, CW = 3.0, CH = 3.4; // metres a cell covers
/** Lowest visible top of the housefronts round the sections (section 16 promises 7 m), and the highest eye that still counts as standing in the street. */
export const WALL = 7.0, STREET = 3.4;
const SECTIONS = CARS4.map((c) => ({ id: c.id, half: c.size[0] / 2, z0: c.at[2] - c.size[2] / 2, z1: c.at[2] + c.size[2] / 2, z: c.at[2], lines: c.lines })), Z0 = Math.min(...SECTIONS.map((s) => s.z0)), Z1 = Math.max(...SECTIONS.map((s) => s.z1));
/** Half width of the town's own sections at a world z. */
export const halfAt = (z) => SECTIONS.find((s) => z <= s.z1 && z >= s.z0)?.half ?? 22;
/** Could something at (x, z) that reaches up to `top` show over the fronts to somebody in the street? Taken from the worst place to stand: right across the section from the front it is behind. */
export function peeks(x, z, top) { let see = false; for (const s of SECTIONS) { const dx = Math.max(Math.abs(x) - s.half, 0), dz = Math.max(z - s.z1, s.z0 - z, 0), across = dx > 0 ? 2 * s.half : s.z1 - s.z0; if (top > WALL + (Math.hypot(dx, dz) * (WALL - STREET)) / across) see = true; } return see; }
const inside = (p) => p.z > Z0 && p.z < Z1 && Math.abs(p.x) < halfAt(p.z);

// ── Geometry with cells. A part is [geometry, cell, tint = 1 (number or colour), sway = 0]; its picture is laid on in metres, from three sides.
function parts(list) {
  const _c = new Color(), gs = list.map(([g0, cell, tint = 1, sway = 0]) => {
    const g = g0.index ? g0.toNonIndexed() : g0; if (!g.attributes.normal) g.computeVertexNormals(); g.deleteAttribute('uv'); const p = g.attributes.position, m = g.attributes.normal, own = g.attributes.own, n = p.count, t = new Float32Array(n * 4), c = new Float32Array(n * 3); if (typeof tint === 'number') _c.setRGB(tint, tint, tint); else _c.set(...tint);
    const cells = Array.isArray(cell) ? cell : null; // [cell, u0, v0, width, height]: fitted to a panel instead
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(m.getX(i)), ay = Math.abs(m.getY(i)), az = Math.abs(m.getZ(i)); let u = ay > ax && ay > az ? x : ax > az ? z : x, v = ay > ax && ay > az ? z : y; if (cells) { u = (u - cells[1]) / cells[3]; v = (v - cells[2]) / cells[4]; } else { if (own) { u = own.getX(i); v = own.getY(i); } u /= CW; v /= CH; } t.set([u, v, cells ? cells[0] : cell, sway && y < sway ? (sway - y) * 0.16 : 0], i * 4); _c.toArray(c, i * 3); }
    g.setAttribute('tile', new BufferAttribute(t, 4)); g.setAttribute('color', new BufferAttribute(c, 3)); g.deleteAttribute('own'); return g; });
  const g = mergeGeometries(gs); g.computeBoundingSphere(); return g;
}
const _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), UP = new Vector3(0, 1, 0);
/** The picture goes round a tube and along it, in metres, instead of being thrown on it from three sides. */
const rolled = (g, r, h) => { const uv = g.attributes.uv, a = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { a[i * 2] = uv.getX(i) * TAU * r; a[i * 2 + 1] = uv.getY(i) * h; } g.setAttribute('own', new BufferAttribute(a, 2)); return g; };
/** Four-sided strut without ends. */
const bar = (x0, y0, z0, x1, y1, z1, t = 0.2) => { _a.set(x0, y0, z0); _b.set(x1, y1, z1); const l = _d.subVectors(_b, _a).length(), g = rolled(new CylinderGeometry(t * 0.7, t * 0.7, l, 4, 1, true), t * 0.7, l); g.rotateY(Math.PI / 4); return g.applyMatrix4(new Matrix4().compose(_a.add(_b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(UP, _d.normalize()), new Vector3(1, 1, 1))); };
const tube = (r0, r1, h, seg, x, y, z, ...a) => at(rolled(new CylinderGeometry(r0, r1, h, seg, 1, true), Math.max(r0, r1), h), x, y, z, ...a), cone = (r, h, seg, x, y, z) => at(rolled(new ConeGeometry(r, h, seg, 1, true), r, Math.hypot(r, h)), x, y, z);
const quad = (a, b, c, d) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3)); g.computeVertexNormals(); return g; };

// ── What stands on the roofs. Origin on the roof.
const tank = () => parts([...[-1, 1].flatMap((a) => [-1, 1].map((b) => [bar(a * 0.72, 0, b * 0.72, a * 0.66, 1.25, b * 0.66, 0.13), C.TIMBER])), [bar(-0.7, 0.15, 0.7, 0.7, 1.1, 0.7, 0.08), C.TIMBER], [bar(-0.7, 1.1, -0.7, 0.7, 0.15, -0.7, 0.08), C.TIMBER], [box(1.9, 0.12, 1.9, 0, 1.3, 0), C.TIMBER], [tube(0.88, 0.92, 1.7, 11, 0, 2.21, 0), C.GALV, 1.25], [cone(0.98, 0.34, 11, 0, 3.22, 0), C.GALV, 0.95], [tube(0.95, 0.95, 0.1, 11, 0, 2.6, 0), C.IRON, 2]]);
/** What stands out most, as it looks from more than a hundred metres. */
const trestleAway = () => { const H = PYLON_H, X = MAST; return parts([...[-1, 1].flatMap((s) => [-1, 1].map((k) => [bar(X + s * 1.15, 0, k * 1.5, X + s * 0.4, H + 0.5, k * 0.35, 0.28), C.TIMBER])), [box(3.8, 0.35, 0.35, 1.4, H + 0.42, 0), C.TIMBER], [bar(X - 0.9, 3, 0, X + 0.6, 9, 0, 0.2), C.TIMBER]]); };
/** A unit box without its underside, for shadows. */
const lidded = () => { const g = box(1, 1, 1, 0, 0.5, 0), ix = [...g.index.array]; ix.splice(18, 6); g.setIndex(ix); return g; };
const bucketAway = () => parts([[tube(0.95, 0.72, 1.0, 5, 0, -2.6, 0), C.PAINT, 0.9], [cone(0.9, 0.42, 5, 0, -1.95, 0), C.PLASTER, 1.1], [quad([-0.1, -2, 0], [0.1, -2, 0], [0.1, 0, 0], [-0.1, 0, 0]), C.IRON, 2]]);
const tankAway = () => parts([[box(1.5, 1.3, 1.5, 0, 0.65, 0), C.TIMBER, 0.7], [tube(0.9, 0.92, 1.8, 8, 0, 2.2, 0), C.GALV, 1.2], [cone(0.98, 0.34, 8, 0, 3.2, 0), C.GALV, 0.95]]);
const cistern = () => parts([[box(1.7, 1.15, 1.7, 0, 0.75, 0), C.GREY], [box(1.86, 0.12, 1.86, 0, 1.38, 0), C.PLASTER], [box(0.6, 0.12, 0.6, 0.35, 1.49, 0.3), C.OXIDE], [box(1.9, 0.2, 0.4, 0, 0.1, 0.6), C.PLASTER], [box(1.9, 0.2, 0.4, 0, 0.1, -0.6), C.PLASTER], [bar(0.93, 0, 0.4, 0.93, 1.0, 0.4, 0.07), C.GALV]]);
const stove = () => parts([[box(0.62, 0.9, 0.62, 0, 0.45, 0), C.PLASTER, 0.96], [tube(0.12, 0.12, 1.5, 5, 0, 1.6, 0), C.GALV, 0.55], [cone(0.32, 0.2, 6, 0, 2.52, 0), C.GALV, 0.6]]);
const hut = () => parts([[box(2.1, 2.2, 2.7, 0, 1.1, 0), C.PLASTER, 0.97], [at(new CylinderGeometry(1, 1, 1, 4, 1), 0, 2.3, 0, 0, Math.PI / 4, 0).scale(1.75, 0.16, 2.2), C.PLASTER], [quad([-0.45, 0.05, 1.36], [0.45, 0.05, 1.36], [0.45, 2.0, 1.36], [-0.45, 2.0, 1.36]), C.BOARDS]]);
const wash = () => { const P = [[bar(0, 0, -3, 0, 2.2, -3, 0.09), C.TIMBER], [bar(0, 0, 3, 0, 2.2, 3, 0.09), C.TIMBER], [bar(0, 2.1, -3, 0, 2.02, 3, 0.025), C.GREY]]; for (const [z, w, h, c, t] of [[-2.2, 1.25, 1.5, C.PLASTER, 1.2], [-0.95, 0.9, 1.0, C.GREY, 1.05], [0.05, 0.75, 1.15, C.STRIPE, 1], [1.05, 1.0, 1.45, C.PLASTER, 1.2], [2.2, 0.95, 0.8, C.OXIDE, [1.6, 2.2, 2.4]]]) for (const k of [0, 1]) { const y1 = 2.05 - (h * k) / 2, y0 = y1 - h / 2; P.push([quad([0, y0, z - w / 2], [0, y0, z + w / 2], [0, y1, z + w / 2], [0, y1, z - w / 2]), c, t, 2.05]); } return parts(P); };
const junk = () => parts([[box(0.8, 0.7, 0.8, -0.8, 0.35, 0.2, 0, 0.3), C.TIMBER], [box(0.65, 0.55, 0.65, -0.1, 0.28, 0.7, 0, -0.2), C.TIMBER, 1.2], [box(0.6, 0.5, 0.6, -0.7, 0.95, 0.25, 0, 0.7), C.TIMBER, 0.85], [tube(0.29, 0.29, 0.85, 7, 0.9, 0.43, -0.5), C.OXIDE], [cone(0.29, 0.01, 7, 0.9, 0.85, -0.5), C.IRON, 3], [box(1.3, 0.35, 0.9, 0.2, 0.18, -0.9), C.PLASTER, 0.9], [quad([-0.45, 0.36, -0.45], [0.85, 0.36, -0.45], [0.85, 0.62, -1.35], [-0.45, 0.62, -1.35]), C.IRON, 1.5]]);
/** Horn speakers of Head Office. */
const horns = () => parts([[tube(0.07, 0.1, 4.6, 6, 0, 2.3, 0), C.GALV, 0.8], [bar(0, 0.0, 0, 0, 0.3, 0, 0.5), C.GREY], ...[0.4, 3.3].flatMap((a) => [[at(new CylinderGeometry(0.42, 0.07, 0.75, 8, 1, true), Math.sin(a) * 0.55, 4.35, Math.cos(a) * 0.55, Math.PI / 2, a, 0, 1, 1, 1), C.PAINT, 0.9], [at(new CylinderGeometry(0.1, 0.13, 0.3, 6), Math.sin(a) * 0.12, 4.35, Math.cos(a) * 0.12, Math.PI / 2, a, 0), C.IRON]])]);

// ── The ropeway outside the walls: timber trestles, the cable, buckets that keep coming.
export const PYLON_H = 13.2;
const MAST = 2.5; // the mast stands beside the cable, which hangs from an arm: a bucket has to get past
const trestle = () => { const H = PYLON_H, P = [], X = MAST, h = (y) => 1.15 - (0.75 * y) / H, d = (y) => 1.5 - (1.15 * y) / H; for (const s of [-1, 1]) for (const k of [-1, 1]) P.push([bar(X + s * h(0), 0, k * d(0), X + s * h(H), H + 0.5, k * d(H), 0.26), C.TIMBER]); for (const [y0, y1] of [[0.6, 6.4], [6.4, 11.6]]) for (const k of [-1, 1]) P.push([bar(X - h(y0), y0, k * d(y0), X + h(y1), y1, k * d(y1), 0.13), C.TIMBER], [bar(X - h(y1), y1, k * d(y1), X + h(y1), y1, k * d(y1), 0.16), C.TIMBER], [bar(X + k * h(y0), y0, -d(y0), X + k * h(y1), y1, d(y1), 0.13), C.TIMBER]);
  P.push([box(3.8, 0.3, 0.3, 1.4, H + 0.42, 0.0), C.TIMBER], [bar(X - 0.4, H - 1.7, 0, 0.5, H + 0.3, 0, 0.16), C.TIMBER], [box(1.5, 0.1, 1.3, X, H + 0.6, 0), C.CORR], [tube(0.3, 0.3, 0.1, 9, 0, H + 0.08, 0, 0, 0, Math.PI / 2), C.IRON, 2], [box(0.12, 0.4, 0.5, 0.12, H + 0.2, 0), C.IRON, 2]); return parts(P); };
const bucket = () => parts([[tube(0.95, 0.72, 1.0, 7, 0, -2.6, 0), C.PAINT, 0.9], [cone(0.72, 0.01, 7, 0, -3.1, 0), C.IRON], [cone(0.9, 0.42, 7, 0, -1.95, 0), C.PLASTER, 1.1], [bar(0.95, -2.5, 0, 0.28, -0.35, 0, 0.1), C.IRON, 2], [bar(-0.95, -2.5, 0, -0.28, -0.35, 0, 0.1), C.IRON, 2], [box(0.6, 0.4, 0.34, 0, -0.15, 0), C.IRON, 2]]);
/** Cable paths outside, from where the sections' own lines enter and leave (layout): lists of [x, y, z]; the first and last point may be a hole in a wall. dir 1: buckets run from the first point to the last. */
export function routes() {
  const S = Object.fromEntries(SECTIONS.flatMap((s) => (s.lines ?? []).map((l) => [l.id, l.pts.map(([x, y, z]) => [x, y, z + s.z])]))), R = [], H = PYLON_H; const first = (id) => S[id]?.[0], last = (id) => S[id]?.at(-1);
  const away = (p, reach, n) => { const s = Math.sign(p[0]); return [p, ...Array.from({ length: n }, (_, i) => [s * (Math.abs(p[0]) + 12 + (i * (reach - 12)) / Math.max(1, n - 1)), H, p[2]])]; };
  if (first('a')) { const p = first('a'), q = []; for (let i = 0; i < 27; i++) q.push([p[0] - 60 * smoothstep(5, 27, i), H, p[2] + 14 + i * 38]); R.push({ pts: [...q.reverse(), p] }); }
  const link = (p, q, d) => { if (p && q) R.push({ pts: [p, [p[0] - d, H, p[2]], [q[0] - d, H, q[2]], q] }); }; link(last('a'), first('b'), 11); link(last('b'), first('d'), 12);
  for (const [id, n] of [['c', 6], ['e', 6], ['f', 6]]) { if (first(id)) R.push({ pts: away(first(id), 165, n).reverse() }); if (last(id)) R.push({ pts: away(last(id), 165, n) }); }
  for (const r of R) { r.len = [0]; for (let i = 1; i < r.pts.length; i++) r.len.push(r.len[i - 1] + Math.hypot(...r.pts[i].map((v, k) => v - r.pts[i - 1][k]))); r.total = r.len.at(-1); } return R;
}
const ROUTES = routes(), SPACING = 12, SPEED = 3;
/** Horizontal distance from the nearest cable. */
export function cableDist(x, z) { let best = 1e9; for (const r of ROUTES) for (let i = 1; i < r.pts.length; i++) { const [ax, , az] = r.pts[i - 1], [bx, , bz] = r.pts[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return best; }

// ── The brine works. World coordinates.
/** Mouths of the stacks. */
export const STACKS = [[31, 58, -86, 1.55], [43, 54, -86, 1.5], [55, 50, -86, 1.45], [-29, 45, -62, 1.3]];
/** Safety valves on the roof of the boiler house and the engine house, in the order they lift. */
export const VALVES = [[37, 21.6, -70], [49, 21.6, -58], [37, 21.6, -58], [49, 21.6, -70], [31, 18.6, -52], [55, 18.6, -76], [-34, 15.6, -57], [-34, 15.6, -67]];
/** Graduation frames: x0, z0, x1, z1 of the axis, height. */
export const FRAMES = [[-46, -44, -136, -44, 14.5], [-46, -78, -136, -78, 14.5], [84, -44, 164, -44, 14.5], [-96, -198, 78, -198, 17]];
/** Ground kept for the works: x0, x1, z0, z1. */
const PLOTS = [[22, 72, -98, -38], [-142, -21, -90, -36], [78, 170, -53, -35], [-102, 84, -208, -188], [74, 176, -188, -108]];
function frame(P, [x0, z0, x1, z1, H]) { // a wall of blackthorn in a timber frame: brine trickles down it and the wind takes the water
  const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, n = Math.round(L / 5), w = (y) => 4.4 - (1.9 * y) / H, pt = (t, s, y) => [x0 + ux * t - uz * s, y, z0 + uz * t + ux * s], seg = (a, b, t, c = C.TIMBER, k = 1) => P.push([bar(...a, ...b, t), c, k]);
  for (const s of [-1, 1]) { const q = [pt(0, s * (w(1.4) - 0.5), 1.4), pt(L, s * (w(1.4) - 0.5), 1.4), pt(L, s * (w(H) - 0.5), H - 0.6), pt(0, s * (w(H) - 0.5), H - 0.6)]; P.push([quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]])), C.THORN, [1.15, 1.02, 0.9]]); }
  for (const t of [0, L]) { const q = [pt(t, -w(1.4) + 0.5, 1.4), pt(t, w(1.4) - 0.5, 1.4), pt(t, w(H) - 0.5, H - 0.6), pt(t, -w(H) + 0.5, H - 0.6)]; P.push([quad(...q), C.THORN, [1.15, 1.02, 0.9]]); }
  for (let i = 0; i <= n; i++) { const t = (i * L) / n; for (const s of [-1, 1]) { seg(pt(t, s * w(0), 0), pt(t, s * w(H), H + 1.0), 0.3); if (i % 2 === 0) seg(pt(t, s * (w(0) + 2.6), 0), pt(t, s * w(8), 8), 0.24); if (i < n) { const t1 = ((i + 1) * L) / n; seg(pt(t, s * w(i & 1 ? 1 : 7), i & 1 ? 1 : 7), pt(t1, s * w(i & 1 ? 7 : 1), i & 1 ? 7 : 1), 0.18); } } }
  for (const s of [-1, 1]) { for (const y of [1.2, 5.2, 9.4, H]) seg(pt(0, s * w(y), y), pt(L, s * w(y), y), 0.24); seg(pt(0, s * w(H), H + 1.0), pt(L, s * w(H), H + 1.0), 0.12); }
  { const c = pt(L / 2, 0, 0), ry = Math.atan2(-uz, ux); P.push([box(L, 0.2, w(H) * 2 + 0.6, c[0], H, c[2], 0, ry), C.TIMBER, 1.15], [box(L, 0.55, 1.1, c[0], H + 0.55, c[2], 0, ry), C.TIMBER, 0.8], [box(L + 2, 0.25, w(0) * 2 + 1.6, c[0], 0.5, c[2], 0, ry), C.TIMBER, 0.6]); }
}
function stack(P, [x, H, z, r], k) { const R0 = r * 1.75, seg = 18, rad = (y) => lerp(R0, r, y / H); const ring = (y, h, o, c, t) => P.push([tube(rad(y + h / 2) + o, rad(y - h / 2) + o, h, seg, x, y, z), c, t]); ring(H * 0.38, H * 0.76, 0, k ? C.BRICK : C.BRICK2, k ? 1 : 1.9); ring(H * 0.88, H * 0.24, 0, C.IRON, 1.6); ring(H * 0.70, 5.2, 0.03, C.PAINT, 1.12); ring(H * 0.70 - 3, 0.9, 0.05, C.OXIDE, 1.1); for (const y of [H - 0.8, H - 2.2]) ring(y, y > H - 1 ? 1.6 : 0.5, y > H - 1 ? 0.28 : 0.45, C.BRICK, 0.55); for (const y of [0.2, 0.33, 0.46, 0.58]) ring(H * y, 0.22, 0.05, C.IRON, 1.4); P.push([box(R0 * 2.6, 5, R0 * 2.6, x, 2.5, z), C.BRICK], [at(new CylinderGeometry(r * 0.99, r * 0.99, 0.05, seg), x, H - 0.4, z), C.IRON, 0.3]);
  { const y = H * 0.80, q = rad(y) + 1.0; P.push([at(new CylinderGeometry(q, q, 0.08, 14), x, y, z), C.IRON, 2], [at(new TorusGeometry(q, 0.035, 3, 14), x, y + 1.05, z, Math.PI / 2), C.IRON, 2]); } for (const s of [-0.22, 0.22]) P.push([bar(x + s, 5, z + rad(5) + 0.18, x + s, H, z + rad(H) + 0.18, 0.06), C.IRON, 2]); }
/** A wall of bays, each `bw` wide and `bh` high, all the same cell. */
const bays = (P, x0, z0, x1, z1, y0, rows, bh, bw, cell, tint = 1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / bw)); const g = quad([x0, y0, z0], [x1, y0, z1], [x1, y0 + rows * bh, z1], [x0, y0 + rows * bh, z0]), t = [[0, 0], [n, 0], [n, rows], [0, 0], [n, rows], [0, rows]]; P.push([g, cell, tint, 0, t]); };
function works() {
  const P = [], put = (g, c, t) => P.push([g, c, t]); STACKS.forEach((s, i) => stack(P, s, i !== 1)); FRAMES.forEach((f) => frame(P, f));
  // The boiler house: two gables side by side, a clerestory along each ridge, four boilers' worth of pipework on top.
  { const x0 = 26, x1 = 60, z0 = -94, z1 = -46, h = 11.6, mid = 43; bays(P, x0, z0, x0, z1, 0, 2, 5.8, 5, C.WORKS); bays(P, x0, z1, x1, z1, 0, 2, 5.8, 5, C.WORKS); bays(P, x1, z1, x1, z0, 0, 2, 5.8, 5, C.WORKS); bays(P, x1, z0, x0, z0, 0, 2, 5.8, 5, C.WORKS);
    for (const a of [x0, mid]) { const b = a + 17, c = a + 8.5, r = h + 4.6; for (const [z, s] of [[z0, -1], [z1, 1]]) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(s > 0 ? [a, h, z, b, h, z, c, r, z] : [b, h, z, a, h, z, c, r, z]), 3)); put(g, C.BRICK); } put(quad([a - 0.5, h - 0.25, z1 + 0.5], [c, r, z1 + 0.5], [c, r, z0 - 0.5], [a - 0.5, h - 0.25, z0 - 0.5]), C.CORR, 0.82); put(quad([c, r, z1 + 0.5], [b + 0.5, h - 0.25, z1 + 0.5], [b + 0.5, h - 0.25, z0 - 0.5], [c, r, z0 - 0.5]), C.CORR, 0.82);
      put(box(3.4, 1.9, 40, c, r + 0.4, -70), C.BOARDS, 0.9); put(box(4.4, 0.18, 41, c, r + 1.4, -70), C.CORR, 0.75); put(box(0.5, 0.5, 48.6, b, h - 0.1, -70), C.IRON, 1.6); }
    for (const [x, y, z] of VALVES.slice(0, 6)) { put(tube(0.16, 0.16, 4.6, 7, x, y - 2.3, z), C.OXIDE); put(tube(0.42, 0.42, 1.0, 8, x, y - 3.6, z), C.GALV, 0.8); put(tube(0.26, 0.16, 0.4, 7, x, y - 0.1, z), C.IRON, 2); }
    for (const [z, r] of [[-50.5, 0.55], [-49.0, 0.4], [-47.6, 0.3]]) { put(tube(r, r, 30, 10, 43, 17.6, z, 0, 0, Math.PI / 2), z < -50 ? C.PAINT : C.OXIDE); } for (const x of [31, 39, 47, 55]) for (const z of [-51.2, -47.2]) put(bar(x, 11, z, x, 17.4, z, 0.24), C.IRON, 2); for (const x of [30, 56]) { put(tube(0.55, 0.55, 17.6, 10, x, 8.8, -44.6), C.PAINT, 0.95); put(bar(x, 17.4, -44.6, x, 17.6, -50, 0.5), C.PAINT, 0.95); }
    // Steam mains to the works inside the walls, on a bridge.
    for (const [y, z, r, c] of [[13.4, -73.2, 0.5, C.PAINT], [13.4, -74.8, 0.36, C.OXIDE]]) put(tube(r, r, 8.4, 9, 22.2, y, z, 0, 0, Math.PI / 2), c); for (const s of [-1, 1]) { put(bar(18, 12.7, -74 + s * 1.5, 26, 12.7, -74 + s * 1.5, 0.22), C.IRON, 2); put(bar(18, 14.6, -74 + s * 1.5, 26, 14.6, -74 + s * 1.5, 0.16), C.IRON, 2); for (let i = 0; i < 4; i++) put(bar(18 + i * 2, i & 1 ? 14.6 : 12.7, -74 + s * 1.5, 20 + i * 2, i & 1 ? 12.7 : 14.6, -74 + s * 1.5, 0.1), C.IRON, 2); } }
  // Coal bunker, brine tanks, the engine house on the left.
  put(box(9, 8, 26, 66, 4, -72), C.BRICK2, 1.5); put(box(9.6, 0.4, 26.6, 66, 8.1, -72), C.CORR, 0.7); for (const [x, z, r, h] of [[-37, -48, 5.6, 9.5], [-37, -84, 5.0, 8.5], [66, -46, 5.6, 11]]) { put(tube(r, r, h, 24, x, h / 2, z), C.PAINT, 0.92); put(cone(r + 0.2, 1.5, 24, x, h + 0.7, z), C.GALV, 0.8); for (const y of [0.32, 0.64, 0.97]) put(tube(r + 0.06, r + 0.06, 0.2, 24, x, h * y, z), C.IRON, 2); put(tube(r + 0.03, r + 0.03, 1.6, 24, x, h * 0.80, z), C.OXIDE); }
  { const x0 = -41, x1 = -27, z0 = -72, z1 = -52, h = 9.6; bays(P, x1, z1, x1, z0, 0, 2, 4.8, 4, C.WORKS); bays(P, x0, z0, x0, z1, 0, 2, 4.8, 4, C.WORKS); bays(P, x0, z1, x1, z1, 0, 2, 4.8, 4.6, C.WORKS); bays(P, x1, z0, x0, z0, 0, 2, 4.8, 4.6, C.WORKS); put(box(14.8, 0.5, 20.8, -34, h + 0.2, -62), C.PLASTER, 0.95); put(box(10, 1.6, 15, -34, h + 1.2, -62), C.BOARDS, 0.9); put(box(11, 0.2, 16, -34, h + 2.1, -62), C.CORR, 0.75); for (const z of [-57, -67]) { put(tube(0.15, 0.15, 4, 7, -34, 13.6, z), C.OXIDE); put(tube(0.24, 0.15, 0.4, 7, -34, 15.5, z), C.IRON, 2); } }
  for (const z of [-44, -78]) { put(tube(0.34, 0.34, 10, 8, -41, 15.4, z, 0, 0, Math.PI / 2), C.OXIDE); put(tube(0.34, 0.34, 15.4, 8, -36.2, 7.7, z), C.OXIDE); }
  // The salt store: an elevator tower, a conveyor on legs, and the heaps it makes (added by the scene).
  { const x = 86, z = -118, H = 33; for (const a of [-1, 1]) for (const b of [-1, 1]) put(bar(x + a * 3.4, 0, z + b * 3.4, x + a * 2.4, H, z + b * 2.4, 0.42), C.TIMBER, 0.9); for (let k = 0; k < 6; k++) { const y = k * 5.5, y1 = y + 5.5, w = (q) => 3.4 - q / H; for (const s of [-1, 1]) { put(bar(x - w(y), y, z + s * w(y), x + w(y1), y1, z + s * w(y1), 0.2), C.TIMBER, 0.9); put(bar(x + s * w(y), y, z - w(y), x + s * w(y1), y1, z + w(y1), 0.2), C.TIMBER, 0.9); put(bar(x - w(y1), y1, z + s * w(y1), x + w(y1), y1, z + s * w(y1), 0.24), C.TIMBER, 0.9); put(bar(x + s * w(y1), y1, z - w(y1), x + s * w(y1), y1, z + w(y1), 0.24), C.TIMBER, 0.9); } } put(box(7.4, 5.4, 7.4, x, H + 2, z), C.CORR, 0.9); put(box(8.2, 0.4, 8.2, x, H + 4.9, z), C.OXIDE); put(box(2.6, H, 1.6, x, H / 2, z), C.CORR, 0.8);
    put(box(2.6, 2.4, 62, x + 31, 25.5, z - 22.6, 0, Math.atan2(14, -10.2)), C.CORR, 0.86); for (let i = 0; i < 4; i++) { const px = x + 12 + i * 14, pz = z - 9 - i * 10.2; for (const s of [-1.4, 1.4]) put(bar(px + s * 1.6, 0, pz, px + s * 0.6, 24.4, pz, 0.3), C.TIMBER, 0.9); put(bar(px - 1.6, 10, pz, px + 1.6, 10, pz, 0.2), C.TIMBER); } }
  return P;
}
/** The heaps of the salt store. */
const HEAPS = [[112, -136, 21, 15], [139, -154, 27, 20], [105, -166, 17, 12], [160, -128, 18, 12.5]];
/** The yard, a kilometre behind, and the trains beyond it: grey shapes in the haze. */
export const YARD_Z = 1240;
function behind() {
  const P = [], z0 = YARD_Z, put = (g, t) => P.push([g, C.GREY, t]); const dark = [0.22, 0.21, 0.20], mid = [0.62, 0.59, 0.55], red = [0.42, 0.17, 0.12];
  put(box(34, 5, 150, 0, 2.5, z0), mid); put(box(33, 9, 52, 0, 4.5, z0 - 22), dark); // walls and the transfer shed
  { const z = z0 - 112; for (const a of [-1, 1]) for (const b of [-1, 1]) put(box(1.1, 30, 1.1, a * 4.4, 15, z + b * 4.4), dark); for (const y of [7, 14, 21, 28]) { put(box(9.5, 0.7, 0.7, 0, y, z - 4.4), dark); put(box(0.7, 0.7, 9.5, 4.4, y, z), dark); } put(box(12.5, 7.5, 12.5, 0, 25, z), red); put(box(14, 0.9, 14, 0, 29.4, z), dark); put(box(17, 0.8, 0.8, 0, 33, z), dark); put(box(1, 9, 1, 0, 34, z), dark); put(box(5, 1.2, 0.5, 5.8, 36.2, z, 0, 0, 0.6), red); put(box(5, 1.2, 0.5, -5.8, 35.4, z, 0, 0, 0.5), red); } // Dispatch's tower
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * 83, z = z0 + 140 - i * 100; put(box(0.9, 28, 0.9, x, 14, z), dark); put(box(4, 0.8, 4, x, 27.6, z), dark); }
  for (let i = 0; i < 4; i++) put(at(new CylinderGeometry(4.3, 4.3, 30, 10), -62 + (i & 1) * 8.8, 15, z0 - 190 + (i >> 1) * 8.8), mid); put(box(9.5, 45, 8, -62, 22.5, z0 - 200), mid); put(box(32, 11, 110, 74, 5.5, z0 - 260), mid); put(tube(1.5, 2.7, 53, 8, 80, 26.5, z0 - 216), red); put(box(13, 17, 15, 138, 23, z0 + 4), mid);
  for (let i = 0; i < 16; i++) { const s = i & 1 ? 1 : -1; put(box(3, 3.8, 58, s * (62 + (i >> 1) * 11.2), 1.9, z0 - 150 + ((i * 97) % 260)), i % 3 ? red : dark); }
  for (const [x, z, ry, s] of [[-196, z0 + 820, -0.98, 1.15], [186, z0 + 1010, 1.05, 1.15]]) { const g = haulerSilhouette(); g.deleteAttribute('color'); g.scale(s, s, s); g.rotateY(ry); g.translate(x, 0, z); put(g, [0.24, 0.225, 0.21]); } return parts(P);
}

// ── Where the houses stand.
/** Is this rectangle (centre, half sizes) outside the sections, the works, the railway and the ropeway's trestles? */
export function free(x, z, hx, hz) {
  const hit = (x0, x1, z0, z1) => x + hx > x0 && x - hx < x1 && z + hz > z0 && z - hz < z1; for (const s of SECTIONS) if (hit(-s.half - 4, s.half + 4, s.z0 - 4, s.z1 + 4)) return false; for (const p of PLOTS) if (hit(...p)) return false;
  if (hit(28, 47, 52, 2000) || hit(-15, 28, Z1, 2000)) return false; /* the main line and the road to the yard */ for (const r of ROUTES) for (const [px, py, pz] of r.pts) if (py === PYLON_H ? hit(px - 4.2, px + 4.2, pz - 4.2, pz + 4.2) : hit(px - 13, px + 13, pz - 2.6, pz + 2.6)) return false; return true;
}
export const FIRST = 36, PITCH = 28.5, LANE = 7; // outer edge of the first row of houses; from block to block; width of a street
function streets(r) {
  const H = []; const run = (x0, x1, front, wide) => { let z = 262; while (z > -372) { const n = r.int(5, 8), two = r.next(), top = two < 0.36 ? 1 : two < 0.90 ? 2 : 3; for (let i = 0; i < n; i++) { const w = r.range(6.4, 9.6) * wide, zc = z - w / 2; z -= w; const x = (x0 + x1) / 2, hx = Math.abs(x1 - x0) / 2; const e = Math.hypot(x / 236, (zc + 48) / (300 + 26 * Math.sin(x * 0.05))); if (e > 1 + r.range(-0.10, 0.03) || r.next() < 0.035 + 0.10 * Math.max(0, e - 0.6) || !free(x, zc, hx, w / 2)) continue; let st = r.next() < 0.2 ? clamp(top + r.sign(), 1, 3) : top; if (st === 3 && r.next() < 0.45) st = 2; const y = st * 3.4 + (st === 1 ? 0.6 : 0.4) + r.range(-0.15, 0.15); H.push({ x, z: zc, w: hx * 2, d: w, y, st, seed: r.next(), front }); } z -= LANE; } };
  for (const s of [-1, 1]) { // the first row fills whatever is left between the fronts and the first street
    for (const q of [{ z0: Z1 + 8, z1: 262, h: 15 }, ...SECTIONS.map((c) => ({ z0: c.z0, z1: c.z1, h: c.half })), { z0: -372, z1: Z0 - 10, h: -4 }]) { const a = q.h + 5; let z = q.z1 - r.range(0, 3); while (z > q.z0 + 5) { const w = Math.min(r.range(6.4, 10), z - q.z0), zc = z - w / 2; z -= w + (r.next() < 0.12 ? 4 : 0); const x = (s * (a + FIRST)) / 2, hx = (FIRST - a) / 2; if (w < 5 || !free(x, zc, hx, w / 2)) continue; const st = r.next() < 0.22 ? 1 : r.next() < 0.80 ? 2 : 3; H.push({ x, z: zc, w: hx * 2, d: w, y: st * 3.4 + (st === 1 ? 0.6 : 0.4) + r.range(-0.15, 0.15), st, seed: r.next(), front: s }); } }
    for (let k = 0; k < 7; k++) { const x = FIRST + LANE + k * PITCH, far = k < 3 ? 1 : k < 5 ? 1.5 : 2; run(s * x, s * (x + 9.4), -s, far); run(s * (x + 12.1), s * (x + PITCH - LANE), s, far); }
  } return H;
}

// ── Shaders. Both materials take their colour from the cells and leave everything else to three's standard one.
const TEX = /* glsl */`uniform sampler2D tTown; uniform vec4 uTurn;
/** uv in cells, v up; repeats within the cell. */
vec3 townTex(vec2 uv, float cell) { vec2 gx = dFdx(uv), gy = dFdy(uv); float m = 0.004 + min(0.30, max(length(gx), length(gy)) * 0.5); vec2 f = clamp(fract(uv), m, 1.0 - m), k = vec2(0.125, 0.25), o = vec2(mod(cell, 8.0), floor(cell * 0.125 + 0.001)); return textureGrad(tTown, (o + vec2(f.x, 1.0 - f.y)) * k, gx * k * vec2(1.0, -1.0), gy * k * vec2(1.0, -1.0)).rgb; }`;
const inject = (s, a, b) => { if (!s.includes(a)) console.warn('[town] three.js changed:', a); return s.replace(a, b); };
const paintMat = (u) => { const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: DoubleSide }); m.customProgramCacheKey = () => 'town_paint'; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
  s.vertexShader = inject(inject(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 tile; varying vec3 vTile; uniform float uT;'), '#include <begin_vertex>', `#include <begin_vertex>
	vTile = tile.xyz;
	#ifdef USE_INSTANCING
	transformed.x += tile.w * (sin(uT * 1.7 + instanceMatrix[3].x + position.z * 0.9) + 0.6 * sin(uT * 2.9 + instanceMatrix[3].z)) * 1.1;
	#endif`); s.fragmentShader = inject(inject(s.fragmentShader, '#include <common>', `#include <common>\nvarying vec3 vTile; ${TEX}`), '#include <map_fragment>', 'diffuseColor.rgb *= townTex(vTile.xy, floor(vTile.z + 0.5));'); }; return m; };
const houseMat = (u) => { const m = new MeshStandardMaterial({ roughness: 0.93 }); m.customProgramCacheKey = () => 'town_house'; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
  s.vertexShader = inject(inject(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 iHouse; varying vec3 vLoc; flat varying vec4 vDim; flat varying vec3 vFace;'), '#include <begin_vertex>', /* glsl */`
	float hIn = abs(position.x) > 0.75 ? 1.0 : 0.0; vec2 hSide = vec2(sign(position.x), sign(position.z)); vec2 hHalf = iHouse.xy * 0.5 - hIn * 0.24;
	vec3 transformed = vec3(hSide.x * hHalf.x, position.y < 0.5 ? 0.0 : position.y < 1.5 ? iHouse.z + 0.45 : iHouse.z, hSide.y * hHalf.y); vLoc = transformed; vDim = iHouse; vFace = normal;`);
  s.fragmentShader = inject(s.fragmentShader, '#include <common>', /* glsl */`#include <common>
varying vec3 vLoc; flat varying vec4 vDim; flat varying vec3 vFace; ${TEX} ${ATMO_GLSL} float hSun = 1.0; uniform float uLit; vec3 hGlow = vec3(0.0);
float h1(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`);
  s.fragmentShader = inject(s.fragmentShader, '#include <map_fragment>', /* glsl */`{
	vec3 F = vFace; float sd = vDim.w * 91.7, y = vLoc.y, roofY = vDim.z; vec3 c;
	if (F.y > 0.5) {
		vec2 in_ = vDim.xy * 0.5 - 0.24;
		if (y > roofY + 0.2) c = townTex(vLoc.xz / 2.7, 19.0) * 1.04;
		else { float two = step(0.55, h1(vec3(sd, 3.0, 8.0))); vec2 uv = vLoc.xz / 5.6 + vec2(sd, sd * 1.7); if (h1(vec3(sd, 7.0, 2.0)) > 0.5) uv = uv.yx; c = townTex(uv, 16.0 + two);
			vec2 e = in_ - abs(vLoc.xz); float edge = max(min(e.x, e.y), 0.0); /* thin roofs far away are sampled a little outside themselves */ c *= 1.0 - 0.26 * exp(-edge / 0.30); // damp and dirt gather along the foot of the parapet
			vec3 L = uAtmo[2].xyz; L.xz = vec2(uTurn.x * L.x - uTurn.y * L.z, uTurn.x * L.z + uTurn.y * L.x); vec2 q = in_ - abs(vLoc.xz + L.xz / max(L.y, 0.1) * 0.45); hSun = smoothstep(-0.03, 0.03, min(q.x, q.y)); }
	} else {
		bool side = abs(F.x) > 0.5; float W = side ? vDim.y : vDim.x, s = (side ? -F.x * vLoc.z : F.z * vLoc.x) + W * 0.5, n = max(1.0, floor(W / 3.0 + 0.5)), st = max(1.0, floor(roofY / 3.4 + 0.1)); vec2 uv = vec2(s / W * n, y / roofY * st); vec2 b = floor(uv);
		if (y > roofY) c = townTex(vec2(s / 3.0, y / 3.4), 19.0) * (y > roofY + 0.36 ? 1.06 : 0.93);
		else { float h = h1(vec3(b.x + sd, b.y * 7.0 + F.x * 3.0 + F.z * 5.0, sd * 0.37)), cell;
			if (!side) cell = h < 0.60 ? 0.0 : h < 0.86 ? 1.0 : 4.0; // party walls
			else if (b.y > 0.5) cell = h < 0.13 ? 0.0 : h < 0.19 ? 1.0 : h < 0.44 ? 2.0 : h < 0.66 ? 3.0 : h < 0.74 ? 4.0 : h < 0.88 ? 5.0 : h < 0.94 ? 6.0 : 7.0;
			else cell = h < 0.10 ? 8.0 : h < 0.32 ? 9.0 : h < 0.50 ? 10.0 : h < 0.70 ? 11.0 : h < 0.75 ? 12.0 : h < 0.84 ? 13.0 : h < 0.94 ? 14.0 : 15.0;
			c = townTex(uv, cell); float g = dot(c, vec3(0.3, 0.6, 0.1)), red = clamp((c.r - c.g * 1.7) * 9.0, 0.0, 1.0); c = mix(c, mix(vec3(g) * vec3(1.35, 1.02, 0.86), c, 0.25 + 0.9 * h1(vec3(sd, 1.0, 5.0))), red); // some shutters have had more sun than others
			if (uLit > 0.0) { // after dark: the shutters are up and there is lamplight behind them, house by house (townlights.js). A window is a rectangle here and not the picture's, so that it keeps its light when it is smaller than a pixel
				vec3 win = cell == 2.0 || cell == 3.0 || cell == 7.0 ? vec3(0.5, 0.53, 1.0) : cell == 5.0 ? vec3(0.5, 0.52, 1.2) : cell == 10.0 ? vec3(0.73, 0.49, 0.8) : cell == 11.0 || cell == 14.0 ? vec3(0.5, 0.50, 1.0) : vec3(0.0); // where in the cell, and how wide
				if (!side) win = h1(vec3(sd * 7.0, b.x, b.y + 3.0)) < 0.36 ? vec3(0.5, 0.52, 0.9) : vec3(0.0); // at supper the end walls have windows too: by day nobody sees that they are painted shut

				if (win.z > 0.0) { vec2 w = max(fwidth(uv), vec2(1e-4)), h2 = vec2(0.175 * win.z, 0.21), d2 = h2 - abs(fract(uv) - win.xy), k2 = clamp(d2 / w + 0.5, 0.0, 1.0) * sqrt(min(vec2(1.0), 2.0 * h2 / w)); // the root: a point of light far off looks brighter than it is
					 float ho = h1(vec3(sd, 5.0, 1.0)), bh = h1(vec3(b.x + sd * 3.0, b.y * 5.0, F.x)), on = smoothstep(0.0, 0.06, uLit * 1.06 - ho * 0.8 - bh * 0.2) * step(h1(vec3(bh * 91.0, sd, 2.0)), LIT_SHARE);
					vec2 bar = smoothstep(0.004, 0.014, abs(fract(uv) - win.xy - vec2(0.0, 0.05))); hGlow += LAMP_COL * WINDOW_L * k2.x * k2.y * on * mix(0.55, 1.25, bh) * mix(1.0, bar.x * bar.y, smoothstep(0.02, 0.006, w.x)) * mix(vec3(1.0), vec3(1.0, 0.86, 0.66), h); }
				hGlow += LAMP_COL * c * 0.10 * uLit * exp(-y / 2.4); }
			c *= 1.0 - 0.22 * exp(-max(roofY - y, 0.0) / 0.5) * h1(vec3(floor(s * 2.3) + sd, 2.0, 9.0)); }
		c *= mix(0.72, 1.0, smoothstep(0.0, 5.0, y)); // narrow streets see little sky
	}
	c *= mix(vec3(1.02, 1.01, 1.0), vec3(0.90, 0.865, 0.80), h1(vec3(sd, 4.0, 4.0)) * h1(vec3(sd, 6.0, 1.0)) * 1.2); diffuseColor.rgb *= c; }`);
  s.fragmentShader = inject(s.fragmentShader.replaceAll('LAMP_COL', LAMP_GLSL).replace('LIT_SHARE', LIT.toFixed(2)).replace('WINDOW_L', WINDOW_GLOW.toFixed(2)), '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hGlow;'); s.fragmentShader = inject(s.fragmentShader, '#include <lights_fragment_begin>', ShaderChunk.lights_fragment_begin.replace('directLight.color *= hpSunShadow2(', 'directLight.color *= hSun * hpSunShadow2(')); }; return m; };
/** Box with a parapet. position: x, z = +-0.5 (+-1 for the inner side of the parapet), y = 0 ground, 1 top of the parapet, 2 roof. */
function houseGeo() {
  const p = [], n = [], q = (a, b, c, d, N) => { for (const v of [a, b, c, a, c, d]) p.push(...v); for (let i = 0; i < 6; i++) n.push(...N); }, o = 0.5, i = 1;
  for (const [N, a, b] of [[[0, 0, 1], [-1, 1], [1, 1]], [[1, 0, 0], [1, 1], [1, -1]], [[0, 0, -1], [1, -1], [-1, -1]], [[-1, 0, 0], [-1, -1], [-1, 1]]]) { const v = ([x, z], k, y) => [x * k, y, z * k]; q(v(a, o, 0), v(b, o, 0), v(b, o, 1), v(a, o, 1), N); q(v(a, o, 1), v(b, o, 1), v(b, i, 1), v(a, i, 1), [0, 1, 0]); q(v(b, i, 2), v(a, i, 2), v(a, i, 1), v(b, i, 1), N.map((x) => -x)); }
  q([-i, 2, i], [i, 2, i], [i, 2, -i], [-i, 2, -i], [0, 1, 0]); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); return g;
}
/** Shadows of the things on a roof, on that roof. */
const roofShadowMat = (u) => { const m = shadowMat(u); m.vertexShader = m.vertexShader.replace('w.xz -= L.xz / max(L.y, 0.06) * w.y; w.y = 0.02 +', 'float b = instanceMatrix[3].y; w.xz -= L.xz / max(L.y, 0.06) * (w.y - b); w.y = b + 0.02 +'); return m; };

// ── Steam: puffs that are born at a mouth, rise, swell and thin out. One draw for all of them.
const PUFF_VERT = /* glsl */`${ATMO_GLSL} attribute vec4 iPos, iLife, iSize; uniform float uT, uShow, uP, uFrames; uniform vec2 uVent, uWind; varying vec2 vUv; varying vec3 vRay; varying vec4 vK;
void main() { // iPos: mouth, kind (0 stove, 1 stack, 2 safety valve, 3 off the frames)   iLife: phase, seconds, rise, order of lifting   iSize: width at the mouth, at the end, seed, -
  float kind = iPos.w, age = fract(uT / iLife.y + iLife.x), born = uT - age * iLife.y, rel = kind > 0.5 && kind < 2.5 ? smoothstep(0.0, 1.0, born - uVent.x - iLife.w * 0.9) * (1.0 - smoothstep(uVent.y * 0.55, uVent.y, born - uVent.x)) : 0.0; // a puff keeps the strength it was let go with
  float on = 0.42, H = 1.0, W = 1.0; if (kind > 0.5 && kind < 1.5) { on = 0.20 + 0.75 * smoothstep(0.0, 0.7, uP); H = 0.55 + 0.75 * uP; W = 0.55 + 0.85 * uP; } else if (kind > 1.5 && kind < 2.5) { on = smoothstep(0.30 + 0.62 * iLife.w, 0.42 + 0.62 * iLife.w, uP); H = 0.7 + 0.5 * uP; W = 0.8 + 0.4 * uP; } else if (kind > 2.5) { on = (0.20 + 0.22 * uP) * uFrames; }
  on = mix(on, 1.0, rel); H *= 1.0 + 1.1 * rel; W *= 1.0 + 1.25 * rel;
  float up = 1.0 - pow(1.0 - age, 1.7), w = mix(iSize.x * mix(1.0, W, 0.4), iSize.y * W, pow(age, 0.75)), a1 = iSize.z * 6.283; vec3 c = (modelMatrix * vec4(iPos.xyz, 1.0)).xyz + vec3(uWind.x, 0.0, uWind.y) * age * iLife.y * (0.25 + 0.75 * age) * (kind > 0.5 ? 1.0 : 0.5); c.y += iLife.z * H * up;
  c.xz += vec2(sin(a1 + age * 5.0), cos(a1 * 3.0 + age * 4.0)) * w * 0.28 * age; vec3 r = c - cameraPosition, s = normalize(vec3(-r.z, 0.0, r.x)), t = normalize(cross(s, r)); if (t.y < 0.0) t = -t; float ro = a1 + age * (iSize.z - 0.5) * 2.0, cs = cos(ro), sn = sin(ro);
  float a = on * uShow * smoothstep(0.0, 0.05, age) * pow(1.0 - age, 1.25); vec2 q = position.xy; vUv = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs); c += (s * q.x + t * q.y) * w * 0.5; vK = vec4(a, iSize.z, age, kind); vRay = c - cameraPosition; gl_Position = a > 0.004 ? projectionMatrix * viewMatrix * vec4(c, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const PUFF_FRAG = /* glsl */`${ATMO_GLSL} varying vec2 vUv; varying vec3 vRay; varying vec4 vK; uniform sampler2D tDust; uniform vec3 uSunCol, uSkyE;
void main() { float r = length(vUv); if (r > 1.0) discard; vec2 p = vUv * 0.085 + vec2(vK.y * 7.3, vK.y * 3.1 + vK.z * 0.07); vec4 D = texture2D(tDust, p, 2.0), F = texture2D(tDust, p * 2.6 + 0.31, 1.5); vec2 n = (D.gb * 2.0 - 1.0) * 0.75 + (F.gb * 2.0 - 1.0) * 0.30; float H = D.r * 0.65 + F.r * 0.35, body = smoothstep(0.02, 0.62, (1.0 - r) * 1.10 + (H - 0.55) * 0.95);
  vec3 V = normalize(vRay), S = normalize(vec3(-V.z, 0.0, V.x)), T = cross(S, V); float z = sqrt(max(1.0 - r * r, 0.0)); vec2 q = dFdx(vUv); float cs = q.x / max(length(q), 1e-6), sn = -q.y / max(length(q), 1e-6); vec2 b = vec2(vUv.x * cs - vUv.y * sn, vUv.x * sn + vUv.y * cs); vec3 N = normalize(S * (b.x * 0.55 + n.x) + T * (b.y * 0.55 + n.y) - V * (z * 0.7 + 0.35)); if (T.y < 0.0) N.y = -N.y;
  float nl = dot(N, uAtmo[2].xyz), sun = clamp(nl * 0.62 + 0.38, 0.0, 1.0), fwd = pow(max(dot(V, uAtmo[2].xyz), 0.0), 4.0); vec3 c = vec3(1.06, 1.055, 1.04) * 0.3183 * (uSunCol * ((sun * 0.8 + 0.2) * mix(0.72, 1.05, smoothstep(0.25, 0.7, H)) + 0.9 * fwd * (1.0 - vK.z * 0.5)) + uSkyE * (0.75 + 0.35 * N.y)); if (vK.w < 0.5) c *= vec3(0.72, 0.72, 0.74);
  float a = body * vK.x * (vK.w < 0.5 ? 0.38 : 0.88); if (a < 0.004) discard; gl_FragColor = vec4(atmoApply(c, vRay), a); }`;
const cards = (g, n) => { g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };
class Steam {
  constructor(group, stoves, light, dust, r) {
    const L = []; const src = (x, y, z, kind, n, life, rise, w0, w1, order = 0) => { for (let i = 0; i < n; i++) L.push([[x, y, z, kind], [(i + r.next() * 0.5) / n, life * r.range(0.92, 1.08), rise * r.range(0.85, 1.12), order], [w0, w1 * r.range(0.8, 1.2), r.next(), 0]]); };
    for (const [x, z, y] of stoves) src(x, y, z, 0, 12, 9, r.range(9, 15), 0.5, 3.0); STACKS.forEach(([x, y, z, w], i) => src(x, y, z, 1, 52, 15, 46, w * 2.3, 17, i / 4)); VALVES.forEach(([x, y, z], i) => src(x, y, z, 2, 26, 4.2, 17, 0.8, 7, i / VALVES.length)); for (const [x0, z0, x1, z1, h] of FRAMES) for (let i = 0; i < 12; i++) { const k = r.next(); src(lerp(x0, x1, k), h * r.range(0.5, 1), lerp(z0, z1, k), 3, 1, 16, 5, 5, 11); }
    const g = cards(new InstancedBufferGeometry(), L.length); ['iPos', 'iLife', 'iSize'].forEach((k, j) => g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(L.flatMap((o) => o[j])), 4))); this.count = L.length;
    this.u = { ...atmoUniforms, ...light, tDust: { value: dust }, uT: { value: 0 }, uShow: { value: 0 }, uP: { value: 0.2 }, /** 0: none off the graduation frames, whose single puffs show as discs from straight above. */ uFrames: { value: 1 }, uVent: { value: new Vector4(-1e4, 1, 0, 0) }, uWind: { value: new Vector4() } }; const m = new ShaderMaterial({ uniforms: this.u, vertexShader: PUFF_VERT.replace('uniform vec2 uVent, uWind', 'uniform vec4 uVent, uWind'), fragmentShader: PUFF_FRAG, transparent: true, depthWrite: false, side: DoubleSide, fog: false }); this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 966; this.mesh.name = 'env_town_steam'; group.add(this.mesh);
  }
}
/** Drifts of steam that cross the square in the boss fight: big soft cards on the FX layer, thin at the height of the eye and gone close to it. */
const SQ = SECTIONS.at(-1), DRIFT_VERT = /* glsl */`${ATMO_GLSL} attribute vec4 iPos, iLife; uniform float uT, uAmount; varying vec2 vUv; varying vec3 vRay; varying vec4 vK; varying float vZ;
void main() { float age = fract(uT / iLife.y + iLife.x), w = iLife.z * (0.7 + 0.6 * age); vec3 c = iPos.xyz + vec3((age - 0.5) * iLife.w, 1.6 * age, (0.5 - age) * 16.0); vec3 r = c - cameraPosition, s = normalize(vec3(-r.z, 0.0, r.x)); float d = length(r.xz); c += s * position.x * w * 0.5; c.y = max(c.y + position.y * w * 0.26, 0.42); vUv = position.xy; vRay = c - cameraPosition; vec4 v = viewMatrix * vec4(c, 1.0); vZ = -v.z;
  float a = uAmount * sin(3.1416 * age) * smoothstep(4.0, 13.0, d); vK = vec4(a, iPos.w, age, w); gl_Position = a > 0.003 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); }`;
const DRIFT_FRAG = /* glsl */`${ATMO_GLSL} varying vec2 vUv; varying vec3 vRay; varying vec4 vK; varying float vZ; uniform sampler2D tDust; uniform highp sampler2D tDepth; uniform float uHasDepth; uniform vec2 uResolution, uNearFar; uniform vec3 uSunCol, uSkyE;
void main() { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x, Z = uHasDepth > 0.5 ? uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6) : 1e4, soft = clamp((Z - vZ) / 2.6, 0.0, 1.0); if (soft <= 0.0) discard;
  vec2 p = vUv * vec2(0.20, 0.10) + vec2(vK.y * 5.1 - vK.z * 0.16, vK.y * 2.3); float H = texture2D(tDust, p).r * 0.6 + texture2D(tDust, p * 2.3 + 0.4).r * 0.4, e = 1.0 - smoothstep(0.25, 1.0, length(vUv)); float h = cameraPosition.y + vRay.y, a = vK.x * e * 0.46 * smoothstep(0.42, 0.86, H * 0.85 + e * 0.36) * soft * mix(0.42, 1.0, smoothstep(1.6, 5.0, h));
  vec3 V = normalize(vRay); float fwd = pow(max(dot(V, uAtmo[2].xyz), 0.0), 3.0); vec3 c = 0.300 * (uSunCol * (0.42 + 0.42 * H + 0.7 * fwd) + uSkyE * 0.95); if (a < 0.003) discard; gl_FragColor = vec4(atmoApply(c, vRay), a); }`;
class Drift {
  constructor(group, light, dust, fxU, r) {
    const n = 34, P = [], Q = []; for (let i = 0; i < n; i++) { P.push(r.range(-20, 20), r.range(1.5, 7.5), r.range(SQ.z0 + 4, SQ.z1 - 2), r.next()); Q.push(r.next(), r.range(13, 22), r.range(11, 19), r.range(14, 30) * -1); } const g = cards(new InstancedBufferGeometry(), n); g.setAttribute('iPos', new InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('iLife', new InstancedBufferAttribute(new Float32Array(Q), 4));
    this.u = { ...atmoUniforms, ...light, tDust: { value: dust }, uT: { value: 0 }, uAmount: { value: 0 }, tDepth: fxU.tDepth, uHasDepth: fxU.uHasDepth, uResolution: fxU.uResolution, uNearFar: fxU.uNearFar }; this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, vertexShader: DRIFT_VERT, fragmentShader: DRIFT_FRAG, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, fog: false })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.layers.set(LAYERS.FX); this.mesh.renderOrder = -90; this.mesh.name = 'env_town_drift'; group.add(this.mesh);
  }
}

const _m = new Matrix4(), _s = new Vector3(), _p = new Vector3(), _q = new Quaternion();
/** Where the town stands: turned by `turn` (rad, about y) round `from`, which comes to lie at `to` (x, z). Seen from Head Office it is somewhere else than when one stands in it. */
export const HOME = { turn: 0, from: [0, 0], to: [0, 0] };
/** cos, sin, x, z: local (x, z) lies at (c x + s z + x0, c z - s x + z0). */
export const placement = ({ turn, from, to }) => { const c = Math.cos(turn), s = Math.sin(turn); return turn === 0 && !from[0] && !from[1] && !to[0] && !to[1] ? [1, 0, 0, 0] : [c, s, to[0] - c * from[0] - s * from[1], to[1] - c * from[1] + s * from[0]]; };
/** The clock on the pay hall (tools/blender/convoy/town.py), minutes after midnight. */ const NOON = 11 * 60 + 52;
/** Top of the mast on Head Office, in the metres of its halls. */
export const MAST_TOP = [0, 110.7, -84];
/** Small things on the roofs, which nobody makes out from a hundred metres up and away. */
const SMALL = new Set(['tank', 'trestle', 'bucket', 'sections']);
const FINE = new Set(['junk', 'wash', 'stove', 'cistern', 'hut', 'horns', 'roof_shadow', 'trestle_shadow']);
/** The sections themselves belong to src/convoy and are not there when the town is looked at from Head Office: plain shapes fill the gap. */
function sections() {
  const P = []; for (const c of CARS4) for (const k of c.colliders) { if (!/^(front|house|roof|arcade|wall|tank)$/.test(k.kind)) continue; const [x, y, z] = k.c, w = c.at[2] + z; let [sx, sy, sz] = k.s ?? [k.r * 2, k.h, k.r * 2]; let X = x, Y = y; const T = k.kind === 'front'; if (T) { const top = Math.min(y + sy / 2, 7.2 + ((Math.abs(x * 3.1 + w) | 0) % 3) * 0.9); sy = top; Y = top / 2; if (sx < 1) { X += Math.sign(x) * 1.8; sx = 4; } if (sz < 1) sz = 3; }
    P.push([box(sx, sy, sz, X, Y, w), k.kind === 'roof' ? C.CORR : k.kind === 'tank' ? C.GALV : C.PLASTER, k.kind === 'roof' ? 0.8 : 0.92 + 0.012 * ((Math.abs(x + w * 7) | 0) % 9)]); }
  { const z = YARD_Z + 172, e = (g) => g.rotateZ(-0.2).rotateY(0.35).translate(64, -1.2, z), put = (g, t) => P.push([e(g), C.GREY, t]), dark = [0.2, 0.19, 0.18]; put(box(8, 7, 46, 0, 5.5, 0), dark); put(box(6, 4, 16, 0, 11, 9), dark); put(cyl(3, 22, 10, 0, 10, -11, Math.PI / 2), [0.26, 0.24, 0.22]); for (const y of [-18, -8]) put(cyl(1, 5, 8, 0, 14, y), dark); put(box(11, 6, 3, 0, 4, -24, 0.4), [0.42, 0.17, 0.12]); P.push([mound(7).scale(17, 4.5, 14).translate(72, 0, z - 26), C.PLASTER, 0.95]); } // the Matins in the sand drag, heeled over
  return parts(P);
}
export class TownScene {
  /** shade: shared uniform with the colour of shadows on the ground; fxU: the renderer's uniforms for the FX layer (no drifts without it). */
  constructor(group, { light = { uSunCol: { value: new Color() }, uSkyE: { value: new Color() } }, dust = null, shade = { uShade: { value: new Color() } }, fxU = null } = {}) {
    const outer = group; group = new Group(); group.name = 'env_town'; outer.add(group); this.outer = outer; /** Everything in it stands in the town's own metres; put() says where that is. */ this.group = group; this.away = false; /** Simple shapes, seen from far off: from Head Office, from the airship, from the flats. */ this.slim = false; this.kinds = []; this.share = -1; /** The camera is in the street, behind the housefronts. */ this.walled = false; this.t = 0; /** Seconds the ropeway has run, and how fast it does, 0..1 (rope() asks for another). */ this.roped = 0; this.ropeRate = this.ropeWant = 1; /** Pressure shown, 0..1; it follows convoyArt.boilers.pressure. */ this.pressure = 0.2; const r = new RNG(909);
    this.u = { tTown: { value: null }, uT: { value: 0 }, /** Lamplight in the windows, 0..1. */ uLit: { value: 0 }, /** cos, sin of the turn. */ uTurn: { value: new Vector4(1, 0, 0, 0) } }; /** Shadows on white roofs. */ this.roofShade = { uShade: { value: new Color() } }; this.paint = paintMat(this.u); this.house = houseMat(this.u); this.sm = shadowMat(shade); this.rm = roofShadowMat(this.roofShade);
    const front = (l, high) => l.sort((a, b) => peeks(b.x, b.z, high(b)) - peeks(a.x, a.z, high(a))), H = (this.houses = front(streets(r), (h) => h.y + 0.45)), g = houseGeo(); g.setAttribute('iHouse', new InstancedBufferAttribute(new Float32Array(H.flatMap((h) => [h.w, h.d, h.y, h.seed])), 4)); this.add('house', g, this.house, H.map((h) => ({ x: h.x, z: h.z, top: h.y + 0.45 })), { low: true });
    this.add('house_shadow', box(1, 1, 1, 0, 0.5, 0), this.sm, H.filter((h) => Math.abs(h.x) < 130 && h.z < 210 && h.z > -290).map((h) => ({ x: h.x, z: h.z, s: [h.w, h.y + 0.45, h.d] })), { low: true, order: 5 });
    // Roofs. The nearer to the sections, the more there is on them; nothing under a cable, and nothing so near the edge that its shadow would hang in the air.
    const K = { tank: [], cistern: [], stove: [], hut: [], wash: [], junk: [], horns: [] }, smoke = []; for (const h of H) {
      const near = clamp01(1 - (Math.abs(h.x) - 24) / 190) * clamp01(1.25 - Math.abs(h.z + 40) / 330), used = []; const put = (k, m, o = {}) => { for (let i = 0; i < 6; i++) { const x = h.x + r.range(-1, 1) * Math.max(0, h.w / 2 - m), z = h.z + r.range(-1, 1) * Math.max(0, h.d / 2 - m); if (used.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + m * 0.8) || cableDist(x, z) < 3) continue; used.push([x, z, m * 0.8]); const e = { x, y: h.y, z, ry: r.int(0, 3) * (Math.PI / 2) + r.range(-0.08, 0.08), ...o }; K[k].push(e); return e; } return null; };
      const c = (lo, hi) => { const v = r.range(lo, hi); return new Color(v, v * r.range(0.95, 1), v * r.range(0.88, 1)); }; if (r.next() < 0.10 + 0.24 * near) put('tank', 1.7, { s: Array(3).fill(r.range(0.85, 1.15)), c: r.next() < 0.3 ? new Color(0.62, 0.25, 0.17) : c(0.75, 1.05) }); else if (r.next() < 0.22 * near) put('cistern', 1.5, { c: c(0.85, 1.05) });
      if (r.next() < 0.22 + 0.42 * near) { const e = put('stove', 0.9, { s: [1, r.range(0.8, 1.35), 1] }); if (e && r.next() < 0.13 && smoke.length < 18 && near > 0.35) smoke.push([e.x, e.z, h.y + 2.5 * e.s[1]]); } if (h.d > 6.8 && r.next() < 0.20 * near) put('hut', 1.9, { ry: r.int(0, 3) * (Math.PI / 2) }); if (Math.min(h.w, h.d) > 7.2 && r.next() < 0.30 * near) put('wash', 3.4, { ry: r.int(0, 1) * (Math.PI / 2) + r.range(-0.06, 0.06) }); if (r.next() < 0.30 * near) put('junk', 1.6); if (r.next() < 0.05 * near + 0.004) put('horns', 0.8);
    }
    const geo = { tank: tank(), cistern: cistern(), stove: stove(), hut: hut(), wash: wash(), junk: junk(), horns: horns() }; for (const k in K) { geo[k].computeBoundingBox(); const h = geo[k].boundingBox.max.y; for (const o of K[k]) o.top = o.y + h * (o.s?.[1] ?? 1); this.add(k, geo[k], this.paint, front(K[k], (o) => o.top), { low: true }); }
    const S = parts([[box(1, 1, 1, 0, 0.5, 0), 0]]), bulk = { tank: [1.8, 3.2, 1.8], cistern: [1.8, 1.45, 1.8], stove: [0.55, 2.4, 0.55], hut: [2.2, 2.4, 2.8], junk: [2.2, 0.7, 1.6] }; this.add('roof_shadow', S, this.rm, Object.entries(bulk).flatMap(([k, b]) => K[k].filter((o) => Math.abs(o.x) < 110).map((o) => ({ x: o.x, y: o.y, z: o.z, ry: o.ry, s: b.map((v, i) => v * (o.s?.[i] ?? 1)) }))), { low: true, order: 5 });
    // The works, its shadow on the ground, and plain shapes that throw the real shadow on the sections.
    const W = works(); HEAPS.forEach(([x, z, q, h], i) => W.push([mound(4 + i).scale(q, h, q).translate(x, 0, z), C.PLASTER, 1.12])); this.add('works', mergeGeometries([this._bayed(W), behind()]), this.paint, [{ x: 0, z: 0 }]); this.add('sections', sections(), this.paint, [{ x: 0, z: 0 }]); this.stand = this.kinds.at(-1); const D = parts([...STACKS.map(([x, h, z, q]) => [tube(q, q * 1.75, h, 8, x, h / 2, z), 0]), [box(34, 14, 48, 43, 7, -70), 0], [box(14, 11, 20, -34, 5.5, -62), 0], ...FRAMES.map(([x0, z0, x1, z1, h]) => [box(Math.hypot(x1 - x0, z1 - z0), h, 5.6, (x0 + x1) / 2, h / 2, (z0 + z1) / 2), 0]), [box(7, 36, 7, 86, 18, -118), 0], ...HEAPS.map(([x, z, q, h]) => [cone(q, h, 12, x, h / 2, z), 0])]);
    this.add('works_shadow', D, this.sm, [{ x: 0, z: 0 }], { order: 5 }); const cast = (this.cast = new Mesh(parts([...STACKS.map(([x, h, z, q]) => [tube(q, q * 1.75, h, 10, x, h / 2, z), 0]), [box(34, 15, 48, 43, 7.5, -70), 0], [box(14, 11, 20, -34, 5.5, -62), 0]]), new MeshStandardMaterial({ colorWrite: false, depthWrite: false }))); cast.castShadow = true; cast.name = 'env_town_cast'; group.add(cast);
    // Ropeway.
    const ps = []; for (const q of ROUTES) q.pts.forEach(([x, y, z], i) => { if (y !== PYLON_H) return; const a = q.pts[Math.max(0, i - 1)], b = q.pts[Math.min(q.pts.length - 1, i + 1)]; ps.push({ x, z, ry: Math.atan2(b[0] - a[0], b[2] - a[2]) }); }); this.add('trestle', trestle(), this.paint, ps); this.add('trestle_shadow', parts([[box(3.8, 0.4, 0.8, 1.4, PYLON_H + 0.4, 0), 0], [tube(0.7, 1.9, PYLON_H, 4, MAST, PYLON_H / 2, 0), 0]]), this.sm, ps.filter((o) => o.z < 300), { order: 5 }); this._cables();
    this.beads = []; for (const q of ROUTES) for (let s = 0; s < Math.min(q.total, 620); s += SPACING) this.beads.push([q, q.total - s]); this.add('bucket', bucket(), this.paint, this.beads.map(() => ({ x: 0, z: 0 }))); this.buckets = this.kinds.at(-1); for (const [n, g] of [['tank', tankAway()], ['trestle', trestleAway()], ['bucket', bucketAway()], ['house_shadow', lidded()]]) { const k = this.kinds.find((q) => q.name === n); k.home = k.mesh.geometry; k.slim = g; } this.buckets.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    if (dust !== null || fxU) { this.steam = new Steam(group, smoke, light, dust, r); if (fxU) this.drift = new Drift(group, light, dust, fxU, r); } this.smokes = smoke; this.lamps = new TownLights(group, { first: FIRST + LANE / 2, pitch: PITCH, free }); this.mast = new Mast(group); this.show(0);
  }
  /** The bays of the works' walls carry their own uv, in cells. */
  _bayed(P) { const plain = P.filter((p) => !p[4]), own = P.filter((p) => p[4]), a = parts(plain), b = own.map(([g, c, t, , uv]) => { const x = parts([[g, c, t]]); uv.forEach(([u, v], i) => x.attributes.tile.setXY(i, u, v)); return x; }), g = mergeGeometries([a, ...b]); g.computeBoundingSphere(); return g; }
  /** low: from the street only the first items are drawn, those whose `top` shows over the fronts (they are sorted that way). An item's y is that of the roof it stands on. */
  add(name, geo, mat, items, { low = false, order = 0 } = {}) {
    const m = new InstancedMesh(geo, mat, Math.max(1, items.length)); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = !mat.isShaderMaterial; m.renderOrder = order; m.name = `env_town_${name}`; this.group.add(m); items.forEach((o, i) => { o.q = new Quaternion().setFromAxisAngle(UP, o.ry ?? 0); o.h = Math.abs(o.x * 7.31 + o.z * 3.17) % 1; if (items.some((e) => e.c)) m.setColorAt(i, o.c ?? new Color(1, 1, 1)); }); m.count = items.length; let tall = 0; if (low) while (tall < items.length && items[tall].top && peeks(items[tall].x, items[tall].z, items[tall].top)) tall++; this.kinds.push({ name, mesh: m, items, low, tall });
  }
  _cables() { // ribbons that face the camera, never thinner than a pixel
    const seg = 8, P = [], ix = []; for (let k = 0; k <= seg; k++) for (const e of [-1, 1]) P.push(k / seg, e, 0); for (let k = 0; k < seg; k++) { const a = k * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const A = [], B = []; for (const r of ROUTES) for (let i = 1; i < r.pts.length; i++) { A.push(...r.pts[i - 1]); B.push(...r.pts[i]); } const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(ix); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(A), 3)); g.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(B), 3)); g.instanceCount = A.length / 3;
    this.wireU = { uPx: { value: 0.001 } }; const m = new ShaderMaterial({ uniforms: { ...atmoUniforms, ...this.wireU }, transparent: true, depthWrite: false, side: DoubleSide, fog: false, vertexShader: `${ATMO_GLSL} attribute vec3 iA, iB; uniform float uPx; varying vec3 vRay; varying float vA; void main() { vec3 A = (modelMatrix * vec4(iA, 1.0)).xyz, B = (modelMatrix * vec4(iB, 1.0)).xyz; float t = position.x; vec3 w = mix(A, B, t); w.y -= 0.0016 * dot(iB - iA, iB - iA) * t * (1.0 - t) * 0.6; vec3 r = w - cameraPosition; float rad = 0.035, need = length(r) * uPx * 0.6; w += normalize(cross(B - A, r)) * position.y * max(rad, need); vA = min(1.0, rad / need); vRay = w - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`, fragmentShader: `${ATMO_GLSL} varying vec3 vRay; varying float vA; void main() { gl_FragColor = vec4(atmoApply(vec3(0.055, 0.050, 0.046), vRay), vA); }` });
    this.cable = new Mesh(g, m); this.cable.frustumCulled = false; this.cable.name = 'env_town_cable'; this.group.add(this.cable);
  }
  async load() { const t = await new TextureLoader().loadAsync('assets/textures/env/town.webp'); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; this.u.tTown.value = t; if (await loadTower()) this.raise(towerMesh('far')); }
  /** Head Office on the horizon, where the town will be seen from it (office.js, TOWN): the same two places the other way round. Its clocks show what the one on the pay hall shows. */
  raise(tower) { if (!tower) return; const [c, s, x, z] = placement(TOWN); tower.position.set(-(c * x - s * z), 0, -(s * x + c * z)); tower.rotation.y = -TOWN.turn; tower.set(NOON); this.tower = tower; this.mast.mesh.position.set(...MAST_TOP).applyEuler(tower.rotation).add(tower.position); this.group.add(tower); const n = this.share; this.share = -1; this.show(n); }
  /** Put the whole town down somewhere: HOME, or as Head Office sees it (`away`), without what is too small to see from there. slim: looked at from far off, though it stands at HOME. turn: how the group above it is turned, for the light on the roofs. */
  put(place = HOME, slim = false, turn = 0) { if (turn !== (this.turned ?? 0)) { this.turned = turn; this.u.uTurn.value.set(Math.cos(turn), Math.sin(turn), 0, 0); } const away = place !== HOME; slim ||= away; if (away === this.away && slim === this.slim) return; this.away = away; this.slim = slim; const [c, s, x, z] = placement(place); this.group.position.set(x, 0, z); this.group.rotation.y = place.turn; this.group.updateMatrixWorld(true); this.u.uTurn.value.set(turn ? Math.cos(turn) : c, turn ? Math.sin(turn) : s, 0, 0); this.walled = false; for (const k of this.kinds) if (k.slim) k.mesh.geometry = slim ? k.slim : k.home; this._hide(); }
  /** Share of the town, 0..1: things rise one after another. Costs nothing while it does not change. */
  show(share) {
    if (share === this.share) return; this.share = share; if (share > 0.001) for (const k of this.kinds) { if (k === this.buckets) continue; k.items.forEach((o, i) => { const up = smoothstep(0, 0.35, share * 1.35 - o.h), s = o.s ?? [1, 1, 1], y = o.y ?? 0; k.mesh.setMatrixAt(i, _m.compose(_p.set(o.x, share >= 1 ? y : y - (1 - up) * (y + 4), o.z), o.q, _s.set(s[0], Math.max(s[1] * up, 1e-4), s[2]))); }); k.mesh.instanceMatrix.needsUpdate = true; } if (this.tower) this.tower.scale.y = Math.max(smoothstep(0, 1, share), 1e-4); this._hide();
  }
  /** Looked at across the ground from the foot of the tower, not down from its windows: shadows lying in the streets cannot be seen. 2: the headframe is in the picture too, and what is small over there makes room for it. */
  /** Part nine looks at it from the sea, half a mile off and mostly from below: only the houses on that side, and no cables. */
  fromSea(on) { this._side(on ? 'sea' : null); }
  /** Seen from the pan fields behind it (part ten): the houses on that side; the rest stand behind them. */
  fromPans(on) { this._side(on ? 'pans' : null); }
  _side(at) { if (at === (this.asea || null)) return; this.asea = at; this.shores ??= {}; if (at && !this.shores[at]) { const L = this.kinds.find((k) => k.name === 'house'), H = [...this.houses].sort(at === 'sea' ? (a, b) => b.x - a.x : (a, b) => a.z - b.z).slice(0, at === 'sea' ? 390 : 400), g = houseGeo(); g.setAttribute('iHouse', new InstancedBufferAttribute(new Float32Array(H.flatMap((h) => [h.w, h.d, h.y, h.seed])), 4)); const m = (this.shores[at] = new InstancedMesh(g, L.mesh.material, H.length)); m.name = `env_town_shore${at === 'sea' ? '' : '_pans'}`; m.receiveShadow = true; H.forEach((h, i) => m.setMatrixAt(i, _m.makeTranslation(h.x, 0, h.z))); m.computeBoundingSphere(); this.group.add(m); } this.shore = at ? this.shores[at] : this.shore; for (const k in this.shores) this.shores[k].visible = false; this._hide(); }
  fromBelow(k) { if ((this.distant ?? 0) === k) return; this.distant = k; this._hide(); }
  _hide() { const on = this.share > 0.001, all = this.share > 0.98; for (const k of this.kinds) { k.mesh.count = k.low && this.walled ? k.tall : k.items.length; k.mesh.visible = on && k.mesh.count > 0 && (k !== this.buckets || all) && (k === this.stand ? this.slim : !(this.slim && (FINE.has(k.name) || this.distant && /_shadow$/.test(k.name) || this.distant > 1 && SMALL.has(k.name)))); } if (this.shore) { this.shore.visible = on && !!this.asea; if (this.asea) this.kinds.find((k) => k.name === 'house').mesh.visible = false; } this.cable.visible = all && !(this.away && this.distant > 1) && this.asea !== 'sea'; this.cast.visible = all && !this.slim; if (this.tower) this.tower.visible = on && !this.away; }
  /** Before drawing: what cannot be seen from the street is left out. eye: the camera. */
  view(eye) { if (this.share <= 0.001) return; const w = !this.slim && eye.y < STREET && inside(eye); if (w !== this.walled) { this.walled = w; this._hide(); } }
  /** Less light on all of it than on whoever looks down on it. */
  dim(k) { this.house.color.setScalar(k); this.paint.color.setScalar(k); if (this.tower) this.tower.material.uniforms_.uDim.value = k; }
  /** Every stack and safety valve lets go. */
  vent(seconds = 16) { this.release = { at: this.t, seconds }; }
  /** Forget pressure and release (a new run). */
  calm() { this.ropeRate = this.ropeWant = 1; this.release = null; this.pressure = 0.2; this.tower?.set(NOON); }
  /** Let the ropeway run (1) or bring it to rest (0); it coasts for a few seconds, or changes at once. */
  rope(run = 1, now = false) { this.ropeWant = clamp01(run); if (now) this.ropeRate = this.ropeWant; }
  /** pressure: 0..1, wind: the wind in the air, steam: 0..1 drifts on the square, px: height of the screen over its angle, for the cables. */
  update(dt, { pressure = 0.2, wind, steam = 0, px = 0.001, lit = 0, mast = 0, now = 0 } = {}) {
    { const there = this.share > 0.001; this.u.uLit.value = there ? lit * this.share : 0; this.lamps.update(this.u.uLit.value, px, this.slim); this.mast.update(mast, now, px, there && !!this.tower); } if (this.share <= 0.001) { if (this.steam) this.steam.mesh.visible = false; if (this.drift) this.drift.mesh.visible = false; return; }
    this.t = (this.t + dt) % 7200; this.ropeRate = Math.abs(this.ropeWant - this.ropeRate) < 0.003 ? this.ropeWant : damp(this.ropeRate, this.ropeWant, 1.1, dt); this.roped = (this.roped + dt * this.ropeRate) % 7200; if (this.release && this.t < this.release.at) this.release = null; this.pressure = damp(this.pressure, clamp01(pressure), 0.8, dt); this.u.uT.value = this.t; this.wireU.uPx.value = px;
    if (this.steam) { const u = this.steam.u; this.steam.mesh.visible = true; u.uT.value = this.t; u.uShow.value = this.share; u.uFrames.value = this.slim && !this.away ? 0 : 1; u.uP.value = this.pressure; u.uWind.value.set(wind?.x ?? 0, wind?.z ?? 0, 0, 0); u.uVent.value.set(this.release?.at ?? -1e4, this.release?.seconds ?? 1, 0, 0); }
    if (this.drift) { const u = this.drift.u, a = steam * this.share; this.drift.mesh.visible = a > 0.01; u.uT.value = this.t; u.uAmount.value = a; }
    if (this.buckets.mesh.visible) { const m = this.buckets.mesh; this.beads.forEach(([q, s0], i) => { const s = (((s0 + this.roped * SPEED) % q.total) + q.total) % q.total; let k = 1; while (k < q.len.length - 1 && q.len[k] < s) k++; const a = q.pts[k - 1], b = q.pts[k], l = q.len[k] - q.len[k - 1], t = (s - q.len[k - 1]) / l, sag = 0.0016 * l * l * t * (1 - t) * 0.6; _p.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag, lerp(a[2], b[2], t)); _q.setFromAxisAngle(UP, Math.atan2(b[0] - a[0], b[2] - a[2])); m.setMatrixAt(i, _m.compose(_p, _q, _s.set(1, 1, 1))); }); m.instanceMatrix.needsUpdate = true; }
  }
}
