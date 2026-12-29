// Materials of the ice works (train 9): whitewashed brick, cork, tarred timber, dressed stone, rime that has built up, icicles, grit, cast iron and its paints, panes, lettering. Imported by materials.js.
// Masks of everything here (tools/blender/works/wkit.py): r how much of the open sky gets there, b light of the working lamps (both square roots of a share), g worn edges, on which the rime grows; a the variant (iron: which paint).
// Built on the material of the Cut (canalmat.js): sun and sky are live, r only says how much of the sky arrives; lamps are baked. Rime over all of it comes from wearGlobals.uFrost (render/rime.js), `frost` says how much a material takes.
// Ice one stands on (M_works_glaze, M_works_sea) is only a stand-in here: worksart.js hands those meshes to ctx.render.ice.
import { Color, MeshStandardMaterial, ShaderChunk, Vector4 } from 'three';
import { defineMaterial, sharedTexture } from '../render/materials.js'; import { rimeUniforms } from '../render/rime.js'; import { CutMaterial, LAMP, SPOTS, cutGlobals } from './canalmat.js';

const PAINTS = { /* in the order of PAINTS in ckit.py: [colour, roughness, metal] */ black: [0x15181a, 0.5, 0.2], iron: [0x2f3133, 0.6, 0.5], white: [0xdcdcd4, 0.5, 0], green: [0x17443a, 0.4, 0.05], blue: [0x17305a, 0.4, 0.05], rust: [0x5a3422, 0.9, 0.2], rope: [0x92805e, 0.95, 0], brass: [0xb48c42, 0.3, 1], lead: [0x7d868a, 0.5, 0.65], red: [0x7e2318, 0.42, 0.05], sack: [0xa39274, 0.92, 0], void: [0x05080a, 0.10, 0], amber: [0xc88414, 0.5, 0.05], /* stockfish */ cream: [0x8f897a, 0.8, 0], steel: [0x8a8e90, 0.35, 0.9], tar: [0x1b1a19, 0.8, 0] };
/** Its own, so that nothing the Cut does with its lamps reaches the works: they always burn, and uCutSpot are the lamps that glint in ice, set by worksart.js. */
export const worksGlobals = { uCutLamp: cutGlobals.uCutLamp, uCutFill: { value: new Color(0.007, 0.012, 0.021) }, uCutFrom: { value: -1e6 }, uCutSpot: { value: Array.from({ length: SPOTS }, () => new Vector4()) } };
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] works material: shader has changed,', what); return src.replace(a, b); }, DUST = '// Salt dust settles';
/** Where no sky gets in no sun does either, whatever the shadow map thinks of the roof. Muzzle flashes do. */
const SUN = 'getDirectionalLightInfo( directionalLight, directLight );', sunless = (sky) => swap(ShaderChunk.lights_fragment_begin, SUN, `${SUN} directLight.color *= smoothstep(0.0, 0.03, ${sky});`, 'directional light');
/** Lamplight in the cold: warm in its pools, blue-black where it gives out. l: baked light. */
const COLD = /* glsl */`vec3 coldLamp(vec3 lamp, float l) { return lamp * mix(vec3(0.36, 0.72, 1.45), vec3(1.0, 1.02, 1.12), smoothstep(0.02, 0.60, l)) * l * mix(0.42, 1.0, smoothstep(0.03, 0.55, l)); }`;
const WN = 'vec3 wn0 = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix);', PA = 'texture2D(tPatternA, vWearUv * uPatternScale).rgb * 1.7';
class WorksMaterial extends CutMaterial {
  onBeforeCompile(s) { super.onBeforeCompile(s); Object.assign(s.uniforms, worksGlobals); s.fragmentShader = swap(s.fragmentShader, 'M.g = 0.0;', 'M.g = wTide;', 'edges');
    s.fragmentShader = swap(swap(s.fragmentShader, 'vec3 cutLight() {', `${COLD}\n  vec3 cutLight() { return coldLamp(uCutLamp, wLit);`, 'lamps'), '#include <lights_fragment_begin>', sunless('wSky'), 'sun'); }
  /** GLSL laid over the base coat, before dust and rime: it may change col, wRough, wMetal, wN, wWet. */
  dress(s) { if (this.code) s.fragmentShader = swap(s.fragmentShader, DUST, `${this.code}\n  ${DUST}`, 'dust'); }
}
const define = (name, p, code) => { class M extends WorksMaterial { constructor() { super(p, name); this.code = code; } clone() { return new M(); } } defineMaterial(name, () => new M()); };

/** a: 1 whitewash, flaking; 0.5 paving of engineering brick, damp under its rime; 0 the bare red brick of the engine house. */
define('M_works_brick', { paint: 0xffffff, rough: 0.82, normal: 0.12, grime: 0.30, pattern: 'works_brick', patternScale: 1 / 1.8, patternNormal: 1.1, frost: 0.42 }, `{ ${WN} vec3 pa = ${PA}; vec4 far = texture2D(tDetail, vWearUv * 0.037 + 0.4), drip = texture2D(tDetail, vec2(vWearUv.x * 0.33, vWearUv.y * 0.04) + 0.2);
    vec3 red = mix(vec3(0.225, 0.070, 0.042), vec3(0.330, 0.135, 0.080), d1.g) * pa; float k = M.a;
    if (k > 0.75) { float off = smoothstep(0.80, 0.90, d1.g * 0.48 + far.g * 0.42 + 0.14 * d2.a + 0.10 * M.g); vec3 wash = vec3(0.70, 0.715, 0.71) * mix(vec3(1.0), pa, 0.62) * (0.86 + 0.22 * far.b); wash = mix(wash, wash * vec3(0.72, 0.70, 0.64), 0.55 * smoothstep(0.55, 0.95, drip.g)); col = mix(wash, red * 1.15, off); wN *= mix(0.75, 1.1, off); }
    else if (k > 0.25) { float wet = smoothstep(0.62, 0.84, far.a * 0.6 + d2.r * 0.4); col = mix(vec3(0.115, 0.092, 0.088), vec3(0.185, 0.125, 0.105), d1.r) * pa * (0.8 + 0.4 * far.b); col *= 1.0 - 0.4 * wet; wRough = mix(wRough, 0.36, wet * 0.8); wN *= 1.0 - 0.45 * wet; wWet = wet; }
    else { col = red * (0.80 + 0.40 * far.b); col = mix(col, vec3(0.55, 0.55, 0.54), 0.35 * smoothstep(0.62, 0.95, drip.g * 0.6 + far.g * 0.4)); } }`);
/** Dressed stone. a: trimmed and pale (0) or the plain wall (1), as on the Cut. */
define('M_works_ashlar', { paint: 0xb4b2ab, paint2: 0xd2d1ca, rough: 0.8, normal: 0.12, grime: 0.34, pattern: 'cut_ashlar', patternScale: 1 / 3.6, patternNormal: 1.1, frost: 0.72 }, '{ vec4 far = texture2D(tDetail, vWearUv * 0.029 + 0.4), drip = texture2D(tDetail, vec2(vWearUv.x * 0.31, vWearUv.y * 0.034) + 0.2); col *= 0.72 + 0.40 * far.b; col *= 1.0 - 0.32 * smoothstep(0.55, 0.95, drip.g); }');
/** Flags of the quays, dark with cold. a: flag (1) or the pale coping of an edge (0). */
define('M_works_flag', { paint: 0x8f8d88, paint2: 0xd8d6cd, rough: 0.76, normal: 0.12, grime: 0.34, pattern: 'cut_flag', patternScale: 1 / 4, patternNormal: 1.05, frost: 0.66 }, '{ vec4 far = texture2D(tDetail, vWearUv * 0.023 + 0.13); float ice = smoothstep(0.62, 0.80, far.a * 0.66 + d2.r * 0.34); col *= 0.72 + 0.42 * far.b; col = mix(col, col * 0.55 + vec3(0.02, 0.028, 0.032), ice); wRough = mix(wRough, 0.26, ice); wN *= 1.0 - 0.7 * ice; wWet = ice; }');
/** a: 1 slabs of pressed cork set in pitch; 0.5 the same under white distemper; 0 a floor of cement screed. */
define('M_works_cork', { paint: 0xffffff, rough: 0.9, normal: 0.15, grime: 0.32, pattern: 'works_cork', patternScale: 1 / 1.8, patternNormal: 0.9, frost: 0.55 }, `{ vec3 pa = ${PA}; vec4 far = texture2D(tDetail, vWearUv * 0.041 + 0.6); float k = M.a;
    if (k > 0.75) { col = vec3(0.205, 0.128, 0.080) * pa * (0.78 + 0.42 * far.b); }
    else if (k > 0.25) { float off = smoothstep(0.84, 0.93, d1.g * 0.5 + far.g * 0.5); col = mix(vec3(0.56, 0.585, 0.58) * mix(vec3(1.0), pa, 0.42), vec3(0.25, 0.15, 0.085) * pa, off) * (0.84 + 0.24 * far.b); wN *= 0.7; }
    else { float wet = smoothstep(0.55, 0.78, far.a * 0.62 + d2.r * 0.38); col = vec3(0.235, 0.240, 0.240) * (0.66 + 0.36 * far.b + 0.26 * d1.r); vec2 j = abs(fract(vWearUv / 2.4) - 0.5) * 2.4; float seam = smoothstep(1.186, 1.194, max(j.x, j.y)); col *= 1.0 - 0.6 * seam; wN = (mic.xy * 2.0 - 1.0) * 0.35; wRough = mix(0.80 + 0.12 * d1.r, 0.22, wet); col *= 1.0 - 0.35 * wet; wWet = wet; } }`);
/** a: 1 tarred black; 0 scrubbed white with sand, as can lids are. */
define('M_works_timber', { paint: 0x3b332b, paint2: 0xa8987c, rough: 0.68, normal: 0.12, grime: 0.36, pattern: '../models/convoy/yard_wood', patternScale: 0.8, patternNormal: 1.15, frost: 0.72 }, '{ vec4 far = texture2D(tDetail, vWearUv * 0.08); col *= 0.76 + 0.44 * far.b; }');
/** Rime that has built up, thick enough to walk in. a: 1 rime; 0.5 the salt on the conveyor, matt and bone-white: the two must never look alike. */
define('M_works_hoar', { paint: 0xffffff, rough: 0.85, normal: 0.25, grime: 0.10, frost: 0 }, `{ float k = step(0.75, M.a); vec4 far = texture2D(tDetail, vWearUv * 0.05 + 0.3); float h = texture2D(tFrost, vWearUv * 1.3).a; vec2 b = vec2(h - texture2D(tFrost, vWearUv * 1.3 + vec2(0.0024, 0.0)).a, h - texture2D(tFrost, vWearUv * 1.3 + vec2(0.0, 0.0024)).a) * 1.5; vec3 sp = hpSparkle(vWearUv);
    vec3 rime = hpRimeColor(vWearUv) * (0.80 + 0.22 * far.b); float trod = smoothstep(0.60, 0.86, far.g * 0.6 + d2.g * 0.4); rime *= 1.0 - 0.24 * trod; vec3 salt = uSaltColor * (0.80 + 0.24 * d1.r);
    col = mix(salt, rime, k); wRough = mix(0.95, mix(0.86, 0.20, sp.z), k); wN = mix(wN * 1.6, mix(b * (1.0 - 0.6 * trod), sp.xy, sp.z), k);
    /* noon: it goes in patches, thin places first, and what is left is grey slush and wet stone */ float left = smoothstep(0.05, 0.95, uFrost), gone = k * smoothstep(left - 0.06, left + 0.10, 0.04 + 0.92 * clamp(far.g * 0.55 + d2.g * 0.30 + trod * 0.15, 0.0, 1.0)); col = mix(col, vec3(0.150, 0.158, 0.165) * (0.7 + 0.5 * d1.r), gone); wRough = mix(wRough, 0.14 + 0.30 * d1.g, gone); wN *= 1.0 - 0.6 * gone; wWet = gone; }`);
/** Icicles, frozen falls (a 1), and slabs the sea has broken off (a 0.6). Bright inside: light goes in and comes out somewhere else. */
define('M_works_icicle', { paint: 0xffffff, rough: 0.12, normal: 0.05, grime: 0, frost: 0.38 }, `{ ${WN} vec4 far = texture2D(tDetail, vWearUv * 0.21 + 0.1); float slab = 1.0 - step(0.8, M.a), c = texture2D(tFrost, vWearUv * 0.31).r, thin = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 1.6); vec3 deep = mix(vec3(0.44, 0.54, 0.66) /* under a warm lamp a bluer green would be a curtain */, vec3(0.24, 0.39, 0.44), slab);
    col = mix(deep, vec3(0.74, 0.83, 0.88), clamp(0.30 * far.b + 0.65 * thin + 0.5 * smoothstep(0.86, 1.0, c), 0.0, 1.0)); wRough = 0.09 + 0.16 * d1.r; wN += (d2.rg - 0.5) * 0.35; wWet = 1.0; }`);
/** Brown-pink rock salt thrown on ice: the one warm thing on the floor. */
define('M_works_grit', { paint: 0xffffff, rough: 0.9, normal: 0.1, grime: 0, pattern: 'works_grit', patternScale: 1 / 1.5, patternNormal: 1.2, frost: 0.10 }, `{ vec3 pa = texture2D(tPatternA, vWearUv * uPatternScale).rgb; vec4 far = texture2D(tDetail, vWearUv * 0.09); float g = smoothstep(0.045, 0.11, dot(pa, vec3(0.4, 0.3, 0.3))); vec3 slush = vec3(0.225, 0.165, 0.140) * (0.75 + 0.5 * far.b);
    col = mix(slush, pa * vec3(0.98, 0.88, 0.84) * (0.85 + 0.35 * far.b), g); wRough = mix(0.34, 0.86, g); wN *= mix(0.3, 1.0, g); wWet = 0.5 * (1.0 - g); }`);
define('M_works_glaze', { paint: 0xaebfc8, rough: 0.22, normal: 0.05, grime: 0.1, frost: 0.2 }, '{ wWet = 1.0; }');
define('M_works_sea', { paint: 0x2f474e, rough: 0.12, normal: 0.05, grime: 0.1, frost: 0.4 }, '{ wWet = 1.0; }');

/** Every painted or bare metal, felt, rope, fish: one draw, its paint looked up by masks.a. */
class IronMaterial extends WorksMaterial {
  constructor() { super({ rough: 0.55, normal: 0.22, grime: 0.36, rust: 0.16, frost: 0.72 }, 'M_works_iron'); const P = Object.values(PAINTS); this.uniforms_.uPaints = { value: P.map(([c, r]) => { const k = new Color(c); return new Vector4(k.r, k.g, k.b, r); }) }; this.uniforms_.uMetals = { value: P.map((p) => p[2]) }; }
  clone() { return new IronMaterial(); }
  dress(s) {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uPaints[16]; uniform float uMetals[16]; flat varying int vPaint;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying int vPaint;').replace('#include <project_vertex>', '#include <project_vertex>\nvPaint = int(masks.a * 16.0);');
    s.fragmentShader = swap(swap(s.fragmentShader, 'vec3 paint = mix(uPaint2, uPaint, step(0.5, M.a));', 'vec4 cp = uPaints[min(vPaint, 15)]; vec3 paint = cp.rgb;', 'paint'), 'wMetal = uBase.y;', 'wMetal = uMetals[min(vPaint, 15)]; wRough = clamp(wRough + cp.a - uBase.x, 0.05, 1.0);', 'metal');
  }
}
defineMaterial('M_works_iron', () => new IronMaterial());
/** Lenses of lamps (a 1) and panes with a lamp somewhere behind them (a 0). */
class LensMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0x050505, roughness: 0.35, emissive: new Color(1.0, 0.72, 0.40), emissiveIntensity: 1 }); this.name = 'M_works_lens'; this.userData.keepMasks = true; }
  clone() { return new LensMaterial(); }
  onBeforeCompile(s) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vLens;').replace('#include <project_vertex>', '#include <project_vertex>\nvLens = vec2(masks.a, uv.x * 3.1 + uv.y * 1.7);'); s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLens;'), '#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vLens.x > 0.5 ? 7.0 : 0.85 + 0.25 * sin(vLens.y);', 'lens'); }
  customProgramCacheKey() { return 'worksLens'; }
}
defineMaterial('M_works_lens', () => new LensMaterial());
/** The panes before the engines: clear in the middle, grown over with feathers from the frames. (`glass` in its name lets it stop bullets although it is transparent.) */
let glass = null;
defineMaterial('M_works_glass', () => {
  if (glass) return glass; glass = new MeshStandardMaterial({ color: 0x6c7f86, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false }); glass.userData.keepMasks = true;
  glass.onBeforeCompile = (s) => { Object.assign(s.uniforms, rimeUniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <project_vertex>', '#include <project_vertex>\nvPane = uv;'); s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tFrost; uniform float uFrost; varying vec2 vPane;'), '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float h = texture2D(tFrost, vPane * 0.9).a, c = texture2D(tFrost, vPane * 0.16 + 0.2).g, low = smoothstep(3.2, 0.4, abs(vPane.y) - 6.2); float f = smoothstep(0.78, 1.05, c * 0.62 + h * 0.42 + 0.26 * low) * (0.3 + 0.7 * uFrost); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.735, 0.82), f); diffuseColor.a = mix(diffuseColor.a, 0.80, f); roughnessFactor = mix(roughnessFactor, 0.7, f); }', 'panes'); };
  glass.customProgramCacheKey = () => 'worksGlass'; return glass;
});
let signs = null;
defineMaterial('M_decal_w', () => {
  if (signs) return signs; signs = new MeshStandardMaterial({ map: sharedTexture('works_signs', true), transparent: true, roughness: 0.5, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  signs.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, worksGlobals); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vWorks;').replace('#include <project_vertex>', '#include <project_vertex>\nvWorks = masks.rb;'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nhpLampsBaked = 1.0;');
    const total = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;'; s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', sunless('vWorks.x * vWorks.x')); s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWorks; uniform vec3 uCutLamp, uCutFill;' + COLD), total, `{ float sky = vWorks.x * vWorks.x; reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * sky + diffuseColor.rgb * (coldLamp(uCutLamp, vWorks.y * vWorks.y * ${LAMP.toFixed(2)}) + uCutFill); reflectedLight.indirectSpecular *= sky; }\n${total}`, 'signs');
  }; signs.customProgramCacheKey = () => 'worksSigns'; return signs;
});
