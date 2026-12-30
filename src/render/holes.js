// Holes in the roofs of the minster (part eleven, section 23 of docs/ARCHITECTURE.md): what comes in through them is cold sky, and rain. Each is a window lying on its back: a soft light from above for whatever stands near it, worked out from where it is, no three.js light and no shadow.
//   - The environment says which roofs there are (setRoofs, from the sections' `roofs`) and what the sky over them sends down (holeUniforms.uHoleCol). It draws the rain in them too (environment/minsterair.js).
//   - saltstone.js has it. withHoles(material) puts it on any other lit material: call it once, before that is first drawn. HOLE_LIGHT_GLSL is for shaders that do their own thing: hpHoleLight(p, n), radiance on a surface at world p facing n; hpHoleWet(p), 0..1, is p right under one.
import { Color, Vector4 } from 'three';

/** Holes that count at once: the nearest ones. */ export const HOLES = 6;
export const holeUniforms = { /** x0, z0, x1, z1, world. */ uHoleBox: { value: Array.from({ length: HOLES }, () => new Vector4()) }, /** height, strength 0..1 */ uHoleY: { value: Array.from({ length: HOLES }, () => new Vector4()) }, uHoleN: { value: 0 }, /** Radiance of the sky seen through them. */ uHoleCol: { value: new Color(0, 0, 0) } };

export const HOLE_LIGHT_GLSL = /* glsl */`
#ifndef HP_HOLES
#define HP_HOLES
uniform vec4 uHoleBox[${HOLES}], uHoleY[${HOLES}]; uniform int uHoleN; uniform vec3 uHoleCol;
vec3 hpHoleLight(vec3 p, vec3 n) {
  float e = 0.0; for (int i = 0; i < ${HOLES}; i++) { if (i >= uHoleN) break; vec4 b = uHoleBox[i]; float h = uHoleY[i].x - p.y; if (h < 0.2) continue; vec2 q = clamp(p.xz, b.xy, b.zw), m = mix(q, 0.5 * (b.xy + b.zw), 0.5); vec3 l = vec3(m.x - p.x, h, m.y - p.z); float d2 = dot(l, l), A = (b.z - b.x) * (b.w - b.y); l *= inversesqrt(d2); e += uHoleY[i].y * A * l.y * max(dot(n, l) * 0.85 + 0.15, 0.0) / (d2 + A * 0.32); }
  return uHoleCol * e * 0.3183;
}
float hpHoleWet(vec3 p) { float w = 0.0; for (int i = 0; i < ${HOLES}; i++) { if (i >= uHoleN) break; vec4 b = uHoleBox[i]; if (p.y > uHoleY[i].x) continue; vec2 e = min(p.xz - b.xy, b.zw - p.xz); w = max(w, smoothstep(-0.5, 0.15, min(e.x, e.y)) * uHoleY[i].y); } return w; }
#endif
`;

/** Every hole there is: {box: [x0, z0, x1, z1], y, open 0..1}, world metres. */ let all = [], best = [];
export const setHoles = (list) => { all = list; best = []; if (!list.length) holeUniforms.uHoleN.value = 0; };
/** Before a frame: which are the nearest to `eye`. The last one fades, so that none jumps in. */
export function updateHoles(eye) {
  const u = holeUniforms; if (!all.length) return; best = all.filter((h) => h.open > 0.002); for (const h of best) { const [a, b, c, d] = h.box; h.d_ = Math.hypot(Math.max(a - eye.x, eye.x - c, 0), h.y - eye.y, Math.max(b - eye.z, eye.z - d, 0)); } best.sort((a, b) => a.d_ - b.d_);
  const far = best[HOLES]?.d_ ?? 1e9, n = (u.uHoleN.value = Math.min(HOLES, best.length)); for (let i = 0; i < n; i++) { const h = best[i]; u.uHoleBox.value[i].set(...h.box); u.uHoleY.value[i].set(h.y, h.open * Math.min(1, Math.max(0, (far - h.d_) / (far * 0.15))), 0, 0); }
}

/** The same light for a lit material of somebody else's. */
export function withHoles(m) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m); m.onBeforeCompile = function (s, r) {
    before?.call(this, s, r); Object.assign(s.uniforms, holeUniforms); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HOLE_LIGHT_GLSL}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if defined( USE_ENVMAP ) && defined( STANDARD )
      if (uHoleN > 0) reflectedLight.indirectDiffuse += material.diffuseColor * hpHoleLight(hpWorldPos(), inverseTransformDirection(normal, viewMatrix));
      #endif`);
  }; m.customProgramCacheKey = () => `${key()}Holes`; return m;
}
