// Crystal (part ten, section 22 of docs/ARCHITECTURE.md): ctx.render.crystal. What the current leaves of brine: hard cubic facets, hoppers and stairs, glassy, white with the vitriol blue in its depth, and a little light of its own while `uLive` is up. Never salt (matt, bone-white), never rime (feathers).
//   - Geometry: only `position` is needed. Facets come from the triangles themselves (flat), so model hard cubes and leave normals alone. `glow` (float, may be instanced) is how much of the blue this one still has, 1 where it is missing: at 0 it is only salt, grey-white and dull.
//   - The pattern lies in the metres of the thing itself, on the plane a facet mostly looks along: it does not swim when the thing moves, and needs no uv.
//   - The crust on what stands in the town is wearGlobals.uCrust, the rain on it wearGlobals.uRain (crust.js), both 0..1. How dark the thunderhead makes it (ctx.render.storm) is at the end.
import { Color, DoubleSide, MeshStandardMaterial } from 'three'; import { CRUST_PARS, VITRIOL, crustUniforms, vec3of } from './crust.js'; import { rimeUniforms } from './rime.js';

const PARS = /* glsl */`
varying vec3 vCrP, vCrW; varying float vCrGlow; uniform float uLive, uOwnLive; float cDeep = 0.0, cLit = 0.0;
${CRUST_PARS}
`;
const SURFACE = /* glsl */`
{
  vec3 dx = dFdx(vCrP), dy = dFdy(vCrP), nl = normalize(cross(dx, dy) + vec3(1e-9)), an = abs(nl), T, B; vec2 P; float px = max(length(dx), length(dy));
  if (an.y > an.x && an.y > an.z) { P = vCrP.xz; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, 1.0); } else if (an.x > an.z) { P = vCrP.zy; T = vec3(0.0, 0.0, 1.0); B = vec3(0.0, 1.0, 0.0); } else { P = vCrP.xy; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
  // One looks into it: the cloud and the planes under the skin move against it.
  vec3 V = normalize(cameraPosition - vCrW), wn = inverseTransformDirection(normal, viewMatrix); float facing = saturate(dot(wn, V)); vec2 into = (V.xz + V.zy + V.xy) * 0.045; float side = P.x * 0.7 + P.y;
  float far = smoothstep(0.010, 0.040, px); vec4 a = hpCubes(P + floor(dot(nl, vec3(3.0, 5.0, 7.0)) * 4.0), 0.15, 0.46, px), b = hpCubes(P.yx + 1.7, 0.052, 0.42, px), c = a.x > 0.0 ? a : b * vec4(0.8, 0.7, 0.8, 0.8); c = mix(c, vec4(0.3, 0.12, 0.0, 0.0), far);
  float cloud = texture2D(tFrost, (P + into) / 0.62).g * 0.6 + texture2D(tFrost, (P + into * 2.6) / 1.7 + 0.4).g * 0.4, plane_ = texture2D(tFrost, (P + into * 1.6) / 0.9).r * (1.0 - far), glow = clamp(vCrGlow, 0.0, 1.0);
  // Cubes inside cubes: squares of two sizes behind the skin, each with a tone of its own. That is what tells it from ice, which is cloudy.
  float block = mix(hpRimeHash(floor((P + into * 2.2) / 0.21) + 5.0).x * 0.6 + hpRimeHash(floor((P + into) / 0.083) + 9.0).x * 0.4, 0.5, far); cDeep = clamp((0.06 + 0.66 * block * block + 0.26 * cloud) * mix(0.50, 1.0, facing) + 0.62 * c.y * c.x - 0.20 * plane_, 0.0, 1.0);
  vec3 tint = diffuseColor.rgb, milk = tint * vec3(1.10, 1.08, 1.04), heart = tint * vec3(0.12, 0.27, 0.74); vec3 col = mix(milk, heart, cDeep * 0.80); col = mix(col, milk, 0.45 * plane_); col = mix(vec3(dot(tint, vec3(0.30, 0.55, 0.15))) * (0.82 - 0.25 * cDeep), col, mix(0.25, 1.0, glow));
  roughnessFactor = mix(0.55, mix(0.09, 0.34, clamp(length(c.zw) * 1.4 + plane_ * 0.6, 0.0, 1.0)), glow); vec2 tilt = c.zw * c.x * 0.55; normal = normalize(normal + (viewMatrix * vec4(T * tilt.x + B * tilt.y, 0.0)).xyz * 0.6);
  if (uRain > 0.0) roughnessFactor *= 1.0 - 0.4 * uRain;
  cLit = max(uLive, uOwnLive) * glow; float breath = 0.80 + 0.20 * sin(uWearTime * 5.0 + side * 2.2 + cloud * 5.0); diffuseColor.rgb = mix(col, col * vec3(0.17, 0.31, 0.92), cLit * 0.85);
  // Light of its own: a trace of blue in the depth always, and while the current is up it stands in the heart of it, brightest where one looks straight in and along the stairs.
  totalEmissiveRadiance = ${vec3of(VITRIOL)} * (glow * 0.05 * cDeep + cLit * breath * (0.30 + 2.1 * cDeep + 0.9 * c.x * length(c.zw)));
}
`;
const SUM = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
const swap = (src, a, b) => { if (!src.includes(a)) console.warn('[crystal] shader has changed:', a); return src.replace(a, b); };

/** material({tint, own}): one shared material per tint; its userData.uLive.value (0..1) is the light in it, shared by all of them. own: a copy for one thing alone, with a uLive of its own on top of the shared one (the brighter counts); dispose of it yourself. */
export function createCrystal() {
  const made = new Map(), uLive = { value: 0 };
  const make = (c, own) => {
    const u = { ...rimeUniforms, ...crustUniforms, uLive, uOwnLive: { value: 0 } }, m = new MeshStandardMaterial({ name: 'M_crystal', color: c, roughness: 0.2, metalness: 0, flatShading: true, side: DoubleSide }); m.defaultAttributeValues = { glow: [1], normal: [0, 1, 0] }; m.userData.uLive = own ? u.uOwnLive : uLive; m.customProgramCacheKey = () => 'crystal';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute float glow; varying float vCrGlow; varying vec3 vCrP, vCrW;'), '#include <project_vertex>', `#include <project_vertex>
      { mat4 M = modelMatrix;
      #ifdef USE_INSTANCING
      M = M * instanceMatrix;
      #endif
      vec4 q = vec4(transformed, 1.0); vCrW = (M * q).xyz; vCrP = transformed * vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz)); vCrGlow = glow; }`);
      s.fragmentShader = swap(swap(swap(s.fragmentShader, '#include <common>', `#include <common>\n${PARS}`), '#include <emissivemap_fragment>', SURFACE), SUM, `// A flat facet mirrors a low sun whole: it may flash, not flare over half the picture.\n      totalSpecular = min(reflectedLight.directSpecular, vec3(2.5)) + min(reflectedLight.indirectSpecular, vec3(2.5));\n${SUM}`);
    }; return m;
  };
  return {
    uLive, material({ tint = null, own = false } = {}) { const c = new Color(tint ?? 0xcfdcf4); if (own) return make(c, true); const key = c.getHexString(); let m = made.get(key); if (!m) made.set(key, (m = make(c, false))); return m; },
    update(time = 0) { crustUniforms.uWearTime.value = time % 600; }, reset() { uLive.value = 0; },
  };
}

/** What the thunderhead takes from the whole picture at storm 1: stops, colour, and the white of the light turned grey-green. grade.js adds it to whatever grade is on. */
export const STORM = { stops: -0.30, sat: -0.12, wb: [0.955, 1.0, 0.985], vig: 0.05 };
/** ctx.render.storm: how dark the thunderhead makes it, 0..1. set(v, seconds). It comes on top of the grade and is the same for ground, works and sky; what the light itself does (sun, sky, haze) is the weather's. */
export function createStorm() { const s = { v: 0, to: 0, rate: 0, set(v, seconds = 0) { s.to = Math.min(1, Math.max(0, v)); if (seconds > 0) s.rate = Math.abs(s.to - s.v) / seconds; else s.v = s.to; }, update(dt) { if (s.v !== s.to) { const k = s.rate * dt; s.v += Math.max(-k, Math.min(k, s.to - s.v)); } }, reset() { s.v = s.to = 0; } }; return s; }
