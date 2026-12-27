// Dispatch's own materials. The glowing ones are single instances with uniforms, so the fight can drive every lamp, window, feeder and vent.
// They tell their parts apart by the rest position of the vertex (frame of the section `tower`), which core/geometry.js toSkinned() keeps.
import { Color, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { defineMaterial } from '../render/materials.js';

/** Vitreous enamel, the company's cream: chips at the edges, streaks below the bolts. */
defineMaterial('M_disp_enamel', { paint: 0xb9b19a, paint2: 0x7f7a6b, rough: 0.34, wear: 0.5, rust: 0.4, grime: 0.62, dust: 0.12 });
defineMaterial('M_disp_slate', { paint: 0x222c33, paint2: 0x34434a, rough: 0.46, metal: 0.2, wear: 0.55, rust: 0.24, grime: 0.55, dust: 0.22 });

const glowing = (key, uniforms, decl, body, { color = 0x070608, rough = 0.4 } = {}) => () => {
  const m = new MeshStandardMaterial({ color, roughness: rough, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; uniform float uClock;\n${decl}`).replace('#include <emissivemap_fragment>', `{ ${body} }`);
  }; m.customProgramCacheKey = () => key; return m;
};
const clock = { value: 0 };
/** The twelve signal lamps of the ring, the spectacles of the roof signals and the grab's lamp.
 *  uOn 0..1 lights the ring lamp by lamp, uDead 0..1 kills more and more of them, uLevel brightness, uViolet 0 red .. 1 violet-white, uChase 0..1 a light running round, uOther brightness of the rest. */
export const lamps = { uOn: { value: 0 }, uDead: { value: 0 }, uLevel: { value: 1 }, uViolet: { value: 0 }, uChase: { value: 0 }, uOther: { value: 1 }, uClock: clock };
defineMaterial('M_disp_lamp', glowing('disp_lamp', lamps, 'uniform float uOn, uDead, uLevel, uViolet, uChase, uOther;', `
  vec2 q = vRest.xy - vec2(0.0, 15.6); bool ring = vRest.z > -24.5 && vRest.z < -22.5 && vRest.y < 18.0 && vRest.y > 13.5; float id = mod(floor(atan(q.y, q.x) / 0.5235988 + 0.5) + 12.0, 12.0), k = fract(sin(id * 78.233 + 1.7) * 9631.13);
  float lit = step(id + 0.5, uOn * 12.5) * (1.0 - smoothstep(k, k + 0.03, uDead - 0.03)), fail = (uDead > 0.01 && abs(k - uDead) < 0.14) ? step(0.4, fract(sin(floor(uClock * 17.0) * 7.7 + id) * 913.7)) : 1.0;
  float run = mix(1.0, 0.25 + 1.5 * pow(0.5 + 0.5 * cos((id / 12.0) * 6.2832 - uClock * 9.0), 4.0), uChase); vec3 c = mix(vec3(1.0, 0.045, 0.01), vec3(0.62, 0.42, 1.0), uViolet);
  totalEmissiveRadiance = ring ? c * uLevel * 11.0 * max(0.006, lit * run * mix(0.2, 1.0, fail)) : vec3(1.0, 0.045, 0.01) * 7.0 * uOther;`));
/** Dispatch's own electricity. uCore: the core in the head; uRoom: the lit control room; uFeed: feeders l2, r2, l4, r4; uVent: relay cabinets 1, 2, 3. 0 dark, 1 on, above that a hit. */
export const arcs = { uCore: { value: 0.3 }, uRoom: { value: 0.3 }, uFeed: { value: new Vector4() }, uVent: { value: new Vector3() }, uClock: clock };
defineMaterial('M_disp_arc', glowing('disp_arc', arcs, `uniform float uCore, uRoom; uniform vec4 uFeed; uniform vec3 uVent;
  float dh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y), mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }`, `
  vec3 V = vec3(0.6, 0.38, 1.0), W = vec3(0.93, 0.88, 1.0); float g, n;
  if (vRest.y > 8.0) {
    if (vRest.z > -24.4) { vec2 q = vRest.xy - vec2(0.0, 15.6); float r = length(q); n = dn(vec3(q * 5.0, uClock * 2.2)) * 0.6 + dn(vec3(q * 13.0, -uClock * 5.0)) * 0.4; float vein = 1.0 - smoothstep(0.0, 0.1, abs(n - 0.5)); g = uCore; totalEmissiveRadiance = (mix(V, W, clamp(1.0 - r * 1.8 + max(0.0, g - 2.0), 0.0, 1.0)) * (0.35 + 1.1 * smoothstep(0.62, 0.0, r)) + W * vein * 1.4) * g * 3.2; }
    else { vec2 q = vec2((vRest.x + vRest.z) * 5.0, vRest.y * 5.0), id = floor(q), f = fract(q) - 0.5; float h = dh(vec3(id, 3.0)), on = step(0.45, fract(h * 7.3 + floor(uClock * (0.4 + h)) * 0.37)), bulb = smoothstep(0.3, 0.16, length(f)) * step(0.35, h) * on; vec3 lampc = h > 0.72 ? vec3(1.0, 0.2, 0.05) : W;
      totalEmissiveRadiance = (V * 0.16 * (0.4 + 0.6 * smoothstep(16.8, 14.4, vRest.y)) * (0.85 + 0.15 * sin(uClock * 2.3)) + lampc * bulb * 1.7) * uRoom; } // the switchboard
  } else { bool low = vRest.y < 3.6; g = low ? (vRest.x < 0.0 ? uVent.y : (vRest.z > 0.0 ? uVent.x : uVent.z)) : (vRest.z > 0.0 ? (vRest.x < 0.0 ? uFeed.x : uFeed.y) : (vRest.x < 0.0 ? uFeed.z : uFeed.w)); n = 0.8 + 0.2 * sin(uClock * 23.0 + vRest.y * 9.0) * sin(uClock * 13.1 + vRest.z * 5.0); totalEmissiveRadiance = mix(V, W, clamp(g - 1.0, 0.0, 1.0)) * (0.015 + 8.0 * g * n); }`));
/** The two spans of wire that sweep the arena: a material each, or both would glow when one does. */
export const wires = { rear: { uLive: { value: 0 }, uClock: clock }, front: { uLive: { value: 0 }, uClock: clock } };
for (const k in wires) defineMaterial(`M_disp_wire_${k}`, glowing(`disp_wire_${k}`, wires[k], 'uniform float uLive;', 'float n = 0.7 + 0.3 * sin(vRest.x * 9.0 + uClock * 40.0) * sin(vRest.x * 3.1 - uClock * 27.0); totalEmissiveRadiance = vec3(0.62, 0.44, 1.0) * uLive * n * 16.0;', { color: 0x15131a }));
