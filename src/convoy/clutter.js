// Scanned props scattered over the cars. Rows: [prop, x, z, yaw degrees, {y, s, solid, tilt}] in platform space.
// Most stand where nobody can walk: between containers and the rail, under stairs, on top of things. The rest are solid.
import { BufferAttribute, Group, Vector3 } from 'three'; import { getMaterial } from '../render/materials.js'; import { deckOf } from './deck.js';
/** Footprints (w, h, d) in metres for the solid ones. */
const SIZE = { barrel_a: [0.5, 0.88, 0.5], barrel_b: [0.64, 0.93, 0.64], toolcart: [1.27, 0.96, 0.75], genset: [0.82, 0.58, 0.56], compressor: [0.6, 1.15, 1.6], breaker_box: [0.52, 1.12, 0.43], breaker_wide: [0.92, 1.12, 0.43], weldcart: [0.84, 1.5, 0.65], rack: [0.92, 1.9, 0.6], ammocrate: [1.24, 0.46, 0.52], toolchest: [0.69, 0.65, 0.41], handtruck: [0.59, 1.4, 0.69] };
const S = { solid: true };
export const CLUTTER = {
  tail: [
    ['rack', 6.47, 9.3, 90], ['toolbox', 6.45, 9.45, 80, { y: 1.42 }], ['jerrycan', 6.5, 9.0, 20, { y: 0.92 }], ['jerrycan', 6.42, 9.45, -30, { y: 0.92 }], ['barrel_b', 6.47, 10.5, 40], ['barrel_b', 6.48, 11.2, 200], ['barrel_a', 6.46, 11.85, 10], ['handtruck', 6.52, 13.1, -90],
    ['barrel_b', -6.47, 8.7, 0], ['barrel_a', -6.46, 9.35, 70], ['ammocrate', -6.46, 11.0, 90], ['ammocrate', -6.45, 11.05, 86, { y: 0.46 }], ['jerrycan', -6.5, 12.4, 15], ['jerrycan', -6.48, 12.75, -10], ['propane', -6.47, 13.3, 60],
    ['toolbox', -2.68, 18.95, 85], ['jerrycan', -2.66, 19.6, 100], ['breaker_box', 5.6, 20.6, 180, S], ['toolcart', -6.1, 21.9, 0, S], ['barrel_a', -4.9, 22.35, 30, S], ['ammocrate', 3.4, 22.45, 0, S], ['ammocrate', 3.5, 22.42, 4, { y: 0.46 }],
    ['jerrycan', 4.45, 4.9, 10], ['jerrycan', 4.85, 4.93, -25], ['extinguisher', 6.6, 3.5, 90], ['propane', 6.6, 4.25, 0], ['toolbox', -4.55, 3.35, 25, { y: 1.3 }], ['jerrycan', -3.5, 3.95, 60, { y: 0.8 }],
    ['barrel_b', 6.47, -10.6, 0], ['barrel_b', 6.48, -11.3, 120], ['rack', 6.47, -12.5, 90], ['toolbox', 6.45, -12.4, 95, { y: 0.92 }], ['barrel_a', 6.46, -14.2, 0], ['ammocrate', 6.46, -15.3, 90], ['propane', -6.56, -10.6, 0], ['jerrycan', -6.6, -11.2, 0], ['jerrycan', -6.6, -11.5, 8], ['extinguisher', -3.72, -13.6, 90],
    ['toolcart', -6.1, -21.8, 90, S], ['barrel_b', 5.9, -22.0, 0, S], ['ammocrate', 4.9, -14.6, 90, { y: 2.6 }], ['ammocrate', 5.5, -11.0, 20, { y: 2.6 }], ['barrel_b', -5.6, 9.2, 0, { y: 2.6 }], ['barrel_b', -4.8, 9.0, 50, { y: 2.6 }], ['ammocrate', -5.2, 12.6, 80, { y: 2.6 }],
  ],
  refinery: [
    ['breaker_wide', -5.0, 21.47, 180, S], ['breaker_box', -4.1, 21.47, 180, S], ['extinguisher', -2.05, 21.5, 180], ['breaker_box', 4.9, 21.47, 180, S], ['weldcart', 6.25, 24.9, 200, S], ['toolchest', -6.25, 25.2, 150, S], ['barrel_b', -6.35, 22.8, 0, S],
    ['ammocrate', 5.9, 7.7, 0], ['barrel_b', 5.55, 6.35, 0], ['barrel_b', 6.3, 6.2, 90], ['barrel_a', 5.9, 5.75, 0], ['propane', -6.5, 14.0, 0], ['propane', -6.48, 14.45, 90], ['barrel_b', -6.48, -1.0, 0], ['jerrycan', -6.5, -1.6, 0], ['jerrycan', -2.7, -25.5, 0], ['jerrycan', -2.35, -25.52, 20], ['propane', -1.2, -25.5, 0],
    ['toolbox', 2.2, -12.6, 30, { y: 1.3 }], ['jerrycan', 3.6, -12.8, 0, { y: 1.3 }], ['toolbox', 5.0, 12.2, 90], ['extinguisher', 4.55, 1.5, -90], ['extinguisher', -4.55, -17.6, 90], ['compressor', -5.9, -20.5, 0, S], ['genset', 6.3, -25.4, 90, S], ['barrel_a', -4.4, -25.4, 0, S],
  ],
  crane: [
    ['rack', -6.47, 18.2, 90], ['jerrycan', -6.5, 18.0, 20, { y: 0.92 }], ['toolbox', -6.45, 18.4, 88, { y: 0.46 }], ['barrel_b', -6.47, 19.6, 0], ['barrel_b', -6.48, 20.3, 90], ['barrel_a', -6.46, 20.95, 0], ['handtruck', -6.5, 21.9, 90], ['weldcart', -6.05, 23.9, 20, S], ['toolchest', -4.9, 22.95, 180, S], ['toolbox', -4.9, 15.6, 15, { y: 1.3 }],
    ['compressor', -5.9, -22.75, 90, S], ['breaker_wide', -3.6, -23.57, 0, S], ['breaker_box', 3.4, -23.57, 0, S], ['toolcart', 5.9, -23.2, 0, S], ['extinguisher', -4.32, -19.2, 90], ['extinguisher', 4.32, -20.6, -90], ['ammocrate', 4.4, -13.6, 30, { y: 1.3 }], ['jerrycan', 3.0, -14.2, 10, { y: 1.1 }], ['ammocrate', -5.0, 19.0, 85, { y: 2.6 }], ['barrel_b', -5.2, 21.6, 0, { y: 2.6 }], ['barrel_b', -4.5, 21.7, 70, { y: 2.6 }],
    ['genset', -5.6, 14.3, 180, S], ['jerrycan', -4.45, 14.72, 0], 
  ],
  slagcar: [
    ['barrel_b', -6.47, 22.6, 0], ['barrel_a', -6.46, 21.8, 40], ['jerrycan', -6.5, 18.6, 15], ['toolcart', -6.1, 24.2, 0, S], ['ammocrate', 1.2, 24.4, 0, S], ['weldcart', -2.9, 24.2, 180, S], ['toolbox', -1.9, 21.4, 25, { y: 1.3 }], ['ammocrate', -4.9, 19.2, 80, { y: 2.6 }], ['barrel_b', -5.3, 21.8, 0, { y: 2.6 }],
    ['toolbox', 5.9, 6.2, 60, { y: 1.3 }], ['jerrycan', -4.6, -9.9, 20, { y: 1.1 }], ['propane', 6.5, -4.2, 0], ['propane', 6.48, -8.9, 70], ['extinguisher', 3.3, -23.7, 180], ['breaker_wide', -3.8, -23.57, 0, S], ['breaker_box', 4.6, -23.57, 0, S], ['handtruck', -6.4, -22.8, 90], ['compressor', -6.0, 1.0, 0, S],
  ],
  foundry: [
    ['weldcart', -6.2, 26.9, 160, S], ['toolchest', 6.3, 26.6, -60, S], ['barrel_b', -6.4, 23.6, 0, S], ['ammocrate', -4.8, 24.2, 20, { y: 1.3 }], ['jerrycan', -6.5, 18.5, 0], ['toolcart', 6.0, 18.6, 90, S], ['breaker_box', -6.5, 14.7, 180, S], ['rack', -6.47, 5.4, 90, S], ['toolbox', -6.45, 5.5, 85, { y: 0.92 }], ['jerrycan', -6.5, 5.1, 0, { y: 0.46 }],
    ['ammocrate', 5.9, 11.4, 0], ['barrel_b', 5.6, 9.8, 0], ['barrel_a', 6.3, 9.6, 0], ['genset', 5.75, -21.4, 90], ['barrel_b', -5.75, -20.8, 0], ['toolbox', 2.6, -6.6, 40, { y: 1.3 }], ['propane', -6.5, -9.0, 0], ['extinguisher', 6.6, -1.6, -90], ['compressor', -6.0, -5.0, 0, S], ['toolbox', -4.4, -24.6, 15, { y: 1.3 }], ['handtruck', 6.4, -27.2, -90],
  ],
  casthouse: [['toolchest', -3.4, 31.4, 180, S], ['extinguisher', 3.0, 31.6, 180], ['jerrycan', -6.7, 26.0, 20], ['toolbox', 6.8, -24.6, 80], ['ammocrate', 3.6, -31.4, 0, S], ['propane', -3.0, -31.6, 0]],
  // The yard, on the ballast: only along the walls and behind things, clear of the roads (TRACK_HALF).
  throat: [
    ['toolcart', -8.1, 20.2, 90, S], ['barrel_b', -12.9, 20.4, 0], ['barrel_b', -13.3, 19.6, 60], ['handtruck', -12.95, 18.2, 90], ['jerrycan', -8.35, 17.6, 20], ['jerrycan', -8.3, 17.95, -15], ['toolbox', -10.9, 9.3, 40, { y: 1.31 }], ['breaker_wide', 14.25, 11.9, -90, S], ['propane', 14.2, 13.2, 0], ['propane', 14.15, 13.6, 70], ['ammocrate', 13.9, -8.2, 90], ['rack', -14.15, -12.0, 90, S], ['toolbox', -14.15, -12.1, 80, { y: 0.92 }], ['jerrycan', -14.2, -11.8, 0, { y: 0.46 }], ['extinguisher', 2.95, -23.4, 0], ['barrel_a', -13.9, -19.2, 0], ['weldcart', 13.7, 1.0 - 3.6, 200, S],
  ],
  sorting: [
    ['genset', 13.6, 29.6, 0, S], ['jerrycan', 13.9, 28.9, 30], ['toolchest', -14.1, 21.4, 90, S], ['barrel_b', -14.1, 15.4, 0], ['barrel_a', -14.1, 14.7, 30], ['toolcart', -13.6, 0.6, 90, S], ['handtruck', 14.1, 6.6, -90], ['compressor', 13.8, -14.0, 0, S], ['breaker_box', 14.25, -5.0, -90, S], ['rack', -14.15, -13.6, 90, S], ['jerrycan', -14.2, -13.5, 0, { y: 0.92 }], ['toolbox', -8.3, -23.1, 20, { y: 1.15 }], ['propane', -14.15, -24.6, 0], ['propane', -14.1, -24.2, 40], ['extinguisher', -2.95, -35.4, 0], ['ammocrate', 13.7, 21.6, 90], ['barrel_b', 13.9, -24.0, 0],
  ],
  depot: [
    ['handtruck', -9.6, 9.6, 60, { y: 1.2 }], ['ammocrate', -13.9, 7.2, 90, { y: 1.2 }], ['ammocrate', -13.85, 7.25, 84, { y: 1.66 }], ['ammocrate', 14.0, 3.2, 90, { y: 1.2 }], ['barrel_b', 14.1, -7.6, 0, { y: 1.2 }], ['barrel_b', 14.1, -8.3, 90, { y: 1.2 }], ['toolbox', -12.6, 9.1, 30, { y: 2.5 }], ['rack', -14.15, -5.0, 90, { y: 1.2 }], ['jerrycan', -14.2, -4.8, 0, { y: 1.66 }], ['breaker_wide', 3.6, -25.35, 0, S], ['breaker_box', 4.6, -25.35, 0, S], ['extinguisher', -2.95, -25.4, 0], ['toolcart', 13.4, 19.0, 0, S], ['weldcart', 13.6, -19.6, -30, S], ['propane', 14.2, 23.0, 0],
  ],
  tower: [
    ['genset', 18.8, 34.6, 90, S], ['jerrycan', 18.2, 34.9, 0], ['toolcart', -18.7, 13.4, 90, S], ['barrel_b', -19.0, 29.6, 0], ['barrel_a', -19.0, 28.9, 0], ['compressor', 18.7, -8.4, 0, S], ['breaker_wide', -19.2, -26.6, 90, S], ['breaker_box', 19.25, -28.6, -90, S], ['rack', 19.15, 24.8, -90, S], ['toolchest', -19.1, -23.0, 90, S], ['ammocrate', -18.9, 5.6 + 1.2, 90], ['propane', 19.2, 14.4, 0],
  ],
  vesper: [['breaker_wide', -5.0, 19.45, 0, S], ['toolcart', 5.6, 19.8, 90, S], ['toolbox', -5.2, 21.2, 30, { y: 1.3 }], ['barrel_b', -6.35, 22.8, 0, S], ['extinguisher', 1.75, 19.2, 0], ['weldcart', -6.1, 26.6, 160, S]],
};
/** Solid boxes for machinery the art adds on top of the layout: pump motors, gantry buffers. [x0, x1, y0, y1, z0, z1] above the deck. */
const SOLID = {
  refinery: [[3.2, 4.5, 1.5, 2.2, 15.55, 16.25], [-5.55, -4.85, 1.4, 2.1, 5.25, 6.55], [-3.1, -1.8, 1.5, 2.2, -13.55, -12.85]],
  crane: [[6.46, 6.78, 0, 0.46, 14.9, 15.2], [-6.78, -6.46, 0, 0.46, 14.9, 15.2], [6.46, 6.78, 0, 0.46, -18.3, -18], [-6.78, -6.46, 0, 0.46, -18.3, -18]],
  foundry: [[-3.4, -2.9, 3.2, 5, -14, -13.5], [-3.4, -2.9, 3.2, 5, -11.5, -11], [2.9, 3.4, 3.2, 5, -14, -13.5], [2.9, 3.4, 3.2, 5, -11.5, -11]], // guides of the second hammer, beside the catwalks
};
export function addClutterColliders(platform) {
  const D = deckOf(platform);
  (SOLID[platform.id] ?? []).forEach(([x0, x1, y0, y1, z0, z1], i) => platform.addCollider({ name: `extra_${i}`, kind: 'clutter', c: [(x0 + x1) / 2, D + (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0] }));
  (CLUTTER[platform.id] ?? []).forEach(([n, x, z, ry = 0, o = {}], i) => { const s = SIZE[n]; if (o.solid && s) platform.addCollider({ name: `clutter_${i}`, kind: 'clutter', c: [x, D + s[1] / 2, z], s, ry: (ry * Math.PI) / 180 }); }); }
/** Props of one car as meshes, or null. They merge into a single draw. */
/** lit: scene of a Vesper car. Its floor carries baked lamp light, which the props standing on it borrow. */
export function clutterMeshes(assets, platform, lit = null) {
  const id = platform.id, D = deckOf(platform);
  const src = assets.scene('props/clutter'), rows = CLUTTER[id]; if (!src || !rows) return null; const g = new Group(), probe = lit && lightProbe(lit); g.name = 'clutter';
  for (const [n, x, z, ry = 0, o = {}] of rows) { const node = src.getObjectByName(n); if (!node) { console.warn('[convoy] no prop', n); continue; } const c = node.clone(true); c.position.set(x, D + (o.y ?? 0), z); c.rotation.set(0, (ry * Math.PI) / 180, 0); c.scale.multiplyScalar(o.s ?? 1); if (probe) relight(c, probe(x, z)); g.add(c); } g.updateMatrixWorld(true); return g;
}

const DECK = 7; // only the Vesper has baked light
/** Average baked light (0..1, as stored in masks.b) of the floor around a point. */
function lightProbe(root) {
  const D = DECK;
  const cells = new Map(), v = new Vector3(), key = (x, z) => `${Math.round(x)},${Math.round(z)}`; root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || !/^M_v_(tread|plate|walkway|scale)$/.test(o.material.name)) return; const p = o.geometry.attributes.position, m = o.geometry.attributes.masks; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.y - D) > 0.06) continue; const k = key(v.x, v.z), c = cells.get(k) ?? [0, 0]; c[0] += m.getZ(i); c[1]++; cells.set(k, c); } });
  return (x, z) => { let s = 0, n = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const c = cells.get(key(x + dx, z + dz)); if (c) { s += c[0] / c[1]; n++; } } return n ? s / n : 0.1; };
}
function relight(node, k) { node.traverse((o) => { if (!o.isMesh) return; const g = (o.geometry = o.geometry.clone()), n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([255, 0, Math.round(k * 235), 255], i * 4); g.setAttribute('masks', new BufferAttribute(a, 4, true)); o.material = getMaterial('M_props_v'); }); }
