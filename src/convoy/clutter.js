// Scanned props scattered over the cars. Rows: [prop, x, z, yaw degrees, {y, s, solid, tilt}] in platform space.
// Most stand where nobody can walk: between containers and the rail, under stairs, on top of things. The rest are solid.
import { Group } from 'three'; import { D } from '../world/layout.js';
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
};
/** Solid boxes for machinery the art adds on top of the layout: pump motors, gantry buffers. [x0, x1, y0, y1, z0, z1] above the deck. */
const SOLID = {
  refinery: [[3.2, 4.5, 1.5, 2.2, 15.55, 16.25], [-5.55, -4.85, 1.4, 2.1, 5.25, 6.55], [-3.1, -1.8, 1.5, 2.2, -13.55, -12.85]],
  crane: [[6.46, 6.78, 0, 0.46, 14.9, 15.2], [-6.78, -6.46, 0, 0.46, 14.9, 15.2], [6.46, 6.78, 0, 0.46, -18.3, -18], [-6.78, -6.46, 0, 0.46, -18.3, -18]],
};
export function addClutterColliders(platform) {
  (SOLID[platform.id] ?? []).forEach(([x0, x1, y0, y1, z0, z1], i) => platform.addCollider({ name: `extra_${i}`, kind: 'clutter', c: [(x0 + x1) / 2, D + (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0] }));
  (CLUTTER[platform.id] ?? []).forEach(([n, x, z, ry = 0, o = {}], i) => { const s = SIZE[n]; if (o.solid && s) platform.addCollider({ name: `clutter_${i}`, kind: 'clutter', c: [x, D + s[1] / 2, z], s, ry: (ry * Math.PI) / 180 }); }); }
/** Props of one car as meshes, or null. They merge into a single draw. */
export function clutterMeshes(assets, id) {
  const src = assets.scene('props/clutter'), rows = CLUTTER[id]; if (!src || !rows) return null; const g = new Group(); g.name = 'clutter';
  for (const [n, x, z, ry = 0, o = {}] of rows) { const node = src.getObjectByName(n); if (!node) { console.warn('[convoy] no prop', n); continue; } const c = node.clone(true); c.position.set(x, D + (o.y ?? 0), z); c.rotation.set(0, (ry * Math.PI) / 180, 0); c.scale.multiplyScalar(o.s ?? 1); g.add(c); } g.updateMatrixWorld(true); return g;
}
