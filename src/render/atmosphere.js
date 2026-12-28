// Dust haze shared by every material in the world.
//
// Importing this file replaces three.js's fog chunks, so any built-in material (and any ShaderMaterial that includes the
// fog chunks and merges UniformsLib.fog) gets the same haze as the ground, the sky and the mountains. Custom shaders:
//
//   import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js';
//   uniforms: { ...atmoUniforms, ... }          // shared by reference, never clone the array
//   vec3 ray = worldPosition - cameraPosition;
//   colour = atmoApply(colour, ray);            // lit or emissive surfaces, alpha-blended particles
//   colour *= atmoTransmittance(ray);           // additive particles and glows: fade, never add haze
//
// One flat Float32Array holds all values. three.js copies typed arrays by reference when it clones uniforms, so writing to it
// here updates every program.
import { Color, FogExp2, ShaderChunk, ShaderLib, UniformsLib, Vector3 } from 'three'; import { HALLS } from './interior.js';

/** vec4 slots. */
const N = 8;
const A = new Float32Array(N * 4);
export const atmoUniforms = { uAtmo: { value: A } };

export const ATMO_GLSL = /* glsl */`
#ifndef HP_ATMO
#define HP_ATMO
// 0: haze colour away from the sun, density at y=0 (1/m)   1: extra haze colour towards the sun, height falloff (1/m)
// 2: direction to the sun, glow tightness (HG g)           3: ground dust colour, density at y=0
// 4: ground dust falloff, clear radius (m), hardness 0..1 (storm: near things stay readable), sky veil
// 5: direction to the last lightning strike, how much old window glass takes from what is seen outside a hall of Head Office   6: far fires along the horizon: colour, falloff with height   7: lightning flash colour, storm amount
uniform vec4 uAtmo[${N}];
/** Seen from inside through a window: 1, or less for whatever stands outside the tower. The eye indoors is open two stops wider than outdoors. */
float atmoGlass(vec3 ray) { if (uAtmo[5].w <= 0.0) return 1.0; vec3 p = cameraPosition + ray; return abs(p.x) > (p.z > ${HALLS[2].z1.toFixed(1)} ? ${HALLS[1].half.toFixed(1)} : p.z > ${HALLS[3].z1.toFixed(1)} ? ${HALLS[2].half.toFixed(1)} : ${HALLS[3].half.toFixed(1)}) + 0.02 || p.y < 0.2 ? 1.0 - uAtmo[5].w : 1.0; }
float atmoLayer(float density, float falloff, float camY, float dy, float len) {
  float k = clamp(falloff * dy, -40.0, 40.0); float f = abs(k) > 1e-3 ? (1.0 - exp(-k)) / k : 1.0 - 0.5 * k;
  return density * exp(-falloff * max(camY, 0.0)) * len * f;
}
/** Optical depth from the camera to camera + ray. */
float atmoDepth(vec3 ray) {
  float len = length(ray), l = max(len - uAtmo[4].y, 0.0), s = l / max(len, 1e-4);
  float t = atmoLayer(uAtmo[0].w, uAtmo[1].w, cameraPosition.y, ray.y * s, l) + atmoLayer(uAtmo[3].w, uAtmo[4].x, cameraPosition.y, ray.y * s, l);
  return mix(t, t * t * 0.32, uAtmo[4].z); // hard fog: same reach, but close shapes keep their contrast
}
float atmoTransmittance(vec3 ray) { return exp(-atmoDepth(ray)); }
/** Colour of an infinitely deep layer of haze seen along dir (unit). */
vec3 atmoInscatter(vec3 dir) {
  float c = dot(dir, uAtmo[2].xyz), g = uAtmo[2].w; float hg = (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * c, 1e-4), 1.5); hg /= 1.0 + hg * 0.055; // forward scattering, rolled off so the glow has no plateau
  float wide = 0.5 + 0.5 * c; wide *= wide;
  return uAtmo[0].rgb + uAtmo[1].rgb * (0.30 * wide + 0.085 * hg) + uAtmo[6].rgb * exp(-abs(dir.y) * uAtmo[6].w);
}
/** Lightning lights the dust behind things more than the dust in front of them, so shapes turn into silhouettes. */
vec3 atmoFlash(vec3 dir, float t) { float c = 0.5 + 0.5 * dot(dir, uAtmo[5].xyz); return uAtmo[7].rgb * (0.30 + 0.90 * c * c * c) * (1.0 - t) * (1.0 - t); }
/** rgb: haze colour, a: how much of it lies between the camera and camera + ray. For blending in a vertex shader or by hand. */
vec4 atmoHaze(vec3 ray) { vec3 dir = ray / max(length(ray), 1e-4); float t = atmoTransmittance(ray); return vec4(atmoInscatter(dir) + atmoFlash(dir, t) / max(1.0 - t, 1e-3), 1.0 - t); }
vec3 atmoApply(vec3 col, vec3 ray) {
  float t = atmoTransmittance(ray); vec3 dir = ray / max(length(ray), 1e-4);
  return (col * t + atmoInscatter(dir) * (1.0 - t) + atmoFlash(dir, t)) * atmoGlass(ray);
}
/** Haze in front of the sky dome along dir. */
vec3 atmoSky(vec3 col, vec3 dir) {
  float up = max(dir.y, 0.0) + 0.0035, tau = uAtmo[0].w * exp(-uAtmo[1].w * max(cameraPosition.y, 0.0)) / (uAtmo[1].w * up) + uAtmo[3].w * exp(-uAtmo[4].x * max(cameraPosition.y, 0.0)) / (uAtmo[4].x * up) + uAtmo[4].w;
  float t = exp(-tau); return col * t + atmoInscatter(dir) * (1.0 - t) + atmoFlash(dir, t);
}
#endif
`;

/** Drop-in for effect shaders that want one call: vec4 fxHaze(world, eye) = haze colour and amount. Needs atmoUniforms. */
export const FX_HAZE_GLSL = /* glsl */`${ATMO_GLSL}
vec4 fxHaze(vec3 world, vec3 eye) { return atmoHaze(world - eye); }
`;

/** Editable copy; call commit() after changing it. Colours are linear radiance. */
export const atmosphere = {
  haze: new Color(0.42, 0.47, 0.53), glow: new Color(1.5, 1.12, 0.75), density: 1 / 3800, falloff: 1 / 320, g: 0.74, sunDir: new Vector3(-0.62, 0.44, -0.65).normalize(),
  dust: new Color(0.6, 0.55, 0.48), dustDensity: 1 / 5200, dustFalloff: 1 / 7, clear: 0, hardness: 0, skyVeil: 0, rim: new Color(0, 0, 0), rimFall: 9, /** 0..1, see atmoGlass(). */ glass: 0, flash: new Color(0, 0, 0), flashDir: new Vector3(0, 1, 0), storm: 0,
  commit() {
    A.set([this.haze.r, this.haze.g, this.haze.b, this.density, this.glow.r, this.glow.g, this.glow.b, this.falloff, this.sunDir.x, this.sunDir.y, this.sunDir.z, this.g, this.dust.r, this.dust.g, this.dust.b, this.dustDensity, this.dustFalloff, this.clear, this.hardness, this.skyVeil], 0);
    A[20] = this.flashDir.x; A[21] = this.flashDir.y; A[22] = this.flashDir.z; A[23] = this.glass; A[24] = this.rim.r; A[25] = this.rim.g; A[26] = this.rim.b; A[27] = this.rimFall; A[28] = this.flash.r; A[29] = this.flash.g; A[30] = this.flash.b; A[31] = this.storm;
  },
  /** The same maths on the CPU, for tests and for sizing effects: fraction of light that survives between two heights over a distance. */
  transmittance(camY, y, dist) {
    const l = Math.max(dist - this.clear, 0), dy = (y - camY) * (l / Math.max(dist, 1e-4)); const layer = (d, f) => { const k = Math.min(40, Math.max(-40, f * dy)), q = Math.abs(k) > 1e-3 ? (1 - Math.exp(-k)) / k : 1 - 0.5 * k; return d * Math.exp(-f * Math.max(camY, 0)) * l * q; };
    const t = layer(this.density, this.falloff) + layer(this.dustDensity, this.dustFalloff); return Math.exp(-(t + (t * t * 0.32 - t) * this.hardness));
  },
};
atmosphere.commit();

/** One fog object for all scenes: three.js only uses it to switch the chunks on. */
export const fogSwitch = new FogExp2(0x9aa7b4, 0.0002);

ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
  varying vec3 vFogRay;
#endif
`;
ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
  vFogRay = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
`;
ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
  varying vec3 vFogRay;
  ${ATMO_GLSL}
#endif
`;
ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
  gl_FragColor.rgb = atmoApply( gl_FragColor.rgb, vFogRay );
#endif
`;
UniformsLib.fog.uAtmo = atmoUniforms.uAtmo;
for (const k in ShaderLib) if (ShaderLib[k].uniforms?.fogColor) ShaderLib[k].uniforms.uAtmo = atmoUniforms.uAtmo;
