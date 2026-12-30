// The Charge's own materials, eight of them. Those that shine are single instances with uniforms, so the fight can drive the jars tier by tier, the face, the lamps, the fuse and the plates of the earthing link.
// They tell their parts apart by the rest position of the vertex (rig.json's frame), which core/geometry.js toSkinned() keeps: move a lamp in the model and its rule here has to move too.
import { Color, MeshStandardMaterial, Vector3 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

const def = (name, p) => defineMaterial(name, () => new WearMaterial(p));
/** Steel painted the brown-black of old plant, red lead under it; its second colour is the cream of the lettering. */ def('M_ch_frame', { paint: 0x2c2a29, paint2: 0xd8ceb2, rough: 0.5, metal: 0.15, wear: 0.55, rust: 0.42, grime: 0.4, dust: 0.22, bare: 0x8d8c88 });
/** Copper bars, bright where the clamps have rubbed; its second colour is brass. */ def('M_ch_copper', { paint: 0xa85f38, paint2: 0xb8904a, rough: 0.3, metal: 0.95, wear: 0.24, rust: 0, grime: 0.42, dust: 0.05, bare: 0xe8a878 });
/** The switchboard: enamelled slate; its second colour is the white of the dials. */ def('M_ch_slate', { paint: 0x23262b, paint2: 0xe4dfd0, rough: 0.34, metal: 0, wear: 0.16, rust: 0, grime: 0.3, dust: 0.12, normal: 0.3, bare: 0x6a6f76 });
/** Brown-glazed porcelain; its second colour is the grey of the lead plates. */ def('M_ch_porcelain', { paint: 0x4a2414, paint2: 0x5d6168, rough: 0.16, metal: 0, wear: 0.06, rust: 0, grime: 0.24, dust: 0.1, normal: 0.12, bare: 0xb09a86 });
/** Chains and their collector shoes. */ def('M_ch_chain', { paint: 0x57534e, paint2: 0xa8623c, rough: 0.42, metal: 0.9, wear: 0.4, rust: 0.34, grime: 0.4, dust: 0.05, bare: 0xb8b2aa });

/** uJar: light in the acid of the jars of each tier, above 1 a hit; uDark: the height over its underside above which every jar has gone out; uFace: the dials; uLamp: the row of lamps over them; uFuse; uPlate: the earthing link, amber. */
export const lamps = { uClock: { value: 0 }, uJar: { value: new Vector3() }, uDark: { value: 9 }, uFace: { value: 0 }, uLamp: { value: 0 }, uFuse: { value: 0 }, uPlate: { value: 0 } };
const INK = 'const vec3 INK = vec3(0.0232, 0.107, 1.0), HOT = vec3(0.30, 0.52, 1.0);';
/** A standard material that writes totalEmissiveRadiance itself; vRest is the place of the vertex at rest. */
const lit = (name, base, vars, code) => defineMaterial(name, () => {
  const m = new MeshStandardMaterial({ emissive: new Color(1, 1, 1), emissiveIntensity: 1, ...base }); m.name = name; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vRestN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vRestN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; ${vars}`).replace('#include <emissivemap_fragment>', `{ ${INK} vec3 p = vRest, c = vec3(0.0); float g = 0.0; ${code} totalEmissiveRadiance = c; }`);
  }; m.customProgramCacheKey = () => name; return m;
});
/** INK keeps to a radiance of 0.5 to 1 while a thing only shines (render.md): over that it burns to white and is no longer vitriol. Only a hit goes over it, for an instant. */
/** Glass: dark, with acid in it to three quarters and the light in the acid. */
lit('M_ch_glass', { color: 0x0f1a22, roughness: 0.07, metalness: 0.0 }, 'uniform float uClock, uDark; uniform vec3 uJar;', `
  float bay = abs(p.x), pitch = 0.98, row = floor((p.y - 0.62) / pitch), h = fract((p.y - 0.62) / pitch); g = bay > 6.5 ? (p.x < 0.0 ? uJar.x : uJar.z) : uJar.y;
  float id = floor(p.x / 0.68) * 7.0 + row * 13.0, own = 0.72 + 0.28 * sin(uClock * (1.6 + fract(id * 0.37) * 2.6) + id * 2.1), acid = smoothstep(0.62, 0.56, h) * (0.35 + 0.65 * h), edge = smoothstep(0.03, 0.0, abs(h - 0.59));
  /* the lead plates hang in it, edge on */ float u = abs(vRestN.z) > 0.5 ? p.x : p.z, lead = smoothstep(0.16, 0.30, abs(fract(u / 0.094) - 0.5)); acid *= mix(1.0, 0.34, lead * smoothstep(0.08, 0.14, h) * smoothstep(0.60, 0.54, h));
  float out_ = smoothstep(uDark + 0.12, uDark - 0.12, p.y); c = mix(INK, HOT, clamp(g - 1.2, 0.0, 1.0)) * (acid * (0.10 + 0.72 * g) * own + edge * 0.7 * g) * out_ + INK * 0.012;`);
/** Every lamp, the edges of the dials, the fuse and the amber plates of the link. */
lit('M_ch_lamp', { color: 0x0a0c12, roughness: 0.25, metalness: 0 }, 'uniform float uClock, uFace, uLamp, uFuse, uPlate;', `
  if (abs(p.x) > 9.9) c = vec3(1.0, 0.42, 0.035) * (0.05 + uPlate * (1.5 + 0.35 * sin(uClock * 5.0)));
  else if (p.y < 3.1 && abs(p.x) < 1.2) { g = uFuse * (0.8 + 0.2 * sin(p.z * 9.0 - uClock * 14.0)); c = mix(INK, HOT, clamp(g * 0.6 - 0.85, 0.0, 1.0)) * (0.008 + 0.95 * g); }
  else if (p.y > 5.55) { float i = floor((p.x + 2.4) / 0.6); g = uLamp * (0.75 + 0.25 * sin(uClock * 2.0 + i * 1.7)); c = mix(INK, HOT, clamp(g - 1.1, 0.0, 1.0)) * (0.01 + g); }
  else { g = uFace; c = mix(INK, HOT, clamp(g - 1.1, 0.0, 1.0)) * (0.02 + 0.9 * g); }`);
/** Crystal is the renderer's (ctx.render.crystal, put on by rig.js): this is only what the file asks for by name. */
defineMaterial('M_ch_crystal', () => Object.assign(new MeshStandardMaterial({ color: 0xcfdcf4, roughness: 0.2, metalness: 0, flatShading: true }), { name: 'M_ch_crystal' }));
