// The Auditor's own materials. Glowing ones are single instances with uniforms, so the fight can drive each lamp, vent and pool of slag.
import { Color, MeshStandardMaterial, Vector4 } from 'three';
import { defineMaterial } from '../render/materials.js';

defineMaterial('M_aud_paint', { paint: 0x5c1a10, paint2: 0x1c1b1b, rough: 0.58, wear: 0.8, rust: 0.55, grime: 0.8, dust: 0.12 });
/** Steel that has been hot too often: straw, purple, blue. */
defineMaterial('M_aud_blued', { paint: 0x232a38, paint2: 0x3a2f3f, rough: 0.36, metal: 0.75, wear: 0.62, rust: 0.22, grime: 0.5, dust: 0.05, bare: 0x7d6444 });

const glowing = (key, uniforms, body, { color = 0x080505, rough = 0.5 } = {}) => () => {
  const m = new MeshStandardMaterial({ color, roughness: rough, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; uniform float uClock;\n${body[0]}`).replace('#include <emissivemap_fragment>', `{ ${body[1]} }`);
  }; m.customProgramCacheKey = () => key; return m;
};
const NOISE = `float ah(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float an(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(ah(i), ah(i + vec3(1,0,0)), f.x), mix(ah(i + vec3(0,1,0)), ah(i + vec3(1,1,0)), f.x), f.y), mix(mix(ah(i + vec3(0,0,1)), ah(i + vec3(1,0,1)), f.x), mix(ah(i + vec3(0,1,1)), ah(i + vec3(1,1,1)), f.x), f.y), f.z); }
  vec3 heat(float k) { vec3 c = mix(vec3(0.5, 0.03, 0.004), vec3(1.0, 0.23, 0.02), smoothstep(0.1, 0.55, k)); c = mix(c, vec3(1.0, 0.58, 0.16), smoothstep(0.55, 1.05, k)); return mix(c, vec3(1.0, 0.88, 0.6), smoothstep(1.0, 1.7, k)); }`;
const clock = { value: 0 };
/** The row of inspection lamps. uOn 0..1 lights them one after another, uDead 0..1 kills more and more, uLevel is the brightness. */
export const eyes = { uOn: { value: 0 }, uDead: { value: 0 }, uLevel: { value: 1 }, uClock: clock };
defineMaterial('M_aud_eye', glowing('aud_eye', eyes, ['uniform float uOn, uDead, uLevel;', `
  float id = floor((vRest.x + 2.31) / 0.66), h = abs(id - 3.0) / 3.4, k = fract(sin(id * 78.233 + 1.7) * 9631.13); float lit = smoothstep(h, h + 0.06, uOn) * (1.0 - smoothstep(k, k + 0.03, uDead - 0.03));
  float fail = (uDead > 0.01 && abs(k - uDead) < 0.14) ? step(0.4, fract(sin(floor(uClock * 17.0) * 7.7 + id) * 913.7)) : 1.0; totalEmissiveRadiance = vec3(1.0, 0.035, 0.008) * uLevel * 11.0 * max(0.006, lit * mix(0.2, 1.0, fail));`]));
/** Cooling vents of the four drive trucks (x: front left, y: front right, z: back left, w: back right) and the seals of the tilt rams (uRam: left, right). 0 dark, 1 hot, above that a hit. */
export const vents = { uTruck: { value: new Vector4(1, 1, 1, 1) }, uRam: { value: new Vector4(0, 0, 0, 0) }, uClock: clock };
defineMaterial('M_aud_vent', glowing('aud_vent', vents, ['uniform vec4 uTruck, uRam;', `
  bool low = vRest.y < 2.4, right = vRest.x > 0.0; float g = low ? (vRest.z < 0.0 ? (right ? uTruck.y : uTruck.x) : (right ? uTruck.w : uTruck.z)) : (right ? uRam.y : uRam.x);
  float p = 0.82 + 0.18 * sin(uClock * 7.0 + vRest.z * 0.7 + vRest.x); totalEmissiveRadiance = mix(vec3(1.0, 0.3, 0.03), vec3(1.0, 0.78, 0.42), clamp(g - 1.0, 0.0, 1.0)) * (0.02 + 9.0 * g * p);`]));
/** Molten metal: the crucible's pool and glowing seams (uPool), and the core on the trolley (uCore). */
export const melt = { uPool: { value: 0.6 }, uCore: { value: 0.4 }, uClock: clock };
defineMaterial('M_aud_melt', glowing('aud_melt', melt, [`uniform float uPool, uCore; ${NOISE}`, `
  float up = step(5.65, vRest.y), h = mix(uPool, uCore, up); vec3 q = vRest * 2.1 + vec3(0.0, -uClock * mix(0.12, 1.3, up), uClock * 0.15); float a = an(q), b = an(q * 2.3 + a * 2.0), c = an(q * 5.0 - vec3(uClock * 0.4)); float n = a * 0.5 + b * 0.33 + c * 0.17;
  float crust = smoothstep(0.42, 0.62, n), k = mix(mix(0.25, 1.2, crust), mix(0.32, 1.05, smoothstep(0.3, 0.66, n)), up) * (0.45 + 0.4 * min(h, 1.6)); totalEmissiveRadiance = heat(k) * (0.1 + 2.6 * min(k * k, 1.3)) * min(h, 1.5) + vec3(1.0, 0.6, 0.3) * max(0.0, h - 2.3);`], { color: 0x140804, rough: 0.85 }));
