// The Underwriter's own materials. The glowing one is a single instance with uniforms, so the fight can drive the ring of lamps, the ground glass, the links, the seal and the works of the doors.
// It tells its parts apart by the rest position of the vertex (frame of the section `bow`), which core/geometry.js toSkinned() keeps: move a lamp in the model and its rule here has to move too.
import { Color, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

/** uNight: how much of the soft light off sky and deck it gets; uGlow, uGlowAt: the lantern's own crimson on what hangs round it (world). */
export const air = { uNight: { value: 1 }, uGlow: { value: 0 }, uGlowAt: { value: new Vector3() } };
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
/** Up here there is a moon behind on the right, a little sky, and what the pale deck throws back. The scene's own light alone leaves a dark machine black against a dark sky, so here is some of that again in short, soft enough not to show by dusk. */
class AirLit extends WearMaterial {
  constructor(p, name) { super(p); this.name = name; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); Object.assign(s.uniforms, air); if (!s.fragmentShader.includes(TOTAL)) console.warn('[underwriter] air light: shader has changed');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight, uGlow; uniform vec3 uGlowAt;').replace(TOTAL, `{
      const vec3 MOON = vec3(0.42, 0.55, 0.72); vec3 n = inverseTransformDirection(normal, viewMatrix), v = inverseTransformDirection(normalize(vViewPosition), viewMatrix), r = reflect(-v, n);
      vec3 e = (vec3(0.030, 0.036, 0.050) * (0.65 + 0.35 * n.y) + vec3(0.034, 0.031, 0.027) * clamp(0.3 - 0.7 * n.y, 0.0, 1.0) + vec3(0.075, 0.09, 0.12) * pow(clamp((dot(n, MOON) + 0.35) / 1.35, 0.0, 1.0), 1.5)) * uNight;
      vec3 d = uGlowAt - vWearWorld; float dd = dot(d, d); e += vec3(0.66, 0.012, 0.10) * uGlow * clamp(dot(n, d / sqrt(dd + 0.01)) * 0.75 + 0.25, 0.0, 1.0) / (1.0 + dd * 0.07);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.7 * wMetal) * e * wAO; float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
      vec3 m = (vec3(0.022, 0.026, 0.036) * (0.8 + 0.6 * r.y) + vec3(0.30, 0.35, 0.45) * pow(max(dot(r, MOON), 0.0), mix(40.0, 5.0, material.roughness)) + vec3(0.05, 0.06, 0.08) * rim) * uNight; reflectedLight.indirectSpecular += m * wAO * (wMetal > 0.5 ? diffuseColor.rgb : vec3(0.06)); }
      ${TOTAL}`);
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'UwAir'; }
  clone() { return new this.constructor(this.wear, this.name); }
}
const def = (name, p) => defineMaterial(name, () => new AirLit(p, name));
/** Girders and plate: bare aluminium, dull, thinner and cleaner than anything the company built. */ def('M_uw_alu', { paint: 0xa6a9ac, paint2: 0x74797e, rough: 0.46, metal: 0.72, wear: 0.3, rust: 0.02, grime: 0.42, dust: 0.12, bare: 0xd0d2d4 });
/** Its enamel: cream, and the oxblood of a ledger's spine. */ def('M_uw_enamel', { paint: 0xc9bfa6, paint2: 0x4d1620, rough: 0.34, wear: 0.42, rust: 0.12, grime: 0.42, dust: 0.1, bare: 0x8f8a80 });
def('M_uw_steel', { paint: 0x53575c, paint2: 0x2a2d31, rough: 0.4, metal: 0.85, wear: 0.45, rust: 0.1, grime: 0.5, dust: 0.1, bare: 0xb4b6b8 }); def('M_uw_brass', { paint: 0xb48a43, paint2: 0x7c5f31, rough: 0.28, metal: 0.95, wear: 0.2, rust: 0.02, grime: 0.42, dust: 0.05, bare: 0xe6c37a });
/** Ballast. */ def('M_uw_salt', { paint: 0xd9d3ca, paint2: 0xb7a79c, rough: 0.72, metal: 0, wear: 0, rust: 0, grime: 0.2, dust: 0.1, normal: 1.1 });
/** Cold wax, in runs and drips. */ def('M_uw_wax', { paint: 0x7a0c2c, paint2: 0x4a0a1e, rough: 0.24, metal: 0, wear: 0, rust: 0, grime: 0.15, dust: 0.02, normal: 0.2 });

/** uRing: how many of the eight lamps burn, counted round the ring, and how bright; uGlass: the ground glass; uLink (l1, l2, r1, r2), uDoor (1..4), uSeal: what glows when it lies open, above 1 a hit; uSmall: every little lamp. */
export const lamps = { uClock: { value: 0 }, uRing: { value: 8 }, uRingK: { value: 0 }, uGlass: { value: 0 }, uLink: { value: new Vector4() }, uDoor: { value: new Vector4() }, uSeal: { value: 0 }, uSmall: { value: 0 } };
defineMaterial('M_uw_lamp', () => {
  const m = new MeshStandardMaterial({ color: 0x14100f, roughness: 0.4, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uClock, uRing, uRingK, uGlass, uSeal, uSmall; uniform vec4 uLink, uDoor;').replace('#include <emissivemap_fragment>', `{
      const vec3 WAX = vec3(0.66, 0.007, 0.10), HOT = vec3(1.0, 0.10, 0.17); vec3 p = vRest, c; float g = 0.0;
      if (p.y < -20.0) { g = p.x > 0.0 ? (p.z > 0.0 ? uDoor.x : uDoor.y) : (p.z > 0.0 ? uDoor.z : uDoor.w); g *= 0.82 + 0.18 * sin(uClock * 13.0 + p.z * 5.0); c = mix(WAX, HOT, clamp(g - 0.7, 0.0, 1.0)) * (0.02 + 1.25 * g); }
      else if (abs(p.x) > 6.0 && p.y < 9.6) { g = p.x < 0.0 ? (p.z < -4.0 ? uLink.x : uLink.y) : (p.z < -4.0 ? uLink.z : uLink.w); g *= 0.82 + 0.18 * sin(uClock * 21.0 + p.y * 9.0); c = mix(WAX, HOT, clamp(g - 0.6, 0.0, 1.0)) * (0.02 + 1.25 * g); }
      else if (abs(p.x) > 2.0 || p.y > 18.3 || p.z < -8.0) c = WAX * 2.4 * uSmall;
      else if (p.y < 14.95) { vec2 q = vec2(p.x, p.z + 4.0); float r = length(q), a = atan(q.y, q.x); g = uSeal * (0.75 + 0.25 * sin(a * 5.0 + r * 9.0 - uClock * 3.0)); c = mix(WAX, HOT, clamp(g * 0.6 - 0.15 + (0.8 - r) * 0.3, 0.0, 1.0)) * (0.012 + 0.85 * g); }
      else { vec2 q = vec2(p.x, p.z + 4.0); float r = length(q);
        if (p.y > 17.62) { /* the ring of lamps, eight of them, counted from the front */ float i = floor(mod(atan(q.x, q.y) / 6.2831853 * 8.0 + 0.5, 8.0)); g = clamp(uRing - i, 0.0, 1.0) * uRingK; c = WAX * (0.02 + 2.6 * g); }
        else { /* ground glass, brighter where the lamp stands behind it */ float y = (p.y - 16.5) / 0.95; g = uGlass * (0.35 + 0.65 * exp(-y * y * 2.2)) * (0.96 + 0.04 * sin(uClock * 2.1)); c = mix(WAX, vec3(1.0, 0.20, 0.24), 0.5 * exp(-y * y * 3.0)) * (0.010 + 0.62 * g); } }
      totalEmissiveRadiance = c;
    }`);
  }; m.customProgramCacheKey = () => 'uw_lamp'; return m;
});
