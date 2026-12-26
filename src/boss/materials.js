// Foreman's own materials. The emissive ones are single instances, so the fight can drive their brightness.
import { Color, MeshStandardMaterial, Vector3 } from 'three';
import { defineMaterial } from '../render/materials.js';

const glow = (color, k, base = 0x080505) => () => { const m = new MeshStandardMaterial({ color: base, roughness: 0.45, metalness: 0, emissive: new Color(color), emissiveIntensity: k }); m.userData.glow = k; return m; };
defineMaterial('M_boss_paint', { paint: 0xc98a12, paint2: 0x8f8b80, rough: 0.5, wear: 0.86, rust: 0.62, grime: 0.95, dust: 0.45 });
/** The lamps on its head. Each one has its own switching moment (uOn 0..1), one of them flickers, and uDead 0..1 puts out more and more of them. */
export const eyes = { uOn: { value: 0 }, uDead: { value: 0 }, uClock: { value: 0 } };
defineMaterial('M_boss_eye', () => {
  const m = glow(0xff2a08, 10)(); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, eyes); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp; uniform float uOn, uDead, uClock;').replace('#include <emissivemap_fragment>', `{
      float row = step(23.9, vLamp.y), id = floor((vLamp.x + 2.1) / mix(0.8, 0.56, row)) + row * 9.0, h = fract(sin(id * 12.9898 + 4.1) * 43758.5453), k = fract(sin(id * 78.233 + 1.7) * 9631.13);
      float lit = smoothstep(h * 0.85, h * 0.85 + 0.05, uOn) * (1.0 - smoothstep(k, k + 0.03, uDead - 0.03)); float fail = (uDead > 0.01 && abs(k - uDead) < 0.12) || id == 11.0 ? step(0.35, fract(sin(floor(uClock * 17.0) * 7.7 + id) * 913.7)) : 1.0;
      totalEmissiveRadiance *= max(0.012, lit * mix(0.25, 1.0, fail)); }`);
  }; m.customProgramCacheKey = () => 'boss_eye'; return m;
});
/** The fire behind the doors: a rolling bed of heat, white in the middle and red at the walls. uHeat drives it. */
export const furnace = { uHeat: { value: 0.3 }, uTime: { value: 0 }, uCentre: { value: new Vector3(0, 13, 0) } };
defineMaterial('M_boss_furnace', () => {
  const m = new MeshStandardMaterial({ color: 0x140804, roughness: 0.9, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, furnace); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFire;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFire = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFire; uniform float uHeat, uTime; uniform vec3 uCentre;
      float fh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float fn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y), mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <emissivemap_fragment>', `{
        vec3 q = vFire - uCentre; float r = length(q.xy) / 2.05; vec3 f1 = vec3(q.xy * 1.6, q.z * 0.8) + vec3(0.0, -uTime * 1.9, uTime * 0.6);
        float a = fn(f1), b = fn(f1 * 2.3 + a * 2.0 + vec3(0.0, -uTime * 1.3, 0.0)), c = fn(f1 * 5.1 - vec3(0.0, uTime * 2.6, 0.0)); float n = a * 0.5 + b * 0.33 + c * 0.17;
        float bed = clamp(1.25 - r * 0.95 + (n - 0.5) * 1.5, 0.0, 1.6), k = bed * (0.35 + 0.65 * uHeat);
        vec3 col = mix(vec3(0.55, 0.035, 0.004), vec3(1.0, 0.23, 0.02), smoothstep(0.1, 0.55, k)); col = mix(col, vec3(1.0, 0.62, 0.2), smoothstep(0.55, 1.05, k)); col = mix(col, vec3(1.0, 0.9, 0.66), smoothstep(1.0, 1.7, k));
        totalEmissiveRadiance = col * (0.25 + 7.5 * k * k) * uHeat; }`);
  }; m.customProgramCacheKey = () => 'boss_furnace'; return m;
});
defineMaterial('M_boss_weak', glow(0xff4a0a, 3));
