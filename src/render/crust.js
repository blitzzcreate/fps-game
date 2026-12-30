// Crystal and rain on whatever stands about (part ten, section 22 of docs/ARCHITECTURE.md): what wearGlobals.uCrust and wearGlobals.uRain mean, 0..1 both.
//   - Crust: salt the way it grows out of brine that current has gone through: cubes, square and glassy, in stairs, white with the vitriol blue in their depth. It sits on edges, undersides and in corners. Every WearMaterial has it, scaled by the same `frost` parameter as rime (rime.js), and whatever glows has none.
//   - Rain: porous things go dark, everything goes glossy, water stands on what looks up and runs down what does not. Nothing under the one roof that hpShelter() knows gets wet.
//   - withCrust(material, k, metres) puts both on any other lit material whose geometry has a uv. CRUST_PARS with hpCrust() and hpWet() are for shaders that do their own thing.
// Who writes the numbers: the crust and the rain of the town are the convoy art's (crust(), rainfall()), the rain on the works the environment's (with the weather). Each of them takes back what it wrote; the renderer only keeps the crust off the player's hands, the rain off them under a roof, and moves uWearTime.
import { RIME_PARS, rimeUniforms } from './rime.js';

/** The blue of the current, linear: #2a5cff. */ export const VITRIOL = [0.0232, 0.1070, 1.0];
/** A GLSL vec3 of three numbers. */ export const vec3of = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;
/** Uniforms, shared; materials.js spreads them into wearGlobals. */
export const crustUniforms = { uCrust: { value: 0 }, uRain: { value: 0 }, /** Seconds, for what runs down and falls. */ uWearTime: { value: 0 } };

export const CRUST_PARS = /* glsl */`
${RIME_PARS}
#ifndef HP_CRUST
#define HP_CRUST
uniform float uCrust, uRain, uWearTime;
/** One size of cube on a grid of s metres: x how much is covered, y how far down its stairs one looks 0..1, zw slope of its faces. want: share of the cells that have one. */
vec4 hpCubes(vec2 p, float s, float want, float px) {
  vec2 q = p / s; q.x += 0.5 * mod(floor(q.y), 2.0) + 0.13 * floor(q.y); vec2 id = floor(q), f = fract(q) - 0.5, r = hpRimeHash(id), a = abs(f); float half_ = 0.30 + 0.21 * r.y, m = max(a.x, a.y), soft = max(px / s, 0.02);
  float on = step(1.0 - want, r.x) * (1.0 - smoothstep(half_ - soft, half_ + soft * 0.2, m)); if (on <= 0.0) return vec4(0.0);
  float t = m / half_, stair = floor(t * 4.0) / 3.0, riser = smoothstep(0.30, 0.0, abs(fract(t * 4.0) - 0.06)); vec2 out_ = a.x > a.y ? vec2(sign(f.x), 0.0) : vec2(0.0, sign(f.y)); bool hollow = r.y > 0.45;
  return vec4(on, hollow ? 1.0 - min(stair, 1.0) : 0.25 * r.y, (hollow ? -out_ * riser * 0.7 : vec2(0.0)) + out_ * smoothstep(0.86, 1.0, t) * 0.9 + (r - 0.5) * 0.30);
}
/** Crystal on a surface: how much of it is covered, 0..1. n: world normal, uv: metres, open: 1 in the open .. 0 in a corner, edge: 1 on a worn edge, k: how much this thing takes. bump: its slope in uv; deep: how much of the blue one sees in it, 0..1. */
float hpCrust(vec3 n, vec2 uv, float open, float edge, float k, out vec2 bump, out float deep) {
  bump = vec2(0.0); deep = 0.0; float want = uCrust * k * clamp(0.90 * smoothstep(0.20, 0.75, edge) + 0.55 * smoothstep(0.1, -0.7, n.y) + 0.70 * smoothstep(0.30, 0.80, 1.0 - open), 0.0, 1.0); if (want <= 0.004) return 0.0;
  float patch_ = texture2D(tFrost, uv * 0.21 + 0.37).g * 0.65 + texture2D(tFrost, uv * 0.83 + 0.11).g * 0.35, w = smoothstep(0.02, 0.26, want - patch_ * 0.66), px = max(length(dFdx(uv)), length(dFdy(uv))); if (w <= 0.0) return 0.0; // it grows in clumps, close together, never as single squares strewn over a floor
  vec4 a = hpCubes(uv, 0.105, w * 0.55, px), b = hpCubes(mat2(0.94, 0.34, -0.34, 0.94) * uv + 3.1, 0.043, w * 0.97, px); vec4 c = a.x > 0.0 ? a : b; float far = smoothstep(0.012, 0.045, px); // cubes smaller than a pixel are an even crust
  c = mix(c, vec4(w * 0.72, 0.35, 0.0, 0.0), far); float film = smoothstep(0.20, 0.75, w) * 0.72; bump = c.zw * c.x; deep = c.y; return max(c.x, film);
}
/** Its colour, by how deep one looks into it. */
vec3 hpCrustColor(float deep) { return mix(vec3(0.74, 0.80, 0.88), vec3(0.13, 0.24, 0.62), deep * 0.85); }
/** Light of its own: hardly any, only so that the blue is there in the shade as well. */
vec3 hpCrustGlow(float deep) { return ${vec3of(VITRIOL)} * (0.05 + 0.32 * deep); }
/** Rain on a surface at p: takes its colour, roughness and slope and gives them back wet. sky: how much of the sky is over it. */
void hpWet(vec3 n, vec3 p, vec2 uv, float sky, inout vec3 col, inout float rough, inout float metal, inout vec2 bump) {
  float up = smoothstep(0.25, 0.9, n.y), wet = uRain * sky * mix(0.30, 1.0, smoothstep(-0.6, 0.15, n.y)); if (wet <= 0.004) return; float porous = smoothstep(0.35, 0.9, rough) * (1.0 - metal);
  float stands = up * smoothstep(0.42, 0.62, texture2D(tFrost, p.xz * 0.31 + 0.23).g * 0.7 + texture2D(tFrost, p.xz * 1.3).g * 0.3), side = 1.0 - up;
  vec2 q = vec2((abs(n.x) > abs(n.z) ? p.z : p.x) * 2.6, p.y * 0.16 + uWearTime * 0.21); float a = texture2D(tFrost, q).g, run = side * smoothstep(0.58, 0.80, a);
  col *= mix(1.0, 0.56, wet * porous); col *= 1.0 - 0.18 * wet * run * porous; rough = mix(rough, mix(mix(rough * 0.45, 0.20, porous * 0.5), 0.07, max(stands, run * 0.8)), wet); bump *= 1.0 - wet * 0.75 * max(stands, 0.35);
  if (run > 0.0) bump.x += wet * run * (texture2D(tFrost, q + vec2(0.012, 0.0)).g - a) * 2.2;
}
#endif
`;

/** How much sky is over a point, inside main() of a lit shader: nothing under the roof. */
export const SKY_OVER = (p) => /* glsl */`
#if defined( USE_ENVMAP ) && defined( STANDARD )
smoothstep(0.55, 0.97, hpShelter(${p}))
#else
1.0
#endif
`;

/** Crust and rain for a lit material that is not a WearMaterial (plaster, scanned props): k scales the crust. The geometry needs a uv in metres; `metres` stretches one that is not. Call it once, before the material is first drawn; not on anything that glows. */
export function withCrust(m, k = 1, metres = 1) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), n = (v) => Number(v).toFixed(3); m.onBeforeCompile = function (s, r) {
    before?.call(this, s, r); Object.assign(s.uniforms, rimeUniforms, crustUniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCrustUv; varying vec3 vCrustW;').replace('#include <project_vertex>', `#include <project_vertex>
      { vCrustUv = uv * ${n(metres)}; vec4 q = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      q = instanceMatrix * q;
      #endif
      vCrustW = (modelMatrix * q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCrustUv; varying vec3 vCrustW; float hpCrusted = 0.0, hpCrustDeep = 0.0; vec2 hpCrustTilt = vec2(0.0);\n${CRUST_PARS}`)
      .replace('#include <lights_physical_fragment>', `
#ifndef FLAT_SHADED
      if (uCrust > 0.0 || uRain > 0.0) { vec3 wn = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix); float sky = ${SKY_OVER('vCrustW')};
        if (uCrust > 0.0) { hpCrusted = hpCrust(wn, vCrustUv, 1.0, 0.0, ${n(k)}, hpCrustTilt, hpCrustDeep); diffuseColor.rgb = mix(diffuseColor.rgb, hpCrustColor(hpCrustDeep), hpCrusted * 0.95); roughnessFactor = mix(roughnessFactor, 0.16, hpCrusted); metalnessFactor *= 1.0 - hpCrusted; totalEmissiveRadiance += hpCrustGlow(hpCrustDeep) * hpCrusted; }
        vec2 b = vec2(0.0); if (uRain > 0.0) hpWet(wn, vCrustW, vCrustUv, sky, diffuseColor.rgb, roughnessFactor, metalnessFactor, b); }
#endif
#include <lights_physical_fragment>`);
  }; m.customProgramCacheKey = () => `${key()}Crust${n(k)}/${n(metres)}`; return m;
}
