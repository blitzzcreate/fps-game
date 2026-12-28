// Beams that light the dust they cross. Underground a cloud shows because a lamp is on it. What the salt carries, the mains, the cap lamp and the lamps the renderer knows (`ctx.render.pit`) come from src/render/pit.js, hpPitAir();
// here are the lamps that only effects know: a `lamp_beam` whose owner has not hung a lamp with the renderer. Read in the vertex shader of the sprites (PUFF_VERT). They light no walls.
import { Vector3, Vector4 } from 'three';

export const SPOTS = 3;
/** Uniforms: position + reach, direction + cosine of the outer edge, colour + cosine of the inner edge. A reach of 0 is off. */
export const spotUniforms = () => ({ uSA: { value: Array.from({ length: SPOTS }, () => new Vector4(0, -999, 0, 0)) }, uSD: { value: Array.from({ length: SPOTS }, () => new Vector4(0, 0, -1, 1)) }, uSC: { value: Array.from({ length: SPOTS }, () => new Vector4(0, 0, 0, 1)) } });
export const SPOT_GLSL = /* glsl */`
uniform vec4 uSA[${SPOTS}], uSD[${SPOTS}], uSC[${SPOTS}];
vec3 fxSpots(vec3 p) {
  vec3 sum = vec3(0.0); for (int i = 0; i < ${SPOTS}; i++) { if (uSA[i].w <= 0.0) continue; vec3 d = p - uSA[i].xyz; float l = length(d), a = max(0.0, 1.0 - l / uSA[i].w), c = dot(d, uSD[i].xyz) / max(l, 1e-3); sum += uSC[i].rgb * (sqrt(a) * smoothstep(uSD[i].w, uSC[i].w, c) / (1.0 + l * l * 0.012)); }
  return sum;
}`;
/** Warm tungsten: the mains, the cap lamp, a hewer. */ export const TUNGSTEN = [1, 0.7, 0.4];
const far = (a, b) => a.far - b.far;
export class Spots {
  constructor(fx, U) { this.fx = fx; this.U = U; this.n = 0; this.list = []; }
  clear() { this.n = 0; for (const v of this.U.uSA.value) v.w = 0; }
  /** Once a frame: the three beams nearest the camera. */
  fill() {
    const { fx, list: L, U } = this, cam = fx.ctx.camera.position, known = fx.ctx.render?.pit?.lamps; this.clear(); L.length = 0; for (const e of fx.list) if (e.on && e.lit && e.name === 'lamp_beam' && !(e.node && known?.some((l) => l.node === e.node))) { e.far = e.pos.distanceToSquared(cam); L.push(e); } if (!L.length) return; if (L.length > SPOTS) L.sort(far);
    for (let i = 0; i < Math.min(SPOTS, L.length); i++) { const e = L[i], h = e.spread ?? 0.25, c = e.color ?? TUNGSTEN, k = 1.1 * Math.min(1.5, e.rate) * e.k; U.uSA.value[i].set(e.pos.x, e.pos.y, e.pos.z, (e.cut ?? e.len ?? 20) + 1.5); U.uSD.value[i].set(e.dir.x, e.dir.y, e.dir.z, Math.cos(h * 1.15)); U.uSC.value[i].set(c[0] * k, c[1] * k, c[2] * k, Math.cos(h * 0.45)); this.n++; }
  }
}
