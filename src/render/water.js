// The surface of the water (part eight, section 20 of docs/ARCHITECTURE.md): ctx.render.water. PLACEHOLDER of the ground job, dark, smooth and flat: the render agent of part eight writes the shared shader (lamps and sky in it, foam by a mask, a soft edge) and keeps the shape.
import { Color, DoubleSide, MeshStandardMaterial } from 'three';
/** material({tint, foam}): one shared material per tint, for every sheet of water on stage. setLamps(list): the working lamps that stand in it, [{pos: Vector3 (world), color, power}]. */
export function createWater() {
  const made = new Map(), lamps = []; return {
    lamps, setLamps(list = []) { lamps.length = 0; lamps.push(...list); },
    material({ tint = 0x05090b, foam = 0 } = {}) { const key = `${new Color(tint).getHexString()}/${foam}`; let m = made.get(key); if (!m) made.set(key, (m = new MeshStandardMaterial({ name: 'M_water', color: tint, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86, depthWrite: true, side: DoubleSide }))); return m; },
  };
}
