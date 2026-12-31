// The open sea (part twelve, section 24 of docs/ARCHITECTURE.md): ctx.render.sea. A long slow swell, foam along the hull, the wake; the environment lays the water, this shades it.
//   material() -> the shared material of the water; level: world y of the calm surface (LODESTAR.sea); update(camera position, now, environment map, its strength); reset().
// PLACEHOLDER of the ground job: the render agent of part twelve writes the shader (no full reflection pass above a third of the frame's cost, an environment lookup on low) and keeps the names.
import { MeshStandardMaterial } from 'three'; import { LODESTAR } from '../world/layout.js';
export function createSea() { let m = null; return { level: LODESTAR.sea, material: () => (m ??= new MeshStandardMaterial({ name: 'M_sea', color: 0x1c3a44, roughness: 0.16, metalness: 0 })), update() {}, reset() {} }; }
