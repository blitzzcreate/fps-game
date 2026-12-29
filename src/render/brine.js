// The floor of the pans (part ten, section 22 of docs/ARCHITECTURE.md): ctx.render.brine. PLACEHOLDER of the ground job, flat and plain: the render agent of part ten writes the shared shader (dry: matt cracked clay or slate with a salt bloom; wet: a mirror two fingers deep with the cloud in it; live: vitriol blue in branching lines that run in from the bar) and keeps the shape.
// Geometry, all but `position` may be missing: `normal`, and `brine` (vec4, written by whoever draws the pans): x 0 dry .. 1 wet, y 0..1 live, z 0..1 about to go live (it shivers), w metres to the nearest bar in this pan / 8.
import { Color, DoubleSide, MeshStandardMaterial } from 'three';
/** material({tint}): one shared material per tint. update(camera position, time): the renderer calls it once a frame, the stand-in too. */
export function createBrine() {
  const made = new Map(); return {
    material({ tint = null } = {}) { const c = new Color(tint ?? 0x8a8478), key = c.getHexString(); let m = made.get(key); if (!m) made.set(key, (m = new MeshStandardMaterial({ name: 'M_brine', color: c, roughness: 0.4, metalness: 0.05, side: DoubleSide }))); return m; },
    update(/* camera position, time */) {},
  };
}
