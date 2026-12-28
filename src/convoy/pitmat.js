// Number One Pit: banded rock salt that glitters where a lamp crosses it, a trodden floor, old timber, belt rubber, enamel. Imported by materials.js.
// Masks of everything here (tools/blender/pit/pkit.py): r occlusion, g light of the lamps that burn by themselves, b light of the lighting main (both square roots of a share of LAMP), a belongs to each material.
// g = 1 means that nothing is baked: things that are carried about (falls, the cage) get their lamps live from render/pit.js, which leaves the rest alone (`hpLampsBaked`).
// The main is turned by uPitMain, one level a district; what the renderer gives as ambient light stays live and is only multiplied by r. No brightness is baked into a colour.
import { Color, MeshStandardMaterial, Vector4 } from 'three'; import { WearMaterial, defineMaterial, sharedTexture } from '../render/materials.js'; import { CARS6 } from '../world/layout.js';

/** Radiance of white paint that a stored 1 stands for: LAMP in pkit.py. */ const LAMP = 2.4;
const PT = '../models/convoy/pit_', swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] pit material: shader has changed,', what); return src.replace(a, b); };
/** World z where one district ends and the next begins, and where the box of each main is (the lamps come on from there). */
const EDGE = CARS6.slice(0, 3).map((c) => c.at[2] - c.size[2] / 2), BOX = CARS6.map((c) => c.at[2] + (c.markers.find((m) => m.type === 'main')?.p[2] ?? 0)), LEN = 90;
/** uPitMain: level of the main of landing, beltroad, rooms, face, 0..1. uPitLamp: colour times strength. uBeltRun: metres the belts a..e have run. */
export const pitGlobals = { uPitMain: { value: new Vector4(1, 1, 0, 1) }, uPitLamp: { value: new Color(1.0, 0.76, 0.47) }, uBeltRun: { value: [0, 0, 0, 0, 0] } };
/** Level of the main at a world z: it runs along the road from its box. The shader does the same sum. */
export const mainAt = (z, level = pitGlobals.uPitMain.value) => { const i = EDGE.filter((e) => z < e).length; return Math.min(1, Math.max(0, level.getComponent(i) * 2 - Math.abs(z - BOX[i]) / LEN)); };
const f1 = (v) => v.toFixed(3), PARS = /* glsl */`
  uniform vec4 uPitMain; uniform vec3 uPitLamp; float wOwn = 0.0, wMain = 0.0;
  float pitMain(float z) { vec2 k = z > ${f1(EDGE[0])} ? vec2(uPitMain.x, ${f1(BOX[0])}) : z > ${f1(EDGE[1])} ? vec2(uPitMain.y, ${f1(BOX[1])}) : z > ${f1(EDGE[2])} ? vec2(uPitMain.z, ${f1(BOX[2])}) : vec2(uPitMain.w, ${f1(BOX[3])}); return clamp(k.x * 2.0 - abs(z - k.y) / ${f1(LEN)}, 0.0, 1.0); }
  vec3 pitLight(float z) { float e = (wMain * wMain * pitMain(z) + wOwn * wOwn) * ${f1(LAMP)}; return uPitLamp * mix(vec3(1.06, 0.88, 0.70), vec3(1.0), smoothstep(0.03, 0.7, e)) * e; }`;
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
/** Give a wear shader the light of the pit. on: GLSL expression, 1 where the masks hold it. */
export function injectPitLight(s, on = '1.0') {
  s.uniforms.uPitMain = pitGlobals.uPitMain; s.uniforms.uPitLamp = pitGlobals.uPitLamp; const f = s.fragmentShader.replace('#include <common>', `#include <common>${PARS}`);
  const g = swap(f, 'float cav = 1.0 - M.r;', `if (${on} > 0.5) { if (M.g < 0.995) { hpLampsBaked = 1.0; wOwn = M.g; wMain = M.b; } M.g = 0.10 + 0.25 * (1.0 - M.r); M.b = 0.5 * (1.0 - M.r); } float cav = 1.0 - M.r;`, 'masks');
  s.fragmentShader = swap(g, TOTAL, `if (${on} > 0.5) { vec3 e = pitLight(vWearWorld.z); reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.75 * wMetal) * e; reflectedLight.indirectSpecular += material.specularColorBlended * wMetal * e * 0.55; }\n${TOTAL}`, 'light sum');
}
const PAT = 'vec4 pnr = texture2D(tPatternNR, pu); vec3 pa = texture2D(tPatternA, pu).rgb;', MUL = 'col *= pa * 1.7;', DUST = '// Salt dust settles';
/** Crystals big enough to flash: one cell in a few dozen is a mirror turned its own way. They keep their size on the screen, so from afar whole crystals flash and not noise. */
const GLITTER = /* glsl */`
  void pitGlitter(vec2 p, float much) { float l = log2(max(length(fwidth(p)) * 150.0, 1.0)), k = 95.0 / exp2(floor(l)); vec2 c = p * k, id = floor(c); vec3 h = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)))) * 43758.5453);
    float g = step(1.0 - 0.034 * much, h.x) * smoothstep(5.5, 2.5, l); wN = mix(wN, (h.yz * 2.0 - 1.0) * 0.75, g); wRough = mix(wRough, 0.17, g); }`;
/** Wear material under the lamps of the pit. a, nr: its textures, scale: tiles a metre. */
export class PitMaterial extends WearMaterial {
  constructor(p, name, { a = null, nr = null, scale = 1, relief = 1 } = {}) {
    super({ rust: 0, dust: 0, wear: 0, grime: 0.3, ...p }); this.name = name; this.args = [p, name, { a, nr, scale, relief }]; this.userData.keepMasks = true;
    if (a) { this.defines = { ...this.defines, WEAR_PATTERN: '' }; Object.assign(this.uniforms_, { tPatternA: { value: sharedTexture(a, true) }, tPatternNR: { value: sharedTexture(nr) }, uPatternScale: { value: scale }, uPatternNormal: { value: relief } }); }
  }
  onBeforeCompile(s) { super.onBeforeCompile(s); injectPitLight(s); this.dress?.(s); }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Pit' + this.name; }
  clone() { return new this.constructor(...this.args); }
}
const extra = (s, code, pars = '') => { if (pars) s.fragmentShader = swap(s.fragmentShader, 'void main() {', `${pars}\nvoid main() {`, 'main'); s.fragmentShader = swap(s.fragmentShader, DUST, `${code}\n  ${DUST}`, 'dust'); };
/** Salt. Beds 8 m high that run through the whole pit; on a roof one looks at a single bed. a: old face (1) or freshly broken (0: whiter, more glitter). */
class SaltMaterial extends PitMaterial {
  constructor() { super({ paint: 0xffffff, rough: 0.6, grime: 0.34, normal: 0.12 }, 'M_p_salt', { a: PT + 'band_a', nr: PT + 'rock_nr', scale: 1 / 2.5, relief: 1.25 }); }
  dress(s) {
    s.fragmentShader = swap(swap(s.fragmentShader, PAT, `vec4 pnr = texture2D(tPatternNR, pu), big = texture2D(tPatternNR, pu * 0.23 + 0.31); vec3 gn = inverseTransformDirection(normalize(vNormal), viewMatrix); lie = smoothstep(0.55, 0.85, abs(gn.y)); fresh = 1.0 - step(0.5, M.a); pnr.xy = clamp(pnr.xy + (big.xy - 0.5) * 0.7, 0.0, 1.0);
      vec3 pa = mix(texture2D(tPatternA, vWearUv / 8.0).rgb, texture2D(tPatternA, vec2(dot(vWearUv, vec2(0.023, 0.014)), (1.0 - vWearWorld.y) / 8.0 + (texture2D(tDetail, vWearUv * 0.017 + 0.6).b - 0.5) * 0.05)).rgb, lie); pa = mix(pa, vec3(0.68, 0.665, 0.64) * (0.80 + 0.35 * d2.b), lie * 0.5); pa = mix(pa, vec3(0.86, 0.85, 0.83) * (0.80 + 0.3 * d1.g), fresh * 0.75);`, 'salt'), MUL, 'col = pa;', 'salt colour');
    extra(s, `{ vec4 far = texture2D(tDetail, vWearUv * 0.031 + 0.4); col *= 0.80 + 0.30 * far.b; float soot = smoothstep(0.30, 1.0, far.g) * (1.0 - fresh); col *= mix(vec3(1.0), vec3(0.62, 0.59, 0.56), soot * (0.55 + 0.15 * lie)); pitGlitter(vWearUv, 1.0 + fresh - 0.6 * soot); }`, `float lie = 0.0, fresh = 0.0;${GLITTER}`);
  }
}
defineMaterial('M_p_salt', () => new SaltMaterial());
/** Floor of trodden salt. a: road (1) or a slope of crumbs against a rib (0). */
class FloorMaterial extends PitMaterial {
  constructor() { super({ paint: 0xffffff, rough: 0.8, grime: 0.42, normal: 0.12 }, 'M_p_floor', { a: PT + 'floor_a', nr: PT + 'floor_nr', scale: 1 / 3, relief: 1.1 }); }
  dress(s) {
    s.fragmentShader = swap(s.fragmentShader, MUL, 'col = pa;', 'floor colour'); extra(s, `{ vec4 far = texture2D(tDetail, vWearUv * 0.037 + 0.2); float crumbs = 1.0 - step(0.5, M.a), track = smoothstep(0.38, 0.8, far.g) * (1.0 - crumbs); col *= mix(1.02 + 0.40 * far.b, 1.42, crumbs); col *= mix(vec3(1.0), vec3(0.74, 0.71, 0.67), track * 0.6); wRough = clamp(wRough - 0.16 * track, 0.2, 1.0); pitGlitter(vWearUv, 0.8 - 0.6 * track + 0.6 * crumbs); }`, GLITTER);
  }
}
defineMaterial('M_p_floor', () => new FloorMaterial());
/** Timber, dry and salted. a: old and dark (1) or cut this century (0). */
class TimberMaterial extends PitMaterial {
  constructor() { super({ paint: 0x8a745f, paint2: 0xb89a6e, rough: 0.8, grime: 0.45, dust: 0.05, normal: 0.15 }, 'M_p_wood', { a: '../models/convoy/yard_wood_a', nr: '../models/convoy/yard_wood_nr', scale: 0.8, relief: 1.1 }); }
  dress(s) { extra(s, '{ vec4 far = texture2D(tDetail, vWearUv * 0.09); col *= 0.80 + 0.36 * far.b; col = mix(col, vec3(0.62, 0.60, 0.57), 0.16 * smoothstep(0.45, 1.0, far.g * 0.7 + d1.g * 0.3)); }'); }
}
defineMaterial('M_p_wood', () => new TimberMaterial());
/** Belt rubber. Texture coordinates in metres, v along it. a * 8: which belt (a..e), whose rubber runs. */
class BeltMaterial extends PitMaterial {
  constructor() { super({ paint: 0xffffff, rough: 0.6, grime: 0.2, normal: 0.05 }, 'M_p_belt', { a: PT + 'belt_a', nr: PT + 'belt_nr', scale: 1 / 1.8, relief: 1.0 }); }
  dress(s) {
    s.uniforms.uBeltRun = pitGlobals.uBeltRun; s.fragmentShader = swap(swap(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBeltRun[5];'), PAT, `{ int k = int(M.a * 8.0 + 0.5); float run = k == 0 ? uBeltRun[0] : k == 1 ? uBeltRun[1] : k == 2 ? uBeltRun[2] : k == 3 ? uBeltRun[3] : uBeltRun[4]; pu.y -= fract(run * uPatternScale); } ${PAT}`, 'belt'), MUL, 'col = pa;', 'belt colour');
  }
}
defineMaterial('M_p_belt', () => new BeltMaterial());

// Paints and metals, folded into the palette (palette.js): room 2 marks them as lit by the pit.
const O = (name, p) => defineMaterial(`M_p_${name}`, { rough: 0.6, wear: 0.4, rust: 0.42, grime: 0.55, dust: 0.22, normal: 0.25, room: 2, ...p });
O('iron', { paint: 0x4a4744, rough: 0.55, metal: 0.6, rust: 0.5 }); O('steel', { paint: 0x8d8a85, rough: 0.42, metal: 0.9, rust: 0.3 }); O('bright', { paint: 0xb9b6b0, rough: 0.24, metal: 1, wear: 0, rust: 0.05, grime: 0.3, dust: 0.04 }); O('rust', { paint: 0x6b4634, rough: 0.85, metal: 0.25, rust: 0.9 });
O('oxide', { paint: 0x6c4233 }); O('grey', { paint: 0x73746f }); O('dark', { paint: 0x2b2c2c, wear: 0.2 }); O('cream', { paint: 0xb9b19c }); O('yellow', { paint: 0xbd8a1c }); O('green', { paint: 0x3c5748 }); O('duct', { paint: 0xa3782c, rough: 0.8, metal: 0, rust: 0.05, wear: 0.05, normal: 0.5 }); O('brass', { paint: 0xa9813f, rough: 0.35, metal: 1, rust: 0, grime: 0.5 }); O('rubber', { paint: 0x1c1c1d, rough: 0.8, wear: 0, rust: 0, normal: 0.6 }); O('black', { paint: 0x060606, rough: 1, wear: 0, rust: 0, grime: 0, dust: 0, normal: 0 });
const glow = (c, k) => () => { const m = new MeshStandardMaterial({ color: 0x050505, roughness: 0.6, emissive: new Color(c), emissiveIntensity: k }); m.userData.glow = k; return m; };
/** Amber of yield plates and switches: found in the dark, not blinding. The bulbs of a main are not here: pitart.js draws them. */ defineMaterial('M_glow_plate', glow(0xff7c08, 1.45)); defineMaterial('M_glow_tungsten', glow(0xffc98a, 5));
let signs = null;
defineMaterial('M_decal_p', () => {
  if (signs) return signs; signs = new MeshStandardMaterial({ map: sharedTexture(PT + 'signs', true), transparent: true, roughness: 0.42, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  signs.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nhpLampsBaked = 1.0;');
    s.uniforms.uPitMain = pitGlobals.uPitMain; s.uniforms.uPitLamp = pitGlobals.uPitLamp; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec4 vPit;').replace('#include <project_vertex>', '#include <project_vertex>\nvPit = vec4(masks.rgb, (modelMatrix * vec4(transformed, 1.0)).z);');
    s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vPit;${PARS}`), TOTAL, `wOwn = vPit.y; wMain = vPit.z; reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * vPit.x + diffuseColor.rgb * pitLight(vPit.w);\n${TOTAL}`, 'signs');
  }; signs.customProgramCacheKey = () => 'pitSigns'; return signs;
});
