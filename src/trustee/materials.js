// The Trustee's own materials. The glowing one is a single instance with uniforms, so the fight can drive the press lamp, the axle boxes, the coils, the drum, the plate of the defrost valve and the seals that lie about.
// It tells its parts apart by the rest position of the vertex (rig.json's frame), which core/geometry.js toSkinned() keeps: move a lamp in the model and its rule here has to move too.
import { Color, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

/** The library cakes salt on whatever stands under world y 0. All of the works does, and what lies on this machine is rime. */ const LOW = /low = smoothstep\([^;]*;/;
class Works extends WearMaterial {
  constructor(p, name) { super(p); this.name = name; }
  onBeforeCompile(s) { super.onBeforeCompile(s); s.fragmentShader = s.fragmentShader.replace(LOW, 'low = 0.0;'); }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Tr'; }
  clone() { return new this.constructor(this.wear, this.name); }
}
const def = (name, p) => defineMaterial(name, () => new Works(p, name));
/** `frost`: how much of the works' rime each takes. Not much: it is what one shoots at, on white ice, and what has to be white on it is modelled. */
/** The tank: black-green like the inside of a bottle, so that it stands out from the ice at any distance; its second colour is the red lead of frame and runners. */ def('M_tr_tank', { paint: 0x1d2b29, paint2: 0x7a2a1c, rough: 0.44, wear: 0.46, rust: 0.3, grime: 0.34, dust: 0.06, frost: 0.3, bare: 0x9a9c9a });
def('M_tr_steel', { paint: 0x63676a, paint2: 0x23272a, rough: 0.36, metal: 0.85, wear: 0.42, rust: 0.2, grime: 0.42, dust: 0.05, frost: 0.4, bare: 0xc2c6c9 }); def('M_tr_brass', { paint: 0xb48c46, paint2: 0x7c5d2f, rough: 0.26, metal: 0.95, wear: 0.2, rust: 0.02, grime: 0.36, dust: 0.03, frost: 0.12, bare: 0xeac67c });
/** Tarred felt round the pipes, scrubbed boards; its second colour is the cream of the lettering. */ def('M_tr_lag', { paint: 0x352c24, paint2: 0xd6cdb4, rough: 0.8, metal: 0, wear: 0.12, rust: 0, grime: 0.4, dust: 0.08, normal: 0.8, frost: 0.15, bare: 0x7c6a55 });
/** Rime: blue-white, never the bone of salt. Its second colour is what lies in its folds. */ def('M_tr_rime', { paint: 0xd3e6f2, paint2: 0x86aec6, rough: 0.62, metal: 0, wear: 0, rust: 0, grime: 0, dust: 0, normal: 1.0, ao: 0.8, frost: 0 });

/** uLens: the lamp of the press; uDie: the die under it; uBox (1..4), uCoil (1..3), uDrum: what glows when it lies open, above 1 a hit; uPlate: the defrost valve, amber; uSeal: the seals on the floor, four to a vector; uSmall: every little lamp. */
export const lamps = { uClock: { value: 0 }, uLens: { value: 0 }, uDie: { value: 0 }, uBox: { value: new Vector4() }, uCoil: { value: new Vector3() }, uDrum: { value: 0 }, uPlate: { value: 0 }, uSealA: { value: new Vector4() }, uSealB: { value: new Vector4() }, uSmall: { value: 0 } };
/** INK keeps to a radiance of 0.5 to 1 while a thing only shines (render.md): over that it burns to white in the shade and is no longer purple. Only a hit goes over it, for an instant. */
defineMaterial('M_tr_lamp', () => {
  const m = new MeshStandardMaterial({ color: 0x0c0a12, roughness: 0.3, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uClock, uLens, uDie, uDrum, uPlate, uSmall; uniform vec4 uBox, uSealA, uSealB; uniform vec3 uCoil;').replace('#include <emissivemap_fragment>', `{
      const vec3 INK = vec3(0.434, 0.053, 1.0), HOT = vec3(0.72, 0.24, 1.0); vec3 p = vRest, c; float g = 0.0;
      if (p.y < -5.0) { float i = floor((p.x + 12.0) / 3.0); g = i < 4.0 ? uSealA[int(i)] : uSealB[int(i) - 4]; c = INK * (0.01 + 0.85 * g); }
      else if (abs(p.x) > 1.95 && p.y < 1.45 && abs(p.z) > 2.6) { g = p.z < 0.0 ? (p.x < 0.0 ? uBox.x : uBox.y) : (p.x < 0.0 ? uBox.z : uBox.w); g *= 0.82 + 0.18 * sin(uClock * 17.0 + p.y * 9.0); c = mix(INK, HOT, clamp(g - 1.25, 0.0, 1.0)) * (0.015 + 1.05 * g); }
      else if (p.z > 4.9 && p.y < 3.3) { g = uDrum * (0.78 + 0.22 * sin(atan(p.x, p.y - 1.9) * 6.0 + uClock * 9.0)); c = mix(INK, HOT, clamp(g * 0.6 - 0.85, 0.0, 1.0)) * (0.006 + 0.95 * g); }
      else if (p.y > 3.2 && abs(p.z) < 3.9 && abs(p.x) < 1.3) { g = p.z < -1.3 ? uCoil.x : (p.z < 1.3 ? uCoil.y : uCoil.z); g *= 0.82 + 0.18 * sin(uClock * 21.0 + p.x * 12.0); c = mix(INK, HOT, clamp(g - 1.25, 0.0, 1.0)) * (0.01 + 1.05 * g); }
      else if (abs(p.x) > 1.5 && p.y > 1.2 && p.y < 2.3 && p.z > 0.2 && p.z < 1.4) c = vec3(1.0, 0.42, 0.035) * (0.05 + uPlate * (1.5 + 0.35 * sin(uClock * 5.0)));
      else if (p.z < -4.0 && p.y > 4.62) { /* the lens: rings round a bull's eye that looks ahead */ vec2 q = vec2(atan(p.x, -p.z - 4.8), (p.y - 4.95) / 0.3); float d = length(vec2(q.x * 0.9, q.y)), eye = exp(-d * d * 4.0), rings = 0.6 + 0.4 * smoothstep(-0.2, 0.7, sin(d * 20.0)); g = uLens * (0.34 * rings + 0.30 * rings * exp(-d) + 0.5 * eye); c = mix(INK, HOT, clamp(eye * 0.8 * uLens - 0.45, 0.0, 1.0)) * (0.006 + g); }
      else if (p.z < -4.9 && p.y < 3.75 && p.y > 3.0) c = mix(INK, HOT, clamp(uDie - 1.0, 0.0, 1.0)) * (0.01 + 1.1 * uDie);
      else c = INK * (0.02 + 1.0 * uSmall);
      totalEmissiveRadiance = c;
    }`);
  }; m.customProgramCacheKey = () => 'tr_lamp'; return m;
});
