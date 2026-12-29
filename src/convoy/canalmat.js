// The Cut (train 8): dressed stone with its crust and its tide line, quay flags, tarred oak, mud, cast iron, limewash, slates, lettering. Imported by materials.js.
// Masks of everything here (tools/blender/cut/ckit.py): r how much of the open sky gets there, b light of the working lamps (both square roots of a share), g height over the high water beside it: 0.5 at the line, 1 / TIDE a metre, 0 where no water comes; a the variant (iron: which paint).
// Moon, dawn and sky are live: r only says how much of them arrives. No brightness is baked into a colour. uCutFrom puts the lamps out that stand further on than a world z (CanalArt.cutLamps).
import { Color, MeshStandardMaterial, Vector4 } from 'three'; import { WearMaterial, defineMaterial, sharedTexture } from '../render/materials.js';

/** Radiance of white paint that a stored 1 stands for, and metres between 0 and 1 of the tide mask: LAMP and TIDE in ckit.py. */ export const LAMP = 2.4, TIDE = 12;
/** Lamps that glint in wet stone at once, and paints in the table of M_cut_iron (PAINTS in ckit.py names them in this order). */ export const SPOTS = 12;
const PAINTS = { /* [colour, roughness, metal] */ black: [0x17191a, 0.55, 0.25], iron: [0x34332f, 0.62, 0.55], white: [0xd8d5c8, 0.55, 0], green: [0x123a2f, 0.42, 0.05], blue: [0x15294d, 0.4, 0.05], rust: [0x55321f, 0.9, 0.2], rope: [0x8d7a56, 0.95, 0], brass: [0xb08a43, 0.34, 1], lead: [0x5d6266, 0.6, 0.5], red: [0x7c1d14, 0.5, 0.05], sack: [0x867c68, 0.97, 0], void: [0x030404, 1, 0], amber: [0xc88414, 0.5, 0.05], cream: [0xb9af92, 0.55, 0], steel: [0x7f8283, 0.4, 0.9], tar: [0x0d0c0b, 0.38, 0] };
/** uCutLamp: colour times strength of the baked lamps. uCutFill: a last remainder of light, so that nothing is a hole. uCutFrom: lamps beyond this world z (towards the sea) are out. uCutSpot: the nearest lamps, world place and power. */
export const cutGlobals = { uCutLamp: { value: new Color(1.0, 0.76, 0.47) }, uCutFill: { value: new Color(0.008, 0.0105, 0.015) }, uCutFrom: { value: -1e6 }, uCutSpot: { value: Array.from({ length: SPOTS }, () => new Vector4()) } };
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] canal material: shader has changed,', what); return src.replace(a, b); };
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', PAT = 'vec4 pnr = texture2D(tPatternNR, pu); vec3 pa = texture2D(tPatternA, pu).rgb;', DUST = '// Salt dust settles';
const PARS = /* glsl */`
  uniform vec3 uCutLamp, uCutFill; uniform float uCutFrom; float wSky = 1.0, wLit = 0.0;
  /* a lamp comes on in the pool it stands in: the edge is as soft as a pool is wide */
  float cutOn(float z) { return smoothstep(uCutFrom - 2.0, uCutFrom + 4.0, z); }
  vec3 cutLight() { return uCutLamp * mix(vec3(1.06, 0.84, 0.62), vec3(1.0), smoothstep(0.02, 0.6, wLit)) * wLit; }`;
const WET = /* glsl */`
  uniform vec4 uCutSpot[${SPOTS}]; float wTide = 0.0, wWet = 0.0;
  /* Metres over the high water line, ragged as a stain is. Far up where no water comes. */
  float cutOver(vec4 d1, vec4 d2) { return wTide < 0.02 ? 99.0 : (0.5 - wTide) * ${TIDE.toFixed(1)} + (d2.b - 0.5) * 0.34 + (d1.g - 0.5) * 0.12; }
  vec3 cutGlints(vec3 n, vec3 p, float rough) { vec3 V = normalize(cameraPosition - p), sum = vec3(0.0); float a = max(rough * rough, 0.012), a2 = a * a;
    for (int i = 0; i < ${SPOTS}; i++) { vec4 l = uCutSpot[i]; if (l.w <= 0.0) continue; vec3 d = l.xyz - p; float q = dot(d, d); d *= inversesqrt(q); float nl = dot(n, d); if (nl <= 0.0) continue; vec3 H = normalize(d + V); float nh = max(dot(n, H), 0.0), t = nh * nh * (a2 - 1.0) + 1.0, f = 0.04 + 0.96 * pow(1.0 - max(dot(V, H), 0.0), 5.0); sum += uCutLamp * (l.w * nl * f * a2 / (4.0 * PI * t * t * max(q, 0.6)) / max(0.25, max(dot(n, V), nl))); }
    return min(sum, vec3(3.0)); }`;
/** Wear material under the lamps of the Cut. */
export class CutMaterial extends WearMaterial {
  constructor(p, name) { super({ rust: 0, dust: 0, wear: 0, grime: 0.3, ...p }); this.name = name; this.args = [p, name]; this.userData.keepMasks = true; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); Object.assign(s.uniforms, cutGlobals); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${PARS}${WET}`);
    s.fragmentShader = swap(s.fragmentShader, 'float cav = 1.0 - M.r;', `hpLampsBaked = 1.0; wSky = M.r * M.r; wLit = M.b * M.b * ${LAMP.toFixed(2)} * cutOn(vWearWorld.z); wTide = M.g; M.b = 0.30 * (1.0 - M.r); M.r = 0.90 + 0.10 * M.r; M.g = 0.0; float cav = 1.0 - M.r;`, 'masks');
    s.fragmentShader = swap(s.fragmentShader, TOTAL, `{ vec3 e = cutLight(); reflectedLight.indirectDiffuse *= wSky; reflectedLight.indirectDiffuse += diffuseColor.rgb * ((1.0 - 0.75 * wMetal) * e + uCutFill); reflectedLight.indirectSpecular *= mix(0.10, 1.0, smoothstep(0.0, 0.7, wSky)); reflectedLight.indirectSpecular += material.specularColorBlended * wMetal * e * 0.55;
      if (wWet > 0.02) reflectedLight.indirectSpecular += cutGlints(inverseTransformDirection(normal, viewMatrix), vWearWorld, material.roughness) * wWet * smoothstep(0.0, 0.10, wLit); }\n${TOTAL}`, 'light sum'); this.dress?.(s);
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Cut' + this.name; }
  clone() { return new this.constructor(...this.args); }
}
const extra = (s, code) => { s.fragmentShader = swap(s.fragmentShader, DUST, `${code}\n  ${DUST}`, 'dust'); };
/** What standing water has left on whatever it stood against: a line of salt, weed under it, slime at the foot, and all of it wet. k: how much weed. */
const tide = (k) => /* glsl */`{ float o = cutOver(d1, d2), run = texture2D(tDetail, vec2(vWearUv.x * 0.55, vWearUv.y * 0.045)).g, side = 1.0 - smoothstep(0.5, 0.8, abs(wn0.y)); wWet = smoothstep(0.12, -0.10, o);
    float line = exp(-(o - 0.13) * (o - 0.13) / 0.012) * smoothstep(0.25, 0.6, d1.r * 0.5 + d2.g * 0.5), weed = ${k.toFixed(2)} * wWet * side * smoothstep(1.9 + 1.6 * run, 0.15, -o) * smoothstep(0.24, 0.62, run * 0.7 + d1.a * 0.45), deep = wWet * smoothstep(0.6, 3.6, -o);
    col = mix(col, uSaltColor * (0.80 + 0.25 * d1.r), 0.85 * line * side); col *= 1.0 - 0.46 * wWet; col = mix(col, col * vec3(0.62, 0.60, 0.50), deep * 0.8); col = mix(col, vec3(0.022, 0.036, 0.018) * (0.55 + 1.1 * d1.b), 0.90 * weed);
    wRough = mix(wRough, mix(0.30, 0.55, weed) + 0.14 * (d1.r - 0.5), wWet); wN *= 1.0 - 0.35 * wWet * (1.0 - weed); }`;
const WN = 'vec3 wn0 = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix);';

/** Ashlar gone white with crust. a: bare stone (1) or limewashed and trimmed (0). */
class AshlarMaterial extends CutMaterial {
  constructor() { super({ paint: 0xd3cec2, paint2: 0xf2eee2, rough: 0.8, normal: 0.12, grime: 0.34, pattern: 'cut_ashlar', patternScale: 1 / 3.6, patternNormal: 1.15 }, 'M_cut_ashlar'); }
  clone() { return new AshlarMaterial(); }
  dress(s) { extra(s, `${WN} { vec4 far = texture2D(tDetail, vWearUv * 0.029 + 0.4), drip = texture2D(tDetail, vec2(vWearUv.x * 0.31, vWearUv.y * 0.034) + 0.2); col *= 0.74 + 0.40 * far.b; float crust = smoothstep(0.52, 0.86, far.g * 0.62 + d2.g * 0.38 + 0.22 * (drip.a - 0.5)); col = mix(col, uSaltColor * (0.84 + 0.22 * d1.r), crust * 0.62); wN *= 1.0 - 0.45 * crust; col *= 1.0 - 0.30 * smoothstep(0.62, 0.95, drip.g) * (1.0 - crust); }${tide(1)}`); }
}
defineMaterial('M_cut_ashlar', () => new AshlarMaterial());
/** Flags of the quays: trodden dark in the middle, crusted where nobody walks, damp in patches. a: flag (1) or the whitened coping of an edge (0). */
class FlagMaterial extends CutMaterial {
  constructor() { super({ paint: 0xb9b3a7, paint2: 0xfbf8ee, rough: 0.78, normal: 0.12, grime: 0.36, pattern: 'cut_flag', patternScale: 1 / 4, patternNormal: 1.05 }, 'M_cut_flag'); }
  clone() { return new FlagMaterial(); }
  dress(s) { extra(s, `${WN} { vec4 far = texture2D(tDetail, vWearUv * 0.023 + 0.13); float white = 1.0 - step(0.5, M.a), scuff = smoothstep(0.50, 0.80, d1.g * 0.55 + d2.a * 0.45); col = mix(col, uPaint * 0.55 * (0.8 + 0.4 * d1.b), white * scuff * 0.6); col *= 0.70 + 0.46 * far.b; float crust = smoothstep(0.58, 0.92, far.g * 0.6 + d2.g * 0.4) * (1.0 - white); col = mix(col, uSaltColor * (0.84 + 0.2 * d1.r), crust * 0.55);
      float o = cutOver(d1, d2), pool = smoothstep(0.60, 0.80, far.a * 0.62 + d2.r * 0.30 + (o < 1.6 ? 0.14 : 0.0)) * (1.0 - crust) * smoothstep(0.6, 0.9, wn0.y); wWet = pool; if (o < 0.1) wWet = max(wWet, 0.6); col *= 1.0 - 0.42 * wWet; wRough = mix(wRough, 0.17 + 0.16 * d1.r, wWet); wN *= 1.0 - 0.72 * pool; }`); }
}
defineMaterial('M_cut_flag', () => new FlagMaterial());
/** The bed of a pound: silt that shines, salt where it has dried. a: silt (1) or a paved apron under a race (0). */
class MudMaterial extends CutMaterial {
  constructor() { super({ paint: 0x82786a, paint2: 0x8d877c, rough: 0.5, normal: 0.1, grime: 0.2, pattern: 'cut_mud', patternScale: 1 / 2.6, patternNormal: 1.0 }, 'M_cut_mud'); }
  clone() { return new MudMaterial(); }
  dress(s) { extra(s, `{ vec4 far = texture2D(tDetail, vWearUv * 0.031 + 0.37); float pool = smoothstep(0.50, 0.72, far.g * 0.6 + d2.b * 0.4); col *= 0.62 + 0.60 * far.b; col = mix(col, uSaltColor * 0.55, 0.45 * smoothstep(0.66, 0.92, d2.g * 0.55 + far.a * 0.45) * (1.0 - pool)); col *= 1.0 - 0.45 * pool; wWet = 0.55 + 0.45 * pool; wRough = mix(0.46, 0.13, pool) + 0.10 * (d1.r - 0.5); wN *= 1.0 - 0.80 * pool; }`); }
}
defineMaterial('M_cut_mud', () => new MudMaterial());
/** Oak, tarred black; bleached where hands and ropes go. a: tarred (1) or bare and grey (0). */
class OakMaterial extends CutMaterial {
  constructor() { super({ paint: 0x4a4036, paint2: 0x9a8a72, rough: 0.66, normal: 0.12, grime: 0.4, pattern: '../models/convoy/yard_wood', patternScale: 0.8, patternNormal: 1.15 }, 'M_cut_oak'); }
  clone() { return new OakMaterial(); }
  dress(s) { extra(s, `${WN} { vec4 far = texture2D(tDetail, vWearUv * 0.08); col *= 0.78 + 0.42 * far.b; col = mix(col, uSaltColor * 0.62, 0.13 * smoothstep(0.55, 0.95, far.g * 0.7 + d1.g * 0.3)); }${tide(0.8)}`); }
}
defineMaterial('M_cut_oak', () => new OakMaterial());
/** Limewash on rubble: cabins and sheds. a: wash (1) or the tarred foot of a wall (0). */
class LimeMaterial extends CutMaterial {
  constructor() { super({ paint: 0xd9d3c2, paint2: 0x3c3a36, rough: 0.9, normal: 0.15, grime: 0.5, pattern: '../models/convoy/town_plaster', patternScale: 1 / 3, patternNormal: 0.9 }, 'M_cut_wall'); }
  clone() { return new LimeMaterial(); }
  dress(s) { extra(s, '{ vec4 far = texture2D(tDetail, vWearUv * 0.043 + 0.6), drip = texture2D(tDetail, vec2(vWearUv.x * 0.37, vWearUv.y * 0.05)); col *= 0.76 + 0.36 * far.b; col = mix(col, col * vec3(0.66, 0.60, 0.50), 0.55 * smoothstep(0.5, 0.95, drip.g)); }'); }
}
defineMaterial('M_cut_wall', () => new LimeMaterial());
/** Slates laid in courses. */
class SlateMaterial extends CutMaterial {
  constructor() { super({ paint: 0x4c5257, rough: 0.62, normal: 0.25, grime: 0.3 }, 'M_cut_slates'); }
  clone() { return new SlateMaterial(); }
  dress(s) { extra(s, `{ vec2 b = vWearUv / vec2(0.30, 0.24); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 id = floor(b), f = fract(b), px = fwidth(vWearUv) / vec2(0.30, 0.24); float r = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), near = 1.0 - clamp(max(px.x, px.y) * 1.6 - 0.3, 0.0, 1.0), gap = smoothstep(0.0, 0.05 + px.x, f.x) * smoothstep(0.0, 0.05 + px.x, 1.0 - f.x) * smoothstep(0.0, 0.10 + px.y, f.y); col *= mix(0.80, (0.30 + 0.70 * gap) * (0.72 + 0.5 * r), near); wN.y += near * 0.35 * (f.y - 0.5); col = mix(col, uSaltColor * 0.8, 0.5 * smoothstep(0.60, 0.95, d2.g)); }`); }
}
defineMaterial('M_cut_slates', () => new SlateMaterial());
/** Salt that never went out. */
defineMaterial('M_cut_salt', () => new CutMaterial({ paint: 0xe6e1d6, paint2: 0xcfc7b8, rough: 0.9, normal: 0.9, grime: 0.45 }, 'M_cut_salt'));
/** Every painted or bare metal, rope, sacking: one draw, its paint looked up by masks.a. */
class IronMaterial extends CutMaterial {
  constructor() { super({ rough: 0.55, normal: 0.22, grime: 0.42, rust: 0.20 }, 'M_cut_iron'); this.uniforms_.uCutPaint = { value: Object.values(PAINTS).map(([c, r]) => { const k = new Color(c); return new Vector4(k.r, k.g, k.b, r); }) }; this.uniforms_.uCutMetal = { value: Object.values(PAINTS).map((p) => p[2]) }; }
  clone() { return new IronMaterial(); }
  dress(s) {
    Object.assign(s.uniforms, { uCutPaint: this.uniforms_.uCutPaint, uCutMetal: this.uniforms_.uCutMetal }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCutPaint[16]; uniform float uCutMetal[16]; flat varying int vCutPaint;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying int vCutPaint;').replace('#include <project_vertex>', '#include <project_vertex>\nvCutPaint = int(masks.a * 16.0);');
    s.fragmentShader = swap(swap(s.fragmentShader, 'vec3 paint = mix(uPaint2, uPaint, step(0.5, M.a));', 'vec4 cp = uCutPaint[min(vCutPaint, 15)]; vec3 paint = cp.rgb;', 'paint'), 'wMetal = uBase.y;', 'wMetal = uCutMetal[min(vCutPaint, 15)]; wRough = clamp(wRough + cp.a - uBase.x, 0.05, 1.0);', 'metal'); extra(s, `${WN}${tide(0.35)}`);
  }
}
defineMaterial('M_cut_iron', () => new IronMaterial());
/** Lenses of lamps (a 1) and panes with somebody's lamp behind them (a 0). They go out with their lamp. */
class LensMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0x050505, roughness: 0.5, emissive: new Color(1.0, 0.72, 0.40), emissiveIntensity: 1 }); this.name = 'M_cut_lens'; this.userData.keepMasks = true; }
  clone() { return new LensMaterial(); }
  onBeforeCompile(s) {
    s.uniforms.uCutFrom = cutGlobals.uCutFrom; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec3 vLens;').replace('#include <project_vertex>', '#include <project_vertex>\nvLens = vec3(masks.a, (modelMatrix * vec4(transformed, 1.0)).z, uv.x * 3.1 + uv.y * 1.7);');
    s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCutFrom; varying vec3 vLens;'), '#include <emissivemap_fragment>', 'totalEmissiveRadiance *= smoothstep(uCutFrom - 2.0, uCutFrom + 4.0, vLens.y) * (vLens.x > 0.5 ? 7.0 : 0.62 + 0.20 * sin(vLens.z));', 'lens');
  }
  customProgramCacheKey() { return 'cutLens'; }
}
defineMaterial('M_cut_lens', () => new LensMaterial());
let signs = null;
defineMaterial('M_decal_c', () => {
  if (signs) return signs; signs = new MeshStandardMaterial({ map: sharedTexture('cut_signs', true), transparent: true, roughness: 0.5, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  signs.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, cutGlobals); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec3 vCut;').replace('#include <project_vertex>', '#include <project_vertex>\nvCut = vec3(masks.rb, (modelMatrix * vec4(transformed, 1.0)).z);');
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nhpLampsBaked = 1.0;'); s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCut;${PARS}`), TOTAL, `wSky = vCut.x * vCut.x; wLit = vCut.y * vCut.y * ${LAMP.toFixed(2)} * cutOn(vCut.z); reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * wSky + diffuseColor.rgb * (cutLight() + uCutFill); reflectedLight.indirectSpecular *= wSky;\n${TOTAL}`, 'signs');
  }; signs.customProgramCacheKey = () => 'cutSigns'; return signs;
});
