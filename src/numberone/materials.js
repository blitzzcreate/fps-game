// Number One's own materials. The glowing one is a single instance with uniforms, so the fight can drive every lamp, housing, pump and the picks of the drum.
// It tells its parts apart by the rest position of the vertex (frame of the district `face`), which core/geometry.js toSkinned() keeps.
import { Color, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

/** uMain: the lighting main of the face, 0..1; uLow: what there is without it; uHeat: the glow of the open drum on what stands round it. */
export const room = { uMain: { value: 1 }, uLow: { value: 0.05 }, uHeat: { value: 0 }, uDrumAt: { value: new Vector3() } };
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
/** The light of the main is baked into the salt, and nothing of it falls on what moves. So here it is again in short: rows of warm lamps under the roof in front of the machine, and pale salt all round that throws some of it back. */
class PitLit extends WearMaterial {
  constructor(p, name) { super(p); this.name = name; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); Object.assign(s.uniforms, room); if (!s.fragmentShader.includes(TOTAL)) console.warn('[numberone] pit light: shader has changed');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMain, uLow, uHeat; uniform vec3 uDrumAt;').replace(TOTAL, `{
      const vec3 L1 = vec3(-0.30, 0.52, 0.80), L2 = vec3(0.42, 0.40, 0.82), LAMP = vec3(1.0, 0.66, 0.36); vec3 n = inverseTransformDirection(normal, viewMatrix), v = inverseTransformDirection(normalize(vViewPosition), viewMatrix), r = reflect(-v, n);
      vec3 h = vec3(0.10, 0.075, 0.055) * (0.6 + 0.4 * n.y) + LAMP * (0.30 * pow(clamp((dot(n, L1) + 0.3) / 1.3, 0.0, 1.0), 1.4) + 0.24 * pow(clamp((dot(n, L2) + 0.3) / 1.3, 0.0, 1.0), 1.4)), e = h * (uMain + uLow);
      vec3 d = uDrumAt - vWearWorld; float dd = dot(d, d); e += vec3(1.0, 0.22, 0.04) * uHeat * clamp(dot(n, d / sqrt(dd + 0.01)) * 0.7 + 0.3, 0.0, 1.0) / (1.0 + dd * 0.12);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.75 * wMetal) * e * wAO;
      float g = mix(60.0, 4.0, clamp(material.roughness * 1.35, 0.0, 1.0)); vec3 m = (vec3(0.07, 0.05, 0.035) * (0.7 + 0.5 * r.y) + LAMP * (0.9 * pow(max(dot(r, L1), 0.0), g) + 0.7 * pow(max(dot(r, L2), 0.0), g))) * (uMain + uLow);
      reflectedLight.indirectSpecular += m * wAO * (wMetal > 0.5 ? diffuseColor.rgb * 1.2 : vec3(0.05)); }
      ${TOTAL}`);
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'N1Pit'; }
  clone() { return new this.constructor(this.wear, this.name); }
}
const def = (name, p) => defineMaterial(name, () => new PitLit(p, name));
/** Frames and castings: tarred iron under a century of salt. */ def('M_n1_iron', { paint: 0x35373a, paint2: 0x241f1c, rough: 0.6, metal: 0.55, wear: 0.45, rust: 0.6, grime: 0.55, dust: 0.62, bare: 0x8d8a84 });
/** Its enamel: works green, patched with red lead. */ def('M_n1_paint', { paint: 0x3f5347, paint2: 0x7a2f1d, rough: 0.5, wear: 0.72, rust: 0.62, grime: 0.6, dust: 0.55, bare: 0x97938a });
def('M_n1_steel', { paint: 0xa19d95, rough: 0.34, metal: 0.95, wear: 0.3, rust: 0.2, grime: 0.55, dust: 0.3 }); def('M_n1_brass', { paint: 0xb48a43, paint2: 0xd8d0bd, rough: 0.32, metal: 0.9, wear: 0.2, rust: 0.02, grime: 0.55, dust: 0.25, bare: 0xe0ba70 });
/** Cut salt: the blocks, and what has caked on the machine. */ def('M_n1_salt', { paint: 0xd9d0c6, paint2: 0xb98f84, rough: 0.7, metal: 0, wear: 0, rust: 0, grime: 0.2, dust: 0.2, normal: 1.1 });

/** uEye (left boom, middle, right boom): the carbide lamps; uHot (slew_l, knuckle_l, slew_r, knuckle_r), uPump (1, 2, 3), uDrum: works that glow when they lie open; above 1 a hit; uSmall every little lamp. */
export const lamps = { uClock: { value: 0 }, uEye: { value: new Vector3() }, uHot: { value: new Vector4() }, uPump: { value: new Vector3() }, uDrum: { value: 0 }, uSmall: { value: 0 } };
defineMaterial('M_n1_lamp', () => {
  const m = new MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.35, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uClock, uDrum, uSmall; uniform vec3 uEye, uPump; uniform vec4 uHot;').replace('#include <emissivemap_fragment>', `{
      vec3 ember = vec3(1.0, 0.07, 0.008), hot = vec3(1.0, 0.34, 0.06), white = vec3(0.86, 0.95, 1.0), p = vRest, c; float g = 0.0;
      if (p.z > -15.0 || (p.z > -8.0 && p.y < 3.0)) { g = p.x < 0.0 ? uPump.x : p.z < 3.0 ? uPump.y : uPump.z; g *= 0.8 + 0.2 * sin(uClock * 17.0 + p.x * 5.0); c = mix(ember, hot, clamp(g - 0.6, 0.0, 1.0)) * (0.03 + 4.0 * g); }
      else if (p.y > 7.0) { g = p.x < -5.0 ? uEye.x : p.x > 5.0 ? uEye.z : uEye.y; if (abs(p.x) > 1.4 && abs(p.x) < 5.0) c = white * 1.2 * uSmall; else c = white * (0.015 + 15.0 * g); }
      else if (p.y > 4.0) { bool k = p.z > -27.0; g = p.x < 0.0 ? (k ? uHot.y : uHot.x) : (k ? uHot.w : uHot.z); g *= 0.82 + 0.18 * sin(uClock * 23.0 + p.z * 7.0); c = mix(ember, hot, clamp(g - 0.6, 0.0, 1.0)) * (0.02 + 4.5 * g); }
      else { vec2 q = p.xy - vec2(0.0, 1.6); float r = length(q), a = atan(q.y, q.x); g = uDrum * (0.72 + 0.28 * sin(a * 3.0 - r * 7.0 + uClock * 6.0)); c = mix(ember, hot, clamp(g * 0.6 - 0.2 + (0.6 - r) * 0.4, 0.0, 1.0)) * (0.02 + 4.5 * g); }
      totalEmissiveRadiance = c;
    }`);
  }; m.customProgramCacheKey = () => 'n1_lamp'; return m;
});
