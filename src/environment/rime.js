// Rime on everything of the older parts that part nine still shows (town, tower, headframe, the Cut, the Underwriter), and how far up the Cut it has got. The frost comes from the sea: it has a front, a ragged line across the land
// that goes up the hill as `frostline(0..1)` rises. Every material here asks the same few numbers, so town, ground and masonry turn white together. What a section wears itself is wearGlobals.uFrost (render/materials.js).
// The front is measured in the metres of the Cut (z -168 is the sea gate, 104 the wharf), wherever the Cut is drawn: at its own place, seen from the mole (OFF) or lying behind the town.
import { Vector2, Vector4 } from 'three'; import { clamp01, lerp } from '../core/math.js';

/** Where the origin of the Cut lies while one stands on the mole: its sea gate is the one the works begin at. x, z. */ export const OFF = [2, 272];
/** frostline -> z of the front, in the metres of the Cut: over the ice, sea gate, dock, flight, wharf, brine works, last house. */
export const FRONT = [[0, -1500], [0.05, -300], [0.10, -168], [0.25, -88], [0.40, -16], [0.60, 56], [0.70, 104], [0.85, 330], [1, 1500]];
export const frontAt = (k) => { k = clamp01(k); for (let i = 1; i < FRONT.length; i++) if (k <= FRONT[i][0]) { const [a, p] = FRONT[i - 1], [b, q] = FRONT[i]; return lerp(p, q, (k - a) / (b - a)); } return FRONT.at(-1)[1]; };
export const rimeU = { /** z of the front, how much there is behind it, how much of it has melted; and, for part ten, how hard it rains (what is rimed can get wet). */ uRime: { value: new Vector4(-1500, 0, 0, 0) }, /** From the world to the metres of the Cut: cos, sin, x, z. */ uRimeAt: { value: new Vector4(1, 0, 0, 0) }, tRime: { value: null } };
/** A place of the world in the metres of the Cut, and the share of rime there (n: noise 0..1, for the ragged edge). */
export const RIME_GLSL = /* glsl */`uniform vec4 uRime, uRimeAt;
vec2 toCut(vec2 p) { return vec2(uRimeAt.x * p.x + uRimeAt.y * p.y + uRimeAt.z, uRimeAt.x * p.y - uRimeAt.y * p.x + uRimeAt.w); }
float rimeShare(vec2 world, float n) { if (uRime.y <= 0.0) return 0.0; vec2 q = toCut(world); return uRime.y * smoothstep(16.0, -16.0, q.y + 0.35 * max(abs(q.x) - 60.0, 0.0) + (n - 0.5) * 70.0 - uRime.x); }
const vec3 RIME_WHITE = vec3(0.69, 0.765, 0.85);`;
/** The same share in JS, without the noise. */
export const rimeShare = (x, z) => { const { x: F, y: k } = rimeU.uRime.value, a = rimeU.uRimeAt.value; if (k <= 0) return 0; const u = a.x * x + a.y * z + a.z, v = a.x * z - a.y * x + a.w, t = clamp01((16 - (v + 0.35 * Math.max(Math.abs(u) - 60, 0) - F)) / 32); return k * t * t * (3 - 2 * t); };

const swap = (s, a, b) => { if (!s.includes(a)) console.warn('[rime] three.js changed:', a); return s.replace(a, b); };
/**
 * Let a standard material (or one made from it) take rime: feathers on upward faces and into the wind it grew in (RIME_WIND in render/rime.js), thin and patchy elsewhere, nothing on what glows. own: it is always white, wherever the front stands (what stands out on the ice). heavy: how thick, 0..1.
 */
export function rimed(m, { own = false, heavy = 0.5 } = {}) {
  if (m.userData.rimed) return m; m.userData.rimed = true; const before = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), u = { ...rimeU, uRimeOwn: { value: new Vector2(own ? 1 : 0, heavy) } }; m.customProgramCacheKey = () => `${key ? key() : ''}+rime`;
  m.onBeforeCompile = function (s, r) {
    before?.call(this, s, r); Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vRimeP;'), '#include <project_vertex>', `#include <project_vertex>
	{ vec4 q_ = vec4(transformed, 1.0);
	#ifdef USE_INSTANCING
	q_ = instanceMatrix * q_;
	#endif
	vRimeP = (modelMatrix * q_).xyz; }`);
    s.fragmentShader = swap(swap(s.fragmentShader, '#include <common>', `#include <common>\nvarying vec3 vRimeP; uniform sampler2D tRime; uniform vec2 uRimeOwn; ${RIME_GLSL}`), '#include <clearcoat_normal_fragment_begin>', /* glsl */`#include <clearcoat_normal_fragment_begin>
	if (uRime.y > 0.0 || uRimeOwn.x > 0.0) {
		vec3 w_ = inverseTransformDirection(normal, viewMatrix), o_ = abs(inverseTransformDirection(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), viewMatrix)); vec2 p_ = o_.y > 0.6 ? vRimeP.xz : o_.x > o_.z ? vRimeP.zy : vRimeP.xy; float far_ = smoothstep(120.0, 500.0, length(vViewPosition)); vec4 a_ = texture2D(tRime, p_ / 61.0), b_ = mix(texture2D(tRime, p_.yx / 7.3 + 0.21), vec4(0.5), far_); 
		float k_ = max(rimeShare(vRimeP.xz, a_.r), uRimeOwn.x * (1.0 - 0.8 * uRime.z)), sea_ = max(dot(w_, vec3(0.80, 0.10, 0.59)), 0.0);
		k_ *= smoothstep(0.30 - 0.10 * far_, 0.86 + 0.05 * far_, 0.62 * uRimeOwn.y + 0.50 * max(w_.y, 0.0) + 0.24 * sea_ + (a_.a - 0.5) * 0.36 + (b_.a - 0.5) * 0.36 + 0.06);
		diffuseColor.rgb = mix(diffuseColor.rgb, RIME_WHITE * (0.86 + 0.26 * b_.r), k_ * 0.95); roughnessFactor = mix(roughnessFactor, 0.80, k_); metalnessFactor *= 1.0 - k_; diffuseColor.rgb *= 1.0 - 0.30 * uRime.z * (1.0 - k_); roughnessFactor = mix(roughnessFactor, 0.38, uRime.z * (1.0 - k_) * 0.6); }
	if (uRime.w > 0.0) { diffuseColor.rgb *= 1.0 - 0.36 * uRime.w; roughnessFactor = mix(roughnessFactor, 0.34, 0.75 * uRime.w); }`);
  }; return m;
}
/** Every mesh below o gets rimed copies of its materials; one copy per material. What glows or adds light is left alone. */
export function rimeAll(o, opt) { const M = new Map(), one = (m) => { if (!m.isMeshStandardMaterial || m.userData.glow || m.emissiveIntensity > 1.5 && m.emissive?.getHex()) return m; if (!M.has(m)) { const own = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null, k = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null, c = m.clone(); c.name = m.name; c.userData = { ...m.userData }; if (c.uniforms_?.uRimeK) c.uniforms_.uRimeK.value = 0; /* not twice, and only behind the front */ if (own) c.onBeforeCompile = own; if (k) c.customProgramCacheKey = k; M.set(m, rimed(c, opt)); } return M.get(m); }; o.traverse((q) => { if (q.isMesh) q.material = Array.isArray(q.material) ? q.material.map(one) : one(q.material); }); return o; }
