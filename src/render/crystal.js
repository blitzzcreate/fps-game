// Crystal (part ten, section 22 of docs/ARCHITECTURE.md): ctx.render.crystal. PLACEHOLDER of the ground job: the render agent of part ten writes the material (hard cubic facets by normal, white with the blue in its depth, a little light of its own while `uLive` is up) and keeps the shape. The crust on what stands in the town is wearGlobals.uCrust, the rain on it wearGlobals.uRain (materials.js), both 0..1.
import { Color, MeshStandardMaterial } from 'three';
/** material({tint}): one shared material per tint; its userData.uLive.value (0..1) is the light in it, shared by all of them. */
export function createCrystal() {
  const made = new Map(), uLive = { value: 0 }; return {
    uLive, material({ tint = null } = {}) { const c = new Color(tint ?? 0xcfdcf4), key = c.getHexString(); let m = made.get(key); if (!m) { made.set(key, (m = new MeshStandardMaterial({ name: 'M_crystal', color: c, roughness: 0.2, metalness: 0, flatShading: true }))); m.userData.uLive = uLive; } return m; },
    update(/* time */) {},
  };
}
/** ctx.render.storm: how dark the thunderhead makes it, 0..1. set(v, seconds). PLACEHOLDER as well: it only counts. */
export function createStorm() { const s = { v: 0, to: 0, rate: 0, set(v, seconds = 0) { s.to = Math.min(1, Math.max(0, v)); if (seconds > 0) s.rate = Math.abs(s.to - s.v) / seconds; else s.v = s.to; }, update(dt) { if (s.v !== s.to) { const k = s.rate * dt; s.v += Math.max(-k, Math.min(k, s.to - s.v)); } }, reset() { s.v = s.to = 0; } }; return s; }
