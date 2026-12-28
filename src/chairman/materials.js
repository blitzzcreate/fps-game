// The Chairman's own materials. The glowing one is a single instance with uniforms, so the fight can drive every lamp, the seal, the housings of the hands and the governors.
// It tells its parts apart by the rest position of the vertex (frame of the hall `boardroom`), which core/geometry.js toSkinned() keeps.
import { Color, DoubleSide, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

/** uRoom: strength of the light of the boardroom on him. */
export const room = { uRoom: { value: 0.52 } };
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
/** The light of the hall is baked into its walls, and nothing of it falls on what moves. So here it is again in short: lamps ahead and above on the left, the windows on the right, the warm ceiling over everything; and the same for brass to mirror. */
class RoomLit extends WearMaterial {
  constructor(p, name) { super(p); this.name = name; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); s.uniforms.uRoom = room.uRoom; if (!s.fragmentShader.includes(TOTAL)) console.warn('[chairman] room light: shader has changed');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRoom;').replace(TOTAL, `{
      const vec3 L1 = vec3(-0.41, 0.56, 0.72), L2 = vec3(0.80, 0.30, 0.52), LAMP = vec3(1.0, 0.72, 0.44), DAY = vec3(0.72, 0.84, 1.0); vec3 n = inverseTransformDirection(normal, viewMatrix), v = inverseTransformDirection(normalize(vViewPosition), viewMatrix), r = reflect(-v, n); float k = uRoom * wAO;
      vec3 e = mix(vec3(0.15, 0.10, 0.07), vec3(0.46, 0.37, 0.27), 0.5 + 0.5 * n.y) + LAMP * 1.5 * pow(clamp((dot(n, L1) + 0.3) / 1.3, 0.0, 1.0), 1.4) + DAY * 0.55 * pow(clamp((dot(n, L2) + 0.2) / 1.2, 0.0, 1.0), 1.5); reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.8 * wMetal) * e * k;
      float g = mix(70.0, 5.0, clamp(material.roughness * 1.35, 0.0, 1.0)); vec3 m = mix(vec3(0.05, 0.03, 0.02), vec3(0.62, 0.46, 0.29), smoothstep(-0.35, 0.8, r.y)) + LAMP * 2.6 * pow(max(dot(r, L1), 0.0), g) + DAY * 1.2 * pow(max(dot(r, L2), 0.0), g) + DAY * 0.35 * smoothstep(0.62, 0.95, abs(r.x)) * smoothstep(-0.2, 0.2, r.y);
      float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0) * (1.0 - material.roughness); reflectedLight.indirectSpecular += m * k * (wMetal > 0.5 ? diffuseColor.rgb * 1.15 : vec3(0.05 + 0.5 * fr)); }
      ${TOTAL}`);
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'ChRoom'; }
  clone() { return new this.constructor(this.wear, this.name); }
}
const def = (name, p) => defineMaterial(name, () => new RoomLit({ dust: 0, rust: 0, ...p }, name));
/** Buttoned leather: oxblood that is almost black, polished where a back would be. */ def('M_ch_leather', { paint: 0x471311, paint2: 0x2c0d0c, rough: 0.36, wear: 0.03, grime: 0.55, normal: 0.55, bare: 0x7e3a2a });
/** Walnut under a century of polish. */ def('M_ch_wood', { paint: 0x382213, paint2: 0x1c120c, rough: 0.3, wear: 0.12, grime: 0.55, normal: 0.4, bare: 0x8a5a34 });
/** Lacquered brass, cleaner than the brass of the trains: somebody, or something, polishes it. */ def('M_ch_brass', { paint: 0xbd8534, paint2: 0x85591f, rough: 0.27, metal: 1, wear: 0.1, grime: 0.42, normal: 0.2, bare: 0xe0ba70 });
/** Enamel dials, letters, keys, a starched cuff. */ def('M_ch_ivory', { paint: 0xd2c6a6, paint2: 0x161a26, rough: 0.35, wear: 0.08, grime: 0.4 });
def('M_ch_iron', { paint: 0x34363a, rough: 0.42, metal: 0.85, wear: 0.4, grime: 0.5, bare: 0x9a9892 }); def('M_ch_steel', { paint: 0xb4b2ac, rough: 0.26, metal: 1, wear: 0.15, grime: 0.4 });
/** The domes over the governors. */ defineMaterial('M_ch_glass', () => new MeshStandardMaterial({ color: 0xa9c0bd, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0, depthWrite: false, side: DoubleSide, envMapIntensity: 1.6 }));

const clock = { value: 0 };
/** uOn 0..1 lights the ring lamp by lamp, uDead 0..1 kills more and more of them, uLevel brightness, uChase a light running round, uOther every small lamp of the Chair, uSeal the company seal,
 *  uHand (elbow_l, wrist_l, elbow_r, wrist_r), uTool (pen, press): the ink in the nib, the die; uGov (g, h, j): 0 dark, 1 on, above that a hit. */
export const lamps = { uOn: { value: 0 }, uDead: { value: 0 }, uLevel: { value: 1 }, uChase: { value: 0 }, uOther: { value: 0 }, uSeal: { value: 0 }, uHand: { value: new Vector4() }, uTool: { value: new Vector4() }, uGov: { value: new Vector3() }, uClock: clock };
defineMaterial('M_ch_lamp', () => {
  const m = new MeshStandardMaterial({ color: 0x05060a, roughness: 0.3, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uClock, uOn, uDead, uLevel, uChase, uOther, uSeal; uniform vec4 uHand, uTool; uniform vec3 uGov;').replace('#include <emissivemap_fragment>', `{
      vec3 ink = vec3(0.0, 0.016, 1.0), hot = vec3(0.05, 0.16, 1.0), p = vRest; float ax = abs(p.x), g = 0.0, k = 4.5; vec3 c;
      if (p.z > -10.0 && ax > 6.0 && ax < 10.5) { g = p.y > 3.0 ? (p.x < 0.0 ? uHand.x : uHand.z) : p.y > 0.2 ? (p.x < 0.0 ? uHand.y : uHand.w) : (p.x < 0.0 ? uTool.x : uTool.y); g *= 0.85 + 0.15 * sin(uClock * 21.0 + p.y * 9.0); }
      else if (p.z > -25.0) { g = p.z < -10.0 ? uGov.z : p.x < 0.0 ? uGov.x : uGov.y; g *= 0.8 + 0.2 * sin(uClock * 13.0 + p.y * 14.0); }
      else if (p.y > 7.7 && ax < 1.5 && p.z > -33.1) {
        vec2 q = p.xy - vec2(0.0, 9.05); float id = mod(floor(atan(q.y, q.x) / 0.5235988 + 0.5) + 12.0, 12.0), r = fract(sin(id * 78.233 + 1.7) * 9631.13), lit = step(id + 0.5, uOn * 12.5) * (1.0 - smoothstep(r, r + 0.03, uDead - 0.03)), fail = (uDead > 0.01 && abs(r - uDead) < 0.14) ? step(0.4, fract(sin(floor(uClock * 17.0) * 7.7 + id) * 913.7)) : 1.0;
        g = uLevel * max(0.004, lit * mix(1.0, 0.2 + 1.7 * pow(0.5 + 0.5 * cos((id / 12.0) * 6.2832 - uClock * 9.0), 4.0), uChase) * mix(0.2, 1.0, fail)); k = 2.4; }
      else if (p.y > 5.3 && p.y < 7.8 && ax < 1.25 && p.z < -32.8) { vec2 q = p.xy - vec2(0.0, 6.55); float r = length(q), a = atan(q.y, q.x); g = uSeal * (0.75 + 0.25 * sin(a * 6.0 + r * 9.0 - uClock * 5.0)); k = 3.2; }
      else { g = uOther * (0.55 + 0.45 * step(0.35, fract(sin(floor(p.x * 5.0) * 12.9 + floor(p.y * 5.0) * 78.2 + floor(uClock * 1.3) * 3.7) * 4375.5))); k = 2.6; }
      c = mix(ink, hot, clamp(g - 0.7, 0.0, 1.0)); totalEmissiveRadiance = c * (0.02 + k * g);
    }`);
  }; m.customProgramCacheKey = () => 'ch_lamp'; return m;
});
/** The bar of the beam that sweeps a level. */ defineMaterial('M_ch_beam', () => new MeshStandardMaterial({ color: 0x05060a, emissive: new Color(0.03, 0.12, 1), emissiveIntensity: 9 }));
