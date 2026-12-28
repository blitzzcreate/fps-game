// The Paymaster's own materials. The glowing one is a single instance with uniforms, so the fight can drive every lamp, the pay drum, the knees and the muzzles.
// It tells its parts apart by the rest position of the vertex (frame of the machine), which core/geometry.js toSkinned() keeps.
import { Color, MeshStandardMaterial, Vector4 } from 'three';
import { defineMaterial } from '../render/materials.js';

/** Safe enamel: a green that is almost black, rubbed bright at the edges. */ defineMaterial('M_pm_vault', { paint: 0x1d2b27, paint2: 0x26352f, rough: 0.33, metal: 0.25, wear: 0.4, rust: 0.2, grime: 0.6, dust: 0.22, bare: 0x8d8a82 });
/** The company's cream, for seals, lettering and the door. */ defineMaterial('M_pm_cream', { paint: 0xb8ad8e, paint2: 0x7d1f16, rough: 0.38, wear: 0.45, rust: 0.35, grime: 0.7, dust: 0.2 });

/** uOn 0..1 lights the ring lamp by lamp, uDead 0..1 kills more and more of them, uLevel brightness, uChase a light running round, uDrum the pay drum, uGun the muzzles, uKnee the four knees (fl, fr, hl, hr). */
export const lamps = { uOn: { value: 0 }, uDead: { value: 0 }, uLevel: { value: 1 }, uChase: { value: 0 }, uDrum: { value: 0 }, uGun: { value: 0 }, uKnee: { value: new Vector4() }, uClock: { value: 0 } };
defineMaterial('M_pm_lamp', () => {
  const m = new MeshStandardMaterial({ color: 0x05060a, roughness: 0.35, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uClock, uOn, uDead, uLevel, uChase, uDrum, uGun; uniform vec4 uKnee;').replace('#include <emissivemap_fragment>', `{
      vec3 ink = vec3(0.0, 0.016, 1.0), hot = vec3(0.05, 0.16, 1.0); vec2 q = vRest.xy - vec2(0.0, 4.6); float ax = abs(vRest.x);
      if (ax > 2.2 && vRest.y < 3.0) { float g = vRest.z < 0.0 ? (vRest.x < 0.0 ? uKnee.x : uKnee.y) : (vRest.x < 0.0 ? uKnee.z : uKnee.w); totalEmissiveRadiance = mix(ink, hot, clamp(g - 1.0, 0.0, 1.0)) * (0.02 + 4.5 * g * (0.85 + 0.15 * sin(uClock * 21.0))); }
      else if (ax > 2.2) totalEmissiveRadiance = mix(ink, hot, clamp(uGun - 0.6, 0.0, 1.0)) * (0.05 + 6.0 * uGun);
      else if (vRest.z < -2.1) { float id = mod(floor(atan(q.y, q.x) / 0.5235988 + 0.5) + 12.0, 12.0), k = fract(sin(id * 78.233 + 1.7) * 9631.13), lit = step(id + 0.5, uOn * 12.5) * (1.0 - smoothstep(k, k + 0.03, uDead - 0.03)), fail = (uDead > 0.01 && abs(k - uDead) < 0.14) ? step(0.4, fract(sin(floor(uClock * 17.0) * 7.7 + id) * 913.7)) : 1.0;
        float run = mix(1.0, 0.2 + 1.7 * pow(0.5 + 0.5 * cos((id / 12.0) * 6.2832 - uClock * 9.0), 4.0), uChase); totalEmissiveRadiance = mix(ink, hot, clamp(uLevel * run * 0.35 - 0.3, 0.0, 0.7)) * uLevel * 2.0 * max(0.004, lit * run * mix(0.2, 1.0, fail)); }
      else { float slot = 0.6 + 0.4 * step(0.5, fract(vRest.x * 4.0)); totalEmissiveRadiance = mix(ink, hot, clamp(uDrum - 1.2, 0.0, 1.0)) * (0.02 + 3.4 * uDrum * slot * (0.85 + 0.15 * sin(uClock * 17.0 + vRest.x * 6.0))); }
    }`);
  }; m.customProgramCacheKey = () => 'pm_lamp'; return m;
});
