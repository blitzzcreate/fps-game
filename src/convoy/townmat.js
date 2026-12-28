// Basin Nine in hard daylight: salt block, limewash, setts, bleached canvas, brine. Imported by materials.js. What the masks of these materials hold is written by
// tools/blender/convoy/tkit.py after the bake, so none of them goes through the palette.
import { Color, DoubleSide, MeshStandardMaterial } from 'three'; import { WearMaterial, defineMaterial, sharedTexture, wearGlobals } from '../render/materials.js';

const TT = '../models/convoy/town_', T = (name, p) => defineMaterial(`M_t_${name}`, { rough: 0.55, wear: 0.3, rust: 0.16, grime: 0.5, dust: 0.12, ...p });
/** uTownTime: seconds, moves cloth and brine. uWind: how hard the washing swings. uBoil: 0..1, how fiercely the pans simmer. */
export const townGlobals = { uTownTime: { value: 0 }, uWind: { value: 1 }, uBoil: { value: 0.25 }, /* seconds since the shutters began to go up, -1: down */ uShutters: { value: -1 } };
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] town material: shader has changed,', what); return src.replace(a, b); };
const PAT = 'vec4 pnr = texture2D(tPatternNR, pu); vec3 pa = texture2D(tPatternA, pu).rgb;';
/** Two scanned surfaces in one material: masks.a picks the first (1) or the second (0). */
class TwoFaced extends WearMaterial {
  constructor(p, second, scale) { super(p); this.second = [second, scale]; this.userData.keepMasks = true; Object.assign(this.uniforms_, { tOtherA: { value: sharedTexture(TT + second + '_a', true) }, tOtherNR: { value: sharedTexture(TT + second + '_nr') } }); }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tOtherA, tOtherNR;');
    f = swap(f, PAT, `vec4 pnr = texture2D(tPatternNR, pu), onr = texture2D(tOtherNR, vWearUv * ${this.second[1].toFixed(4)}); vec3 pa = texture2D(tPatternA, pu).rgb, oa = texture2D(tOtherA, vWearUv * ${this.second[1].toFixed(4)}).rgb; float first = step(0.5, M.a); pnr = mix(onr, pnr, first); pa = mix(oa, pa, first);`, 'pattern');
    s.fragmentShader = swap(f, '// Salt dust settles', `${this.extra()}\n  // Salt dust settles`, 'dust');
  }
  extra() { return ''; }
}
/** Walls and roofs. a: salt block (1) or limewash (0). g: the painted dado, oxide (1) or slate (0.5). b: grime. */
class WallMaterial extends TwoFaced {
  constructor() { super({ paint: 0xeee8db, paint2: 0xebe5d8, rough: 0.9, wear: 0, rust: 0, grime: 0.22, dust: 0.1, normal: 0.15, ao: 1.1, pattern: TT + 'block', patternScale: 1 / 3.0, patternNormal: 1.0 }, 'plaster', 1 / 3.4); this.name = 'M_t_wall'; }
  extra() { return `{ vec3 gn = inverseTransformDirection(normalize(vNormal), viewMatrix); float side = 1.0 - smoothstep(0.4, 0.8, abs(gn.y)), tone = dot(col, vec3(0.33)); vec4 far = texture2D(tDetail, vWearUv * 0.027 + vec2(0.21, 0.43)), run = texture2D(tDetail, vec2(vWearUv.x * 0.31, vWearUv.y * 0.022));
      col *= 0.90 + 0.17 * far.b; col = mix(col, col * vec3(1.04, 0.95, 0.83), 0.55 * smoothstep(0.5, 0.95, far.g)); // blocks from different years, dust in the shade
      col *= 1.0 - side * 0.13 * smoothstep(0.55, 0.88, run.a * 0.7 + run.r * 0.3); // what the rain, once a year, washes down
      float edge = M.g + (d1.g - 0.5) * 0.35 * step(0.02, M.g); vec3 wash = M.g > 0.72 ? vec3(0.36, 0.125, 0.075) : vec3(0.21, 0.25, 0.25); float worn = smoothstep(0.62, 0.80, d1.g * 0.6 + d2.a * 0.4); col = mix(col, wash * (0.45 + 0.9 * tone), step(0.25, edge) * (1.0 - 0.75 * worn) * 0.88); wRough = min(1.0, wRough + 0.06); }`; }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'TownWall'; }
  clone() { return new WallMaterial(); }
}
defineMaterial('M_t_wall', () => new WallMaterial());
/** Streets. a: setts (1) or flagstones (0). g: salt blown over it. b: damp with brine. */
class PavingMaterial extends TwoFaced {
  constructor() { super({ paint: 0xbdb5a6, paint2: 0xc6beb0, rough: 0.86, wear: 0, rust: 0, grime: 0, dust: 0, normal: 0.1, ao: 1.1, pattern: TT + 'sett', patternScale: 1 / 2.3, patternNormal: 0.95 }, 'flag', 1 / 2.7); this.name = 'M_t_paving'; this.userData.ground = true; }
  extra() { return `{ vec2 gu = vWearUv; vec4 far = texture2D(tDetail, gu * 0.029), mid = texture2D(tDetail, gu * 0.11 + 0.37); float ht = wAO / max(pow(clamp(M.r, 0.0, 1.0), uAoPower), 0.05);
      col *= 0.82 + 0.36 * far.b; col = mix(col, col * vec3(1.10, 0.98, 0.84), 0.6 * smoothstep(0.45, 0.9, far.g)); // trodden and dusty in broad patches
      float s = clamp(M.g * 1.3 + (mid.b - 0.55) * 0.5 + (far.r - 0.5) * 0.25, 0.0, 1.0), k = smoothstep(0.30, 0.62, s * 1.15 + (0.86 - ht) * 0.85 + (d1.r - 0.5) * 0.25); // salt lies in the joints first, then over the stones
      col = mix(col, uSaltColor * (0.88 + 0.22 * d1.r), k * 0.9); wRough = mix(wRough, 0.95, k); wN *= 1.0 - 0.72 * k;
      float wet = smoothstep(0.35, 0.65, M.b + (d2.r - 0.5) * 0.4 * step(0.03, M.b)); col *= mix(vec3(1.0), vec3(0.42, 0.42, 0.43), wet); wRough = mix(wRough, 0.24, wet); wN *= 1.0 - 0.6 * wet; }`; }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'TownPaving'; }
  clone() { return new PavingMaterial(); }
}
defineMaterial('M_t_paving', () => new PavingMaterial());
defineMaterial('M_t_brick', { paint: 0xc98f72, rough: 0.9, wear: 0, rust: 0, grime: 0.62, dust: 0.07, normal: 0.1, pattern: TT + 'brick', patternScale: 1 / 1.35, patternNormal: 1.0 });
// Timber that has been drying for forty years.
defineMaterial('M_t_wood', { paint: 0x8d7a64, paint2: 0xbba888, rough: 0.86, wear: 0, rust: 0, grime: 0.6, dust: 0.1, normal: 0.2, pattern: '../models/convoy/yard_wood', patternScale: 0.8, patternNormal: 1.0 });

/** Canvas and washing, seen from both sides. g: how far it swings. b: which dye. a: striped (1) or plain (0). u runs across the stripes. */
const DYES = [[0x8e3423, 0xd8cdb4], [0x46586c, 0xd3cbb9], [0xb07f35, 0xd9cfb6], [0x5d6b58, 0xd3cab4], [0xe2ddd0, 0xbfc4c6], [0x7d8fa0, 0xd8d2c4], [0x9a5442, 0xd8cdb4], [0x8f8672, 0x6f6756]];
class CanvasMaterial extends WearMaterial {
  constructor() { super({ paint: 0xffffff, rough: 0.94, wear: 0, rust: 0, grime: 0.42, dust: 0.1, normal: 0.55, scale: 1.7, side: DoubleSide }); this.name = 'M_t_canvas'; this.userData.keepMasks = true; Object.assign(this.uniforms_, townGlobals, { uDyeA: { value: DYES.map((d) => new Color(d[0])) }, uDyeB: { value: DYES.map((d) => new Color(d[1])) } }); }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); s.vertexShader = swap(s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTownTime, uWind; flat varying int vDye;'), '#include <begin_vertex>', `#include <begin_vertex>
      { vDye = int(masks.b * 7.99); float ph = dot(position.xz, vec2(0.9, 1.3)), t = uTownTime; float w = masks.g * uWind * (0.55 * sin(t * 1.35 + ph) + 0.28 * sin(t * 3.1 + ph * 2.3 + position.y * 1.4) + 0.22); transformed += normalize(vec3(normal.x, 0.0, normal.z) + 1e-4) * w * 0.34; transformed.y += abs(w) * 0.05; }`, 'cloth');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uDyeA[8], uDyeB[8]; flat varying int vDye;`);
    f = swap(f, 'float cav = 1.0 - M.r;', 'float cav = 1.0 - M.r, strp = M.a; M.b = 0.25; M.g = 0.0;', 'cloth masks');
    f = swap(f, 'paint *= 0.86 + 0.28 * d2.b;', `{ float u = vWearUv.x / 0.34, w = fwidth(u), q = abs(fract(u) - 0.5) * 2.0; paint = mix(uDyeA[vDye], mix(uDyeA[vDye], uDyeB[vDye], mix(smoothstep(0.5 - w, 0.5 + w, q), 0.5, clamp(w - 0.4, 0.0, 1.0))), step(0.5, strp)); paint *= 0.86 + 0.26 * d1.b; } paint *= 0.86 + 0.28 * d2.b;`, 'dye');
    // Sun through the cloth: the shaded side is never dark.
    s.fragmentShader = swap(f, 'vec3 totalDiffuse =', 'reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.10 * wAO;\nvec3 totalDiffuse =', 'glow');
  }
  customProgramCacheKey() { return 'wearTownCanvas'; }
  clone() { return new CanvasMaterial(); }
}
defineMaterial('M_t_canvas', () => new CanvasMaterial());

/** Shutters that go up in the ending (shutters.js): drawn up under the lintel. b: metres below it, g: seconds after the start, a: which of two paints. SPAN and TIMES as in tkit.py. */
const SPAN = 3.0, TIMES = 24;
class ShutterMaterial extends WearMaterial {
  constructor() { super({ paint: 0x7c3c28, paint2: 0x8b5139, rough: 0.56, wear: 0.42, rust: 0.16, grime: 0.5, dust: 0.12, bare: 0x8c7d68 }); this.name = 'M_t_shutter'; this.userData.keepMasks = true; Object.assign(this.uniforms_, { uShutters: townGlobals.uShutters }); }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); s.vertexShader = swap(s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uShutters;'), '#include <begin_vertex>', `#include <begin_vertex>
      { float k = clamp((uShutters - masks.g * ${TIMES.toFixed(1)}) / 1.7, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); transformed.y += masks.b * ${SPAN.toFixed(1)} * 0.93 * k; }`, 'shutters');
    s.fragmentShader = swap(s.fragmentShader, 'float cav = 1.0 - M.r;', 'float cav = 1.0 - M.r; M.g = 0.1; M.b = 0.2;', 'shutter masks');
  }
  customProgramCacheKey() { return 'wearTownShutter'; }
  clone() { return new ShutterMaterial(); }
}
defineMaterial('M_t_shutter', () => new ShutterMaterial());

/** Brine at 104 degrees over a crust of salt: clear green-white water, rafts of crystal, white where it creeps up the rim. g: 0 at the rim, 1 a metre in. */
class BrineMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0xffffff, roughness: 0.1, metalness: 0 }); this.name = 'M_t_brine'; this.userData.keepMasks = this.userData.ground = true; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, townGlobals, { tDetail: { value: sharedTexture('wear_detail') }, tMicro: { value: sharedTexture('micro_nr') }, uSaltColor: wearGlobals.uSaltColor });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec4 vPan; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPan = masks; vP = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tDetail, tMicro; uniform float uTownTime, uBoil; uniform vec3 uSaltColor; varying vec4 vPan; varying vec2 vP; float pCrust; vec2 pN;')
      .replace('#include <map_fragment>', /* glsl */`{ float t = uTownTime; vec4 a = texture2D(tDetail, vP * 0.055), b = texture2D(tDetail, vP * 0.21 + vec2(t * 0.0022, -t * 0.0016)), c = texture2D(tDetail, vP * 0.6);
        float rim = 1.0 - smoothstep(0.0, 0.55, vPan.g + (b.g - 0.5) * 0.35), raft = smoothstep(0.66, 0.74, a.b * 0.55 + b.g * 0.45) * (1.0 - 0.5 * uBoil); pCrust = clamp(max(rim, raft), 0.0, 1.0);
        vec3 floor_ = mix(vec3(0.17, 0.25, 0.21), vec3(0.44, 0.47, 0.37), smoothstep(0.3, 0.8, a.g * 0.6 + c.r * 0.4)) * mix(1.0, 0.72, smoothstep(0.4, 1.0, vPan.g)); // the crust below, seen through a hand of water
        vec2 q = vP * 1.7; float s1 = texture2D(tMicro, q * 0.23 + vec2(t * 0.031, t * 0.017)).x - 0.5, s2 = texture2D(tMicro, q * 0.23 - vec2(t * 0.023, -t * 0.027) + 0.4).y - 0.5; pN = vec2(s1, s2) * (0.5 + 1.3 * uBoil);
        vec2 cell = floor(vP * 2.6), f = fract(vP * 2.6) - 0.5; float h = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5), ph = fract(t * (0.35 + 0.5 * h) + h * 7.0), r = length(f - (vec2(h, fract(h * 91.0)) - 0.5) * 0.5), ring = smoothstep(0.05, 0.0, abs(r - ph * 0.34)) * (1.0 - ph) * step(1.0 - (0.12 + 0.6 * uBoil), fract(h * 37.0)); // bubbles coming up
        diffuseColor.rgb = mix(floor_ * vec3(0.88, 1.0, 0.92), uSaltColor * (0.84 + 0.22 * c.r), pCrust) * mix(0.55, 1.0, vPan.r) + ring * 0.18 * (1.0 - pCrust); pN += normalize(f + 1e-3) * ring * 0.8; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.07, 0.9, pCrust);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(pN.x, 0.0, pN.y, 0.0)).xyz * (1.0 - 0.7 * pCrust) * 0.8);');
  }
  customProgramCacheKey() { return 'townBrine'; }
  clone() { return new BrineMaterial(); }
}
defineMaterial('M_t_brine', () => new BrineMaterial());

// Paint, folded into the palette: everything is oxide red, cream or blue, and has been painted often.
T('red', { paint: 0x7c3c28, wear: 0.42, bare: 0x8c7d68 }); T('red2', { paint: 0x8b5139, wear: 0.46, rough: 0.66, bare: 0x9a8a72 }); T('white', { paint: 0xd9d3c5, wear: 0.3, bare: 0x8c7d68 }); T('blue', { paint: 0x1a2a56, rough: 0.24, wear: 0.16, rust: 0.1, grime: 0.3, dust: 0.05 }); T('slate', { paint: 0x4d5a5b, bare: 0x8c8474 });
T('leaf', { paint: 0x76836a, rough: 0.7, wear: 0, rust: 0, grime: 0.3, dust: 0.2 }); T('twig', { paint: 0x6d5a43, rough: 0.95, wear: 0, rust: 0, grime: 0.3, dust: 0.1, normal: 1.1 }); T('earth', { paint: 0x5f4a38, rough: 0.98, wear: 0, rust: 0, grime: 0.3, dust: 0.25, normal: 1.2 }); T('clay', { paint: 0xa2603f, rough: 0.8, wear: 0.06, rust: 0, grime: 0.4, dust: 0.12 }); T('sack', { paint: 0xb9a985, rough: 0.96, wear: 0, rust: 0, grime: 0.55, dust: 0.12, normal: 1.0, scale: 1.8 }); T('bread', { paint: 0xa8703a, rough: 0.85, wear: 0, rust: 0, grime: 0.35, dust: 0.04, normal: 0.8 }); T('fruit', { paint: 0xa84a1c, rough: 0.5, wear: 0, rust: 0, grime: 0.25, dust: 0.02 }); T('tin', { paint: 0xa9a9a2, rough: 0.32, metal: 1, wear: 0.1, rust: 0.2, dust: 0.05 }); T('coal', { paint: 0x17181a, rough: 0.6, wear: 0, rust: 0, grime: 0.2, dust: 0.04, normal: 1.4 }); T('drum', { paint: 0xd8d2c6, rough: 0.93, wear: 0, rust: 0, grime: 0.1, dust: 0.2, normal: 1.1 });
T('pane', { paint: 0x1a2224, rough: 0.1, wear: 0, rust: 0, grime: 0.35, dust: 0.12, normal: 0.04 });
const ink = new Color(0.02, 0.045, 1); defineMaterial('M_glow_ink', () => { const m = new MeshStandardMaterial({ color: 0x050505, roughness: 0.6, emissive: ink, emissiveIntensity: 4.5 }); m.userData.glow = 4.5; return m; });
let signs = null; defineMaterial('M_decal_t', () => (signs ??= new MeshStandardMaterial({ map: sharedTexture(TT + 'signs', true), transparent: true, roughness: 0.42, metalness: 0.02, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
