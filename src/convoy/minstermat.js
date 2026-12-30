// Materials of the minster (train 11): granite in courses, in flags and dressed, lead, oak, iron with its paints (brass, copper gone green, enamel among them), leaded glass in amber and grey, lamps and candles, lettering. Imported by materials.js. `granite`, `lead`, `oak` and `glass` in a name are what a bullet hears (vehicle.js).
// White is salt and goes, dark is granite and stays: so nothing in here is ever light. The salt is stoneart.js's, with ctx.render.saltstone.
// Masks (tools/blender/minster/mkit.py): r how much of the open sky gets there, through holes, doors and windows, b light of the working lamps (both square roots of a share), g worn edges, a the variant (iron: which paint).
// Built on the material of the Cut (canalmat.js), as those of the electric works are: sun and sky are live, r only says how much of the sky arrives; lamps are baked. In a hall render takes the sky away by hpShelter(); r knows better, so that is undone here.
// Two things change while one plays and are not in the bake: a slab goes and light falls through into the crypt (uBays), and the roof of the crossing goes (uOpen). minsterart.js moves both.
import { Color, DataTexture, LinearFilter, MeshStandardMaterial, RedFormat, ShaderChunk, UnsignedByteType, Vector4 } from 'three';
import { defineMaterial, sharedTexture } from '../render/materials.js'; import { HOLE_LIGHT_GLSL, holeUniforms } from '../render/holes.js'; import { CutMaterial, LAMP, SPOTS, cutGlobals } from './canalmat.js';

const PAINTS = { /* in the order of PAINTS in ckit.py: [colour, roughness, metal] */ black: [0x17181a, 0.5, 0.2], iron: [0x2c2b29, 0.6, 0.5], /* stove enamel, the palest thing of the company's */ white: [0x9a978b, 0.45, 0], green: [0x1d4438, 0.42, 0.05], blue: [0x14264c, 0.35, 0.05], rust: [0x55301c, 0.9, 0.2], rope: [0x7d6a49, 0.95, 0], brass: [0xb48c42, 0.32, 1], lead: [0x5c6267, 0.55, 0.55], red: [0x5e1a14, 0.7, 0], copper: [0x78482e, 0.42, 1], void: [0x050708, 0.12, 0], /* tallow */ amber: [0x8f7d57, 0.6, 0], cream: [0x55595a, 0.5, 0.1], steel: [0x7b7d7e, 0.36, 0.9], tar: [0x111213, 0.82, 0] };
/** Slabs across and along that the light in a crypt knows of. */ export const BAYS = [8, 8];
const bays = new DataTexture(new Uint8Array(BAYS[0] * BAYS[1]), ...BAYS, RedFormat, UnsignedByteType); bays.minFilter = bays.magFilter = LinearFilter; bays.needsUpdate = true;
/** uCutSpot: the lamps that glint in wet stone. uBays: how open the floor is over each part of a crypt; uBayBox: that crypt, world [x0, z0, 1 / width, 1 / depth]; uBayY: the floor over it. uOpen: how much of the roof over the crossing has gone, uOpenBox: its walls. uMinTime for candles. */
export const minsterGlobals = { uCutLamp: cutGlobals.uCutLamp, uCutFill: { value: new Color(0.020, 0.0212, 0.0235) }, uCutFrom: { value: -1e6 }, uCutSpot: { value: Array.from({ length: SPOTS }, () => new Vector4()) }, uBays: { value: bays }, uBayBox: { value: new Vector4(0, 0, 0, 0) }, uBayY: { value: -1e6 }, uOpen: { value: 0 }, uOpenBox: { value: new Vector4(0, 0, 0, 0) }, uMinTime: { value: 0 }, ...holeUniforms };
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] minster material: shader has changed,', what); return src.replace(a, b); }, DUST = '// Salt dust settles', TOTAL = 'reflectedLight.indirectDiffuse *= wSky;';
const SUN = 'getDirectionalLightInfo( directionalLight, directLight );', sunless = (sky) => swap(ShaderChunk.lights_fragment_begin, SUN, `${SUN} directLight.color *= smoothstep(0.05, 0.16, ${sky});`, 'directional light');
const WN = 'vec3 wn0 = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix);', PA = 'texture2D(tPatternA, vWearUv * uPatternScale).rgb * 1.7', FAR = `${WN} vec4 far = texture2D(tDetail, vWearUv * 0.033 + 0.4), drip = texture2D(tDetail, vec2(vWearUv.x * 0.33, vWearUv.y * 0.045) + 0.2);`;
const OPEN = /* glsl */`
  uniform sampler2D uBays; uniform vec4 uBayBox, uOpenBox; uniform float uBayY, uOpen;
  /* Light that was not there when the lamps and the windows were baked: through floors that have gone, and where a roof was. */
  vec3 minOpen(vec3 p, vec3 n) { vec2 q = (p.xz - uBayBox.xy) * uBayBox.zw; float under = step(p.y, uBayY - 0.02) * step(abs(q.x - 0.5), 0.6) * step(abs(q.y - 0.5), 0.6), hole = under > 0.0 ? texture2D(uBays, clamp(q, 0.02, 0.98)).r : 0.0, up = 0.55 + 0.45 * n.y;
    vec3 c = vec3(0.0); if (hole > 0.0) c += hole * up * smoothstep(0.0, 0.9, uBayY - p.y + 0.5) * (uHoleCol * 0.26 + vec3(0.075, 0.054, 0.033));
    if (uOpen > 0.0) { vec2 o = min(p.xz - uOpenBox.xy, uOpenBox.zw - p.xz); c += uHoleCol * uOpen * step(0.0, min(o.x, o.y)) * (under > 0.0 ? 0.55 * hole : 0.62) * up; } return c; }`;
class MinsterMaterial extends CutMaterial {
  onBeforeCompile(s) {
    super.onBeforeCompile(s); Object.assign(s.uniforms, minsterGlobals); s.fragmentShader = swap(swap(s.fragmentShader, 'M.g = 0.0;', 'M.g = wTide;', 'edges'), '#include <lights_fragment_begin>', sunless('wSky'), 'sun'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HOLE_LIGHT_GLSL}${OPEN}`);
    s.fragmentShader = swap(s.fragmentShader, TOTAL, `{ vec3 wnL = inverseTransformDirection(normal, viewMatrix); float sh = 1.0;
      #if defined( USE_ENVMAP )
      sh = max(mix(sqrt(hpShelterHere), hpShelterHere, 0.5 + 0.5 * wnL.y), 0.02);
      #endif
      reflectedLight.indirectDiffuse *= wSky / sh; reflectedLight.indirectDiffuse += diffuseColor.rgb * minOpen(vWearWorld, wnL); }`, 'sky');
  }
  /** GLSL laid over the base coat, before dust: it may change col, wRough, wMetal, wN, wWet. */
  dress(s) { if (this.code) s.fragmentShader = swap(s.fragmentShader, DUST, `${this.code}\n  ${DUST}`, 'dust'); }
}
const define = (name, p, code, more) => { class M extends MinsterMaterial { constructor() { super({ frost: 0, dust: 0, ...p }, name); this.code = code; if (more) Object.assign(this.uniforms_, more()); } clone() { return new M(); } dress(s) { if (more) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tFlagA, tFlagNR;'); super.dress(s); } } defineMaterial(name, () => new M()); };

/** a: 1 walls, rock-faced blocks; 0.75 floors, flags worn hollow with water standing in them; 0.5 dressed: shafts, copings, ribs, tombs, the altar, no joints; 0.25 the crypt, wet blocks nobody has looked at. */
define('M_minster_granite', { paint: 0xffffff, rough: 0.7, normal: 0.12, grime: 0.30, pattern: 'minster_granite', patternScale: 1 / 3.6, patternNormal: 1.1 }, `{ ${FAR} vec3 pa = ${PA}; float k = M.a, run = smoothstep(0.55, 0.92, drip.g) * smoothstep(0.7, 0.4, abs(wn0.y)), hole = uHoleN > 0 ? hpHoleWet(vWearWorld) : 0.0;
    if (k > 0.87) { col = mix(vec3(0.076, 0.080, 0.087), vec3(0.130, 0.130, 0.131), d2.b) * pa * (0.72 + 0.46 * far.b); col *= 1.0 - 0.36 * run; wWet = 0.5 * run; wRough = mix(wRough, 0.34, 0.8 * run); }
    else if (k > 0.62) { vec2 fu = vWearUv / 3.6; pa = texture2D(tFlagA, fu).rgb * 1.7; vec4 fn = texture2D(tFlagNR, fu); wN = (fn.xy * 2.0 - 1.0) * 1.1 + (mic.xy * 2.0 - 1.0) * 0.12; wRough = 0.28 + 0.42 * fn.z; wAO = pow(M.r, uAoPower) * fn.w; col = mix(vec3(0.074, 0.078, 0.086), vec3(0.122, 0.121, 0.119), d2.b) * pa * (0.76 + 0.42 * far.b);
      float up = smoothstep(0.7, 0.95, wn0.y), low = far.a * 0.55 + d2.r * 0.30 + (1.0 - fn.w) * 0.16, pool = up * smoothstep(0.58 - 0.24 * hole, 0.68 - 0.20 * hole, low), damp = max(pool, max(0.85 * hole, smoothstep(0.44, 0.70, low) * 0.6)); col *= 1.0 - 0.46 * damp; wRough = mix(wRough, mix(0.26, 0.07 + 0.06 * d1.r, pool), damp); wN *= 1.0 - 0.88 * pool; wWet = max(pool, 0.6 * damp); }
    else if (k > 0.37) { vec4 g1 = texture2D(tDetail, vWearUv * 1.9 + 0.17), g2 = texture2D(tDetail, vWearUv * 3.7 + 0.6); float fine = clamp(1.0 - fwidth(vWearUv.x + vWearUv.y) * 90.0, 0.0, 1.0), sp = (g1.a + g2.g - 1.0) * fine; col = vec3(0.038, 0.040, 0.045) * (1.0 + 1.1 * sp) * (0.72 + 0.50 * far.b); col = mix(col, vec3(0.085, 0.085, 0.084), 0.40 * M.g); col *= 1.0 - 0.30 * run; wRough = 0.36 + 0.24 * d1.r; wN = (mic.xy * 2.0 - 1.0) * 0.22; wAO = pow(M.r, uAoPower); wWet = 0.55 * run; }
    else { vec4 rag = texture2D(tDetail, vWearUv * 0.11 + 0.3); col = mix(vec3(0.060, 0.064, 0.069), vec3(0.120, 0.117, 0.112), d2.b) * pa * (0.70 + 0.5 * far.b); float up = smoothstep(0.7, 0.95, wn0.y), pool = up * smoothstep(0.50, 0.62, far.g * 0.6 + rag.b * 0.4), seep = max(run, smoothstep(0.60, 0.85, rag.g)); col = mix(col, vec3(0.040, 0.050, 0.038), 0.35 * seep * (1.0 - up)); col *= 1.0 - 0.45 * max(pool, 0.6 * seep); wWet = max(pool, 0.7 * seep); wRough = mix(wRough, mix(0.32, 0.07, pool), wWet); wN *= 1.0 - 0.85 * pool; } }`,
  () => ({ tFlagA: { value: sharedTexture('minster_flag_a', true) }, tFlagNR: { value: sharedTexture('minster_flag_nr') } }));
/** Sheet lead that has never had to do anything and now has: dull, bossed, streaked where the water has found its way. a: 1 roofs, 0.5 flashings, gutters and cloths beaten smooth. */
define('M_minster_lead', { paint: 0xffffff, rough: 0.6, normal: 0.30, grime: 0.25 }, `{ ${FAR} vec4 dent = texture2D(tDetail, vWearUv * 0.42 + 0.11); float run = smoothstep(0.45, 0.85, drip.g * 0.7 + d2.g * 0.3); col = mix(vec3(0.115, 0.125, 0.138), vec3(0.200, 0.208, 0.215), dent.b * 0.6 + far.b * 0.4) * (0.86 + 0.26 * d1.r); col = mix(col, vec3(0.255, 0.262, 0.262), 0.40 * smoothstep(0.62, 0.92, d2.g * 0.5 + far.g * 0.5)); col *= 1.0 - 0.30 * run; wMetal = 0.35; wRough = mix(0.46 + 0.22 * d1.g, 0.24, 0.6 * run); wN += (dent.rg - 0.5) * (M.a > 0.75 ? 0.75 : 0.35); wWet = 0.4 * run; }`);
/** a: 1 oak, black with polish and candle smoke; 0.5 boards of floors and stairs, trodden pale in the middle; 0 the boarding under the roofs. */
define('M_minster_oak', { paint: 0xffffff, rough: 0.6, normal: 0.12, grime: 0.34, pattern: '../models/convoy/yard_wood', patternScale: 0.8, patternNormal: 0.95 }, `{ ${FAR} vec3 pa = ${PA}; float k = M.a, worn = smoothstep(0.46, 0.84, d1.g * 0.45 + far.g * 0.55);
    if (k > 0.75) { col = mix(vec3(0.062, 0.036, 0.021), vec3(0.150, 0.092, 0.052), worn * 0.5 + d2.b * 0.4) * pa * (0.78 + 0.45 * far.b); col = mix(col, vec3(0.22, 0.145, 0.085) * pa, 0.5 * M.g); wRough = 0.34 + 0.24 * d1.r; }
    else if (k > 0.25) { col = mix(vec3(0.080, 0.052, 0.034), vec3(0.205, 0.150, 0.100), worn) * pa * (0.78 + 0.42 * far.b); wRough = mix(0.50, 0.72, worn); }
    else { vec2 b = vec2(vWearUv.x / 0.28, 0.0); float gap = smoothstep(0.0, 0.05 + fwidth(b.x), abs(fract(b.x) - 0.5) - 0.02); col = mix(vec3(0.058, 0.040, 0.028), vec3(0.120, 0.086, 0.058), fract(sin(floor(b.x + 0.5) * 91.7) * 43758.5)) * pa * (0.75 + 0.45 * far.b) * (0.35 + 0.65 * gap); col = mix(col, vec3(0.030, 0.026, 0.024), 0.7 * smoothstep(0.62, 0.9, far.a * 0.6 + drip.g * 0.4)); wRough = 0.75; } }`);

/** Every painted or bare metal, brass, copper gone green, leather, rope: one draw, its paint looked up by masks.a. */
class IronMaterial extends MinsterMaterial {
  constructor() { super({ rough: 0.55, normal: 0.22, grime: 0.34, rust: 0.24, frost: 0, dust: 0 }, 'M_minster_iron'); const P = Object.values(PAINTS); this.uniforms_.uPaints = { value: P.map(([c, r]) => { const k = new Color(c); return new Vector4(k.r, k.g, k.b, r); }) }; this.uniforms_.uMetals = { value: P.map((p) => p[2]) }; }
  clone() { return new IronMaterial(); }
  dress(s) {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uPaints[16]; uniform float uMetals[16]; flat varying int vPaint;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying int vPaint;').replace('#include <project_vertex>', '#include <project_vertex>\nvPaint = int(masks.a * 16.0);');
    s.fragmentShader = swap(swap(s.fragmentShader, 'vec3 paint = mix(uPaint2, uPaint, step(0.5, M.a));', 'vec4 cp = uPaints[min(vPaint, 15)]; vec3 paint = cp.rgb; bool copper = vPaint == 10, soft = vPaint == 15 || vPaint == 6 || vPaint == 9 || vPaint == 12, brass = vPaint == 7;', 'paint'), 'wMetal = uBase.y;', 'wMetal = uMetals[min(vPaint, 15)]; wRough = clamp(wRough + cp.a - uBase.x, 0.05, 1.0);', 'metal');
    s.fragmentShader = swap(s.fragmentShader, DUST, `if (soft) { col = paint * (0.75 + 0.5 * d2.b); wMetal = 0.0; wRough = cp.a; } if (brass) { col = mix(paint * (0.55 + 0.6 * d2.b), vec3(0.09, 0.075, 0.045), 0.5 * smoothstep(0.55, 0.9, d2.g * 0.6 + 0.4 * (1.0 - M.r))); wMetal = 0.95; wRough = 0.24 + 0.26 * d1.r; } if (copper) { float v = smoothstep(0.42, 0.74, d1.g * 0.45 + d2.g * 0.45 + 0.25 * (1.0 - M.r)); col = mix(paint * (0.55 + 0.6 * d2.b), vec3(0.120, 0.225, 0.185), v * 0.9); wMetal = 1.0 - v; wRough = mix(0.30 + 0.25 * d1.r, 0.8, v); wN *= 0.5; }\n  ${DUST}`, 'dust');
  }
}
defineMaterial('M_minster_iron', () => new IronMaterial());

/** Lamps behind glass (a 1), candle flames (a 0.5: they do not keep still) and panes with a light somewhere behind them (a 0). */
class LensMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0x050505, roughness: 0.3, emissive: new Color(1, 1, 1), emissiveIntensity: 1 }); this.name = 'M_minster_lens'; this.userData.keepMasks = true; }
  clone() { return new LensMaterial(); }
  onBeforeCompile(s) {
    s.uniforms.uMinTime = minsterGlobals.uMinTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vLens;').replace('#include <project_vertex>', '#include <project_vertex>\nvLens = vec2(masks.a, dot(floor((modelMatrix * vec4(transformed, 1.0)).xyz * 4.0 + 0.01), vec3(1.7, 0.3, 2.9)));');
    s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMinTime; varying vec2 vLens;'), '#include <emissivemap_fragment>', '{ vec3 warm = vec3(1.0, 0.4785, 0.1329); totalEmissiveRadiance *= warm * (vLens.x > 0.75 ? 7.0 : vLens.x > 0.25 ? 6.2 + 1.5 * sin(uMinTime * 7.3 + vLens.y) * sin(uMinTime * 4.1 + vLens.y * 2.3) : 0.70 + 0.22 * sin(vLens.y)); }', 'lens');
  }
  customProgramCacheKey() { return 'minsterLens'; }
}
defineMaterial('M_minster_lens', () => new LensMaterial());

/** Leaded windows. a: 1 from within, with the afternoon behind it; 0 from without, dark, and the sky on it. */
let glass = null;
defineMaterial('M_minster_glass', () => {
  if (glass) return glass; glass = new MeshStandardMaterial({ map: sharedTexture('minster_glass', true), color: 0xffffff, roughness: 0.22, metalness: 0, emissive: 0xffffff, emissiveIntensity: 1 }); glass.userData.keepMasks = true;
  glass.onBeforeCompile = (s) => {
    s.uniforms.uHoleCol = holeUniforms.uHoleCol; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying float vWithin;').replace('#include <project_vertex>', '#include <project_vertex>\nvWithin = masks.a;');
    s.fragmentShader = swap(swap(s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWithin; uniform vec3 uHoleCol; vec3 paneCol = vec3(0.0);'), '#include <map_fragment>', '#include <map_fragment>\npaneCol = diffuseColor.rgb; diffuseColor.rgb *= vWithin > 0.5 ? 0.10 : 0.16; hpLampsBaked = 1.0;', 'pane'), '#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vWithin > 0.5 ? paneCol * (vec3(1.06, 1.0, 0.88) * dot(uHoleCol, vec3(0.333)) * 2.3 + 0.05) : vec3(0.0);', 'window'); /* the lead between the panes is not smooth */ s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.7, 0.16, smoothstep(0.02, 0.10, dot(paneCol, vec3(0.333))));');
  }; glass.customProgramCacheKey = () => 'minsterGlass'; return glass;
});
let signs = null;
defineMaterial('M_decal_m', () => {
  if (signs) return signs; signs = new MeshStandardMaterial({ map: sharedTexture('minster_signs', true), transparent: true, roughness: 0.5, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  signs.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, minsterGlobals); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vWorks;').replace('#include <project_vertex>', '#include <project_vertex>\nvWorks = masks.rb;'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nhpLampsBaked = 1.0;').replace('#include <lights_fragment_begin>', sunless('vWorks.x * vWorks.x'));
    const total = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;'; s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWorks; uniform vec3 uCutLamp, uCutFill;'), total, `{ float sky = vWorks.x * vWorks.x, sh = 1.0;
      #if defined( USE_ENVMAP )
      sh = max(hpShelterHere, 0.05);
      #endif
      reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * sky / sh + diffuseColor.rgb * (uCutLamp * vWorks.y * vWorks.y * ${LAMP.toFixed(2)} + uCutFill); reflectedLight.indirectSpecular *= sky; }\n${total}`, 'signs');
  }; signs.customProgramCacheKey = () => 'minsterSigns'; return signs;
});
