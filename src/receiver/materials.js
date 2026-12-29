// The Receiver's own materials. The glowing one is a single instance with uniforms, so the fight can drive the lens, the cocks, the governors, the drum, the plate of the tank and the labels of the crates.
// It tells its parts apart by the rest position of the vertex (frame of the section `harbour`), which core/geometry.js toSkinned() keeps: move a lamp in the model and its rule here has to move too.
import { Color, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

export const LAMPS = 10;
/** uNight: how much of the lamplight and the sky it gets; uLamps: the working lamps round the basin (world); uGlow, uGlowAt: the lantern's own green on what hangs round it; uLevel: the surface of the water (world y). */
export const air = { uNight: { value: 1 }, uLamps: { value: Array.from({ length: LAMPS }, () => new Vector3(0, 1e4, 0)) }, uGlow: { value: 0 }, uGlowAt: { value: new Vector3() }, uLevel: { value: -20.5 } };
/** The library cakes salt on whatever is near world y 0 and under it; the whole Cut is under it, and wet. */ const LOW = 'low = smoothstep(5.2, 0.6, vWearWorld.y)';
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
/** By night, among working lamps that no light of the scene stands for: a little sky, the lamps on the quays and on its own deck, its own green, and what stands or has stood in the water dark, wet and weedy. Soft enough not to show by day. */
class HarbourLit extends WearMaterial {
  constructor(p, name) { super(p); this.name = name; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); Object.assign(s.uniforms, air); if (!s.fragmentShader.includes(TOTAL) || !s.fragmentShader.includes(LOW)) console.warn('[receiver] lamplight: shader has changed');
    s.fragmentShader = s.fragmentShader.replace(LOW, 'low = 0.0').replace('float cav = 1.0 - M.r;', 'hpLampsBaked = 1.0; /* its lamps are worked out below, better than the field does it */ float cav = 1.0 - M.r;').replace('#include <common>', `#include <common>\nuniform float uNight, uGlow, uLevel; uniform vec3 uGlowAt, uLamps[${LAMPS}];`).replace(TOTAL, `{
      vec3 n = inverseTransformDirection(normal, viewMatrix), v = inverseTransformDirection(normalize(vViewPosition), viewMatrix), r = reflect(-v, n); float shine = mix(60.0, 6.0, material.roughness);
      vec3 e = vec3(0.034, 0.042, 0.058) * (0.62 + 0.38 * n.y), m = vec3(0.020, 0.025, 0.034) * (0.8 + 0.6 * r.y) + vec3(0.05, 0.06, 0.08) * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
      for (int i = 0; i < ${LAMPS}; i++) { vec3 d = uLamps[i] - vWearWorld; float q = dot(d, d), k = 1.0 / (1.0 + q * 0.055); d /= sqrt(q + 0.01); vec3 c = vec3(1.0, 0.72, 0.42) * k; e += c * 0.62 * clamp(dot(n, d) * 0.8 + 0.2, 0.0, 1.0); m += c * 0.9 * pow(max(dot(r, d), 0.0), shine); }
      e *= uNight; m *= uNight; { vec3 d = uGlowAt - vWearWorld; float q = dot(d, d); d /= sqrt(q + 0.01); vec3 c = vec3(0.0, 0.67, 0.28) * uGlow / (1.0 + q * 0.06); e += c * clamp(dot(n, d) * 0.75 + 0.25, 0.0, 1.0); m += c * 0.7 * pow(max(dot(r, d), 0.0), shine); }
      float up = uLevel - vWearWorld.y, wet = smoothstep(-0.35, 0.0, up); /* the wet line, and a hand's breadth that was splashed */ reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.7 * wMetal) * e * wAO * (1.0 - 0.45 * wet); reflectedLight.indirectSpecular += m * wAO * (wMetal > 0.5 ? diffuseColor.rgb : vec3(0.05 + 0.12 * wet)); }
      ${TOTAL}`);
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'RcHarbour'; }
  clone() { return new this.constructor(this.wear, this.name); }
}
const def = (name, p) => defineMaterial(name, () => new HarbourLit(p, name));
/** The hull: tar over plate, red lead under the waterline. */ def('M_rc_hull', { paint: 0x2a2c2e, paint2: 0x6d2a20, rough: 0.52, wear: 0.42, rust: 0.42, grime: 0.5, dust: 0.12, bare: 0x8d8a86 });
/** Crane and house: white lead gone the colour of bone, and the slate blue of a harbour office. */ def('M_rc_white', { paint: 0xcfc8b8, paint2: 0x39505c, rough: 0.46, wear: 0.36, rust: 0.24, grime: 0.42, dust: 0.1, bare: 0x8f8a80 });
def('M_rc_steel', { paint: 0x5a5d60, paint2: 0x25282a, rough: 0.4, metal: 0.82, wear: 0.42, rust: 0.18, grime: 0.5, dust: 0.08, bare: 0xb2b4b6 }); def('M_rc_brass', { paint: 0xb08a48, paint2: 0x7a5d31, rough: 0.27, metal: 0.95, wear: 0.2, rust: 0.02, grime: 0.42, dust: 0.05, bare: 0xe6c37a });
/** Deck plate, wet; its second colour is the wire on the drum and in the falls. */ def('M_rc_deck', { paint: 0x55585a, paint2: 0x8b7c62, rough: 0.36, metal: 0.35, wear: 0.4, rust: 0.3, grime: 0.55, dust: 0.1, bare: 0x9a9a98 });
/** Stage, fenders, crates; its second colour is paper: tickets, and the numbers chalked on things. */ def('M_rc_wood', { paint: 0x7c5f41, paint2: 0xd9d2bf, rough: 0.72, metal: 0, wear: 0.15, rust: 0, grime: 0.42, dust: 0.14, normal: 0.8, bare: 0xa58a68 });

/** uLens: the lantern; uCock (1..4), uPump (1..3), uDrum: what glows when it lies open, above 1 a hit; uTank: the plate, amber; uLabels: how many crates still wear their label; uSmall: every little lamp. */
export const lamps = { uClock: { value: 0 }, uLens: { value: 0 }, uCock: { value: new Vector4() }, uPump: { value: new Vector3() }, uDrum: { value: 0 }, uTank: { value: 0 }, uLabels: { value: 0 }, uSmall: { value: 0 } };
defineMaterial('M_rc_lamp', () => {
  const m = new MeshStandardMaterial({ color: 0x0c1210, roughness: 0.3, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uClock, uLens, uDrum, uTank, uLabels, uSmall; uniform vec4 uCock; uniform vec3 uPump;').replace('#include <emissivemap_fragment>', `{
      const vec3 GREEN = vec3(0.0, 0.67, 0.275), HOT = vec3(0.32, 1.0, 0.62); vec3 p = vRest, c; float g = 0.0;
      if (p.y < -5.0) c = GREEN * (0.02 + 1.5 * clamp(uLabels - floor((p.x + 10.5) / 3.0), 0.0, 1.0));
      else if (abs(p.x) > 7.95 && p.y < 4.7) { g = p.x < 0.0 ? (p.z > 0.0 ? uCock.x : uCock.y) : (p.z < -3.0 ? uCock.z : uCock.w); g *= 0.8 + 0.2 * sin(uClock * 17.0 + p.y * 9.0); c = mix(GREEN, HOT, clamp(g - 0.7, 0.0, 1.0)) * (0.02 + 1.3 * g); }
      else if (abs(p.x) > 4.0 && p.y > 7.0 && p.y < 9.0 && p.z > -1.0) { g = p.x > 0.0 ? uPump.y : (p.z > 5.0 ? uPump.x : uPump.z); g *= 0.8 + 0.2 * sin(uClock * 23.0 + p.y * 12.0); c = mix(GREEN, HOT, clamp(g - 0.7, 0.0, 1.0)) * (0.02 + 1.3 * g); }
      else if (p.y < 9.0 && p.z < -5.0 && abs(p.x) < 3.0) { g = uDrum * (0.75 + 0.25 * sin(p.x * 14.0 - uClock * 9.0)); c = mix(GREEN, HOT, clamp(g * 0.5 - 0.35, 0.0, 1.0)) * (0.004 + 1.5 * g); }
      else if (p.z > 12.0 && p.z < 13.2 && p.y < 7.0) c = vec3(1.0, 0.42, 0.035) * (0.05 + uTank * (1.5 + 0.35 * sin(uClock * 5.0)));
      else if (abs(p.x) < 1.0 && abs(p.z - 1.0) < 1.0 && p.y > 14.7 && p.y < 16.6) { /* the lens: prisms in rings round a bull's eye that looks ahead */
        vec2 q = vec2(atan(p.x, p.z - 1.0), (p.y - 15.6) / 0.7); float d = length(vec2(q.x * 0.9, q.y)), eye = exp(-d * d * 7.0), rings = 0.55 + 0.45 * smoothstep(-0.2, 0.7, sin(d * 26.0)); g = uLens * (0.16 * rings + 0.45 * rings * exp(-d * 1.3) + 2.6 * eye); c = mix(GREEN, HOT, clamp(eye * 0.9 * uLens, 0.0, 1.0)) * (0.006 + g); }
      else c = GREEN * (0.02 + 2.2 * uSmall);
      totalEmissiveRadiance = c;
    }`);
  }; m.customProgramCacheKey = () => 'rc_lamp'; return m;
});
