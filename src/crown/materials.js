// The Crown's own materials, eight of them. The glow and the salt are single instances with uniforms, so the fight can drive its lamps, the knuckles of the canopy, the lamp in the empty middle and every plate of salt.
// They tell their parts apart by the rest position of the vertex (rig.json's frame), which core/geometry.js toSkinned() keeps: move a lamp in the model and its rule here has to move too.
import { Color, DoubleSide, MeshStandardMaterial, Vector4 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

const def = (name, p) => defineMaterial(name, () => new WearMaterial(p));
/** Gold leaf; where it is rubbed the salt shows under it. Its second colour is the ivory of the pearls and the letters. */ def('M_cr_gilt', { paint: 0xe0a636, paint2: 0xf0e8d2, rough: 0.33, metal: 0.55, wear: 0.4, rust: 0, grime: 0.24, dust: 0.1, normal: 0.2, bare: 0xe8e6e0, frost: 0 });
/** Royal blue enamel, unlit; its second colour is the white of the other shields. */ def('M_cr_enamel', { paint: 0x12349a, paint2: 0xe6e2d6, rough: 0.12, metal: 0.05, wear: 0.12, rust: 0, grime: 0.18, dust: 0.04, normal: 0.08, bare: 0xc98f2c, frost: 0 });
/** Lead cloth, velvet outside; its second colour is the lead of the lining. */ def('M_cr_cloth', { paint: 0x14246a, paint2: 0x5a6068, rough: 0.78, metal: 0, wear: 0.1, rust: 0, grime: 0.3, dust: 0.08, normal: 0.5, bare: 0x7c828a, side: DoubleSide, frost: 0 });
/** Bristle; its second colour is the black of the tails. */ def('M_cr_ermine', { paint: 0xe8e4d8, paint2: 0x14120f, rough: 0.92, metal: 0, wear: 0, rust: 0, grime: 0.34, dust: 0.05, normal: 0.3, bare: 0xf2efe6, side: DoubleSide, frost: 0 });
/** Iron of the frame, eaten by sixty years of salt; its second colour is the crust in its corners. */ def('M_cr_iron', { paint: 0x6a625c, paint2: 0xf0f0ec, rough: 0.62, metal: 0.1, wear: 0.6, rust: 0.6, grime: 0.2, dust: 0.35, bare: 0xd8d8d2 });
/** Chains; their second colour is the brass of the roses, the wheel and the chair. */ def('M_cr_chain', { paint: 0xa88c4c, paint2: 0xc89c46, rough: 0.38, metal: 0.55, wear: 0.4, rust: 0.12, grime: 0.42, dust: 0.04, bare: 0xd8c48a });

/** uLamp: the lamps on the band and in the crosses; uRib: the knuckle of each rib of the canopy; uCore: the lamp where a head would be; uPlate: light in the salt of each arch, 1 while it melts, above that a hit. */
export const lamps = { uClock: { value: 0 }, uLamp: { value: 0 }, uRib: { value: new Vector4() }, uCore: { value: 0 }, uPlate: { value: new Float32Array(8) } };
/** Sovereign gold keeps to a radiance of about 1 while a thing only shines: over that it burns to white. Only a hit goes over it, for an instant. */
const INK = 'const vec3 INK = vec3(1.0, 0.456, 0.0), HOT = vec3(1.0, 0.86, 0.52);';
/** A standard material that writes totalEmissiveRadiance itself; vRest is the place of the vertex at rest. */
const lit = (name, base, vars, code) => defineMaterial(name, () => {
  const m = new MeshStandardMaterial({ emissive: new Color(1, 1, 1), emissiveIntensity: 1, ...base }); m.name = name; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; uniform float uClock; ${vars}`).replace('#include <emissivemap_fragment>', `{ ${INK} vec3 p = vRest, c = vec3(0.0); float g = 0.0, r = length(p.xz); ${code} totalEmissiveRadiance = c; }`);
  }; m.customProgramCacheKey = () => name; return m;
});
lit('M_cr_glow', { color: 0x1a1206, roughness: 0.22, metalness: 0 }, 'uniform float uLamp, uCore; uniform vec4 uRib;', `
  if (r < 0.6 && p.y < 5.3) { g = uCore * (0.88 + 0.12 * sin(uClock * 7.0)); }
  else if (r > 6.9) { /* the knuckles, each in a quarter of its own */ float a = atan(p.x, p.z); g = a > 0.0 ? (a < 1.571 ? uRib.x : uRib.y) : (a < -1.571 ? uRib.z : uRib.w); }
  else { float i = floor(atan(p.x, p.z) * 5.0); g = uLamp * (0.82 + 0.18 * sin(uClock * 1.7 + i * 2.3)); }
  c = mix(INK, HOT, clamp(g - 1.1, 0.0, 1.0)) * (0.012 + g);`);
/** Salt: white and dull while it is dry; wet, there is light in it, most in the thick of the block, and the water runs down it. */
lit('M_cr_salt', { color: 0xe6e8ea, roughness: 0.42, metalness: 0 }, 'uniform float uPlate[8];', `
  int n = int(mod(floor(atan(p.x, p.z) / 0.7853982 + 0.5) + 8.0, 8.0)); for (int i = 0; i < 8; i++) if (i == n) g = uPlate[i];
  float run = 0.5 + 0.5 * sin(p.y * 5.0 + uClock * 9.0 + sin(p.x * 11.0 + p.z * 9.0) * 1.6); c = mix(vec3(1.0, 0.56, 0.12), HOT, clamp(g - 1.0, 0.0, 1.0)) * g * (0.42 + 0.34 * run);`);
