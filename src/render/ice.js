// The surface of the ice (part nine, section 21 of docs/ARCHITECTURE.md): ctx.render.ice. PLACEHOLDER of the ground job, flat and plain: the render agent of part nine writes the shared shader (cracks and bubbles by parallax, the sky and the sun in it, holes, ice about to go, grit, rime at the edges) and keeps the shape.
// Geometry, all but `position` may be missing: `normal`, and `ice` (vec4, written by whoever draws the sheets): x 1 ice .. 0 open water, y 0..1 dark and wet (about to go), z 0..1 grit, w metres to the nearest bank / 4.
import { Color, DoubleSide, MeshStandardMaterial } from 'three';
/** material({tint, glaze}): one shared material per tint and kind. glaze: the thin milky kind on solid ground, else dark clear ice over water. update(): the renderer calls it once a frame, the stand-in too. */
export function createIce() {
  const made = new Map(); return {
    material({ tint = null, glaze = false } = {}) { const c = new Color(tint ?? (glaze ? 0xb9ccd6 : 0x2c4650)), key = `${c.getHexString()}/${glaze}`; let m = made.get(key); if (!m) made.set(key, (m = new MeshStandardMaterial({ name: glaze ? 'M_glaze' : 'M_ice', color: c, roughness: glaze ? 0.3 : 0.1, metalness: 0.05, side: DoubleSide }))); return m; },
    update(/* camera position, time, environment map */) {},
  };
}
