// Field lines round a live coil (part twelve, section 24 of docs/ARCHITECTURE.md): ctx.render.field. Iron filings in the wet: faint lines from the face of a coil out into the air and back to its rim, lodestone blue-violet (#7a5cff).
//   material() -> one shared material for all of them, for instanced geometry with an attribute `uCoil` (vec4 per instance): x how much of it there is, 0..1 (rising in `warn`, 1 while it is on, falling), y seconds since it came on, z reach in metres, w seed.
// PLACEHOLDER of the ground job: the render agent of part twelve writes the shader and keeps the names.
import { AdditiveBlending, Color, DoubleSide, MeshBasicMaterial } from 'three';
/** Lodestone. On nothing one can use. */ export const LODESTONE = new Color(0x7a5cff);
export function createField() { let m = null; return { material: () => (m ??= new MeshBasicMaterial({ name: 'M_field', color: LODESTONE, transparent: true, opacity: 0.18, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })), update() {}, reset() {} }; }
