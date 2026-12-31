// Materials of the Lodestar (train 12): shell plating under its coats of paint, deck plate, rust, wet teak, chain and wire rope, brass, rubber and canvas, painted ironwork, lamps and panes, lettering. Imported by materials.js. `steel`, `teak`, `chain`, `brass` and `rubber` in a name are what a bullet hears (vehicle.js).
// Masks (tools/blender/lodestar/lkit.py): r how much of the open sky gets there, b light of the working lamps (both square roots of a share), g worn edges, a the variant: which coat (COATS in lkit.py, the same order as here), which paint of the ironwork (PAINTS in ckit.py), or what stands over each material.
// Built on the material of the Cut (canalmat.js), as those of the minster are: sun and sky are live, r only says how much of the sky arrives; the lamps, sodium below decks, are baked.
// One light is not in the bake: a coil that is on lights up whatever is near it in blue-violet (uLode, moved by lodestarart.js). It is a sum in the shader and no light of three.js.
import { Color, MeshStandardMaterial, ShaderChunk, Vector4 } from 'three';
import { defineMaterial, sharedTexture } from '../render/materials.js'; import { CutMaterial, LAMP, SPOTS } from './canalmat.js';

/** Coats of the plating: [colour, how much of it has rusted through 0..1, what it lies on: 0 riveted plates, 1 deck plate with its tread, 2 smooth]. */
const COATS = { oxide: [0x6f3a2a, 0.44, 0], cream: [0xcdbf98, 0.36, 0], deck: [0x5a4a42, 0.44, 1], hold: [0x6b4c3a, 0.66, 0], black: [0x1b1c1e, 0.40, 0], grey: [0x6a6d69, 0.44, 0], teal: [0x33605b, 0.62, 0], white: [0xb9b4a4, 0.66, 0], green: [0x3a4a34, 0.60, 0], lead: [0x94492a, 0.38, 0], bare: [0x57392a, 1.0, 0], bottom: [0x5a1d18, 0.52, 0], weed: [0x27301f, 0.45, 2], cap: [0x57332a, 0.36, 2], ship: [0x3c4f63, 0.58, 0], creamflat: [0xc9bb95, 0.26, 2] };
/** Ironwork: in the order of PAINTS in ckit.py: [colour, roughness, metal]. */
const PAINTS = { black: [0x17181a, 0.5, 0.2], iron: [0x35322e, 0.6, 0.5], white: [0xc4bea9, 0.45, 0], green: [0x2c4a41, 0.45, 0.05], blue: [0x22354f, 0.4, 0.05], rust: [0x5a3320, 0.9, 0.2], rope: [0x8a7550, 0.95, 0], brass: [0xb48c42, 0.32, 1], lead: [0x6b6f70, 0.55, 0.3], red: [0x7a3426, 0.5, 0.05], sack: [0x5f6150, 0.95, 0], void: [0x040506, 0.5, 0], amber: [0x6e3a29, 0.5, 0.05], cream: [0xc6b88f, 0.48, 0.02], steel: [0x84857f, 0.36, 0.9], tar: [0x121314, 0.8, 0] };
/** Coils that throw light at once. */ export const LODES = 4;
/** uLode: coils that are on, world place and strength; uLodeCol: their light, once and for all. uCutSpot: the lamps that glint in wet steel. */
export const lodeGlobals = { uCutLamp: { value: new Color(1.0, 0.64, 0.30) }, uCutFill: { value: new Color(0.030, 0.032, 0.038) }, uCutFrom: { value: -1e6 }, uCutSpot: { value: Array.from({ length: SPOTS }, () => new Vector4(0, 0, 0, 0)) }, uLode: { value: Array.from({ length: LODES }, () => new Vector4(0, 0, 0, 0)) }, uLodeCol: { value: new Color(0.200, 0.105, 1.0) }, uLodeTime: { value: 0 } };
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] lodestar material: shader has changed,', what); return src.replace(a, b); }, DUST = '// Salt dust settles', TOTAL = 'reflectedLight.indirectDiffuse *= wSky;', SUN = 'getDirectionalLightInfo( directionalLight, directLight );';
const sunless = (sky) => swap(ShaderChunk.lights_fragment_begin, SUN, `${SUN} directLight.color *= smoothstep(0.05, 0.16, ${sky});`, 'directional light');
/** hpLode(p, n): what the coils give a surface. Also for scrap and whoever else lies near one. */
export const LODE_GLSL = /* glsl */`
  uniform vec4 uLode[${LODES}]; uniform vec3 uLodeCol;
  vec3 hpLode(vec3 p, vec3 n) { float s = 0.0; for (int i = 0; i < ${LODES}; i++) { vec4 l = uLode[i]; if (l.w <= 0.0) continue; vec3 d = l.xyz - p; float q = dot(d, d); s += l.w * (0.30 + 0.70 * max(dot(n, d) * inversesqrt(max(q, 1e-3)), 0.0)) / (1.0 + 0.16 * q) * smoothstep(196.0, 60.0, q); } return uLodeCol * s; }`;
const HEAD = 'vec3 wn0 = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix); vec4 far = texture2D(tDetail, vWearUv * 0.031 + 0.4), drip = texture2D(tDetail, vec2(vWearUv.x * 0.35, vWearUv.y * 0.042) + 0.2); float up = smoothstep(0.7, 0.95, wn0.y), wall = 1.0 - smoothstep(0.3, 0.8, abs(wn0.y));';
/** Water that has stood on her since the last sea: flat places, more of it in the lee of things. */ const POOL = (a, b) => `float low = far.a * 0.5 + d2.r * 0.34 + 0.24 * (1.0 - M.r), pool = up * smoothstep(${a.toFixed(2)}, ${b.toFixed(2)}, low) * smoothstep(0.05, 0.4, wSky), damp = max(pool, up * 0.55 * smoothstep(${(a - 0.2).toFixed(2)}, ${b.toFixed(2)}, low));`;
class ShipMaterial extends CutMaterial {
  onBeforeCompile(s) {
    super.onBeforeCompile(s); Object.assign(s.uniforms, lodeGlobals, this.extra?.() ?? {}); s.fragmentShader = swap(swap(s.fragmentShader, 'M.g = 0.0;', 'M.g = wTide;', 'edges'), '#include <lights_fragment_begin>', sunless('wSky'), 'sun'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LODE_GLSL}${this.pars ?? ''}`);
    s.fragmentShader = swap(s.fragmentShader, TOTAL, `/* plate throws light on: what is deep in her is not as dark as what the sky alone gives it */ reflectedLight.indirectDiffuse *= mix(sqrt(wSky) * 0.55, 1.0, wSky); { vec3 wnL = inverseTransformDirection(normal, viewMatrix), lo = hpLode(vWearWorld, wnL); reflectedLight.indirectDiffuse += (diffuseColor.rgb * (1.0 - 0.5 * wMetal) + 0.035) * lo * 3.2; reflectedLight.indirectSpecular += lo * (0.05 + 0.25 * wMetal) * (1.0 - material.roughness); }`, 'sky');
  }
  /** GLSL laid over the base coat, before dust: it may change col, wRough, wMetal, wN, wWet. */
  dress(s) { if (this.code) s.fragmentShader = swap(s.fragmentShader, DUST, `${this.code}\n  ${DUST}`, 'dust'); }
}
/** The variant as a number, the same on all three corners. */
const flat = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying int vCoat;').replace('#include <project_vertex>', '#include <project_vertex>\nvCoat = min(int(masks.a * 16.0), 15);'); }, linear = (c) => { const k = new Color(c); return [k.r, k.g, k.b]; };

/** Every plate of her: hull, decks, bulkheads, houses, and what she has brought up. */
export class SteelMaterial extends ShipMaterial {
  constructor(name = 'M_lodestar_steel') { super({ frost: 0, dust: 0, rough: 0.5, normal: 0.12, grime: 0.36 }, name); this.args = [name]; const C = Object.values(COATS); this.uniforms_.uCoats = { value: C.map(([c, r]) => new Vector4(...linear(c), r)) }; this.uniforms_.uGround = { value: C.map((c) => c[2]) }; Object.assign(this.uniforms_, { tPlateA: { value: sharedTexture('lodestar_plate_a') }, tPlateNR: { value: sharedTexture('lodestar_plate_nr') }, tTreadNR: { value: sharedTexture('tread_nr') } });
    this.pars = 'uniform vec4 uCoats[16]; uniform float uGround[16]; uniform sampler2D tPlateA, tPlateNR, tTreadNR; flat varying int vCoat;';
    this.code = `{ ${HEAD} vec4 ct = uCoats[vCoat]; float ground = uGround[vCoat]; vec3 pm = texture2D(tPlateA, vWearUv / 4.8).rgb; vec4 pn = texture2D(tPlateNR, vWearUv / 4.8); vec2 bump = mic.xy * 2.0 - 1.0; float run = smoothstep(0.50, 0.90, drip.g) * wall, scuff = 0.0, ao = pn.w; float keep = 1.0;
    if (ground > 1.5) { pm = vec3(0.45 + 0.30 * d2.b, 0.30 * d1.g + 0.25 * d2.g, 0.42 * d1.r); wN = bump * 0.12; ao = 1.0; wRough = 0.42 + 0.20 * d1.g; }
    else if (ground > 0.5) { vec4 tn = texture2D(tTreadNR, vWearUv * 0.55); vec2 pl = vWearUv / vec2(1.6, 3.2); pl.y += 0.5 * mod(floor(pl.x), 2.0); vec2 pf = abs(fract(pl) - 0.5) * vec2(1.6, 3.2), px = fwidth(vWearUv); float seam = max(smoothstep(0.022 + px.x, 0.008, 0.8 - pf.x), smoothstep(0.022 + px.y, 0.008, 1.6 - pf.y)), own = fract(sin(dot(floor(pl), vec2(12.99, 78.23))) * 43758.5);
      pm = vec3(0.30 + 0.35 * own + 0.25 * d2.b, 0.35 * d1.g + 0.30 * d2.g + 0.55 * seam, 0.3 * d1.r); wN = (tn.xy * 2.0 - 1.0) * 0.85 + bump * 0.1; ao = tn.w * (1.0 - 0.4 * seam); wRough = 0.38 + 0.30 * tn.z; scuff = smoothstep(0.52, 0.80, d1.g * 0.40 + far.g * 0.60); }
    else { wN = (pn.xy * 2.0 - 1.0) * 1.0 + bump * 0.10; wRough = 0.30 + 0.34 * pn.z; }
    wAO = pow(M.r, uAoPower) * ao; vec3 coat = ct.rgb * (0.66 + 0.62 * pm.r) * (0.80 + 0.40 * far.b); coat = mix(coat, vec3(dot(coat, vec3(0.34))) * 1.15, 0.22 * smoothstep(0.45, 0.85, far.r) * (1.0 - 0.6 * up)); /* sun and salt have chalked it */
    float eat = pm.g * 0.80 + 0.42 * far.g + 0.24 * run + 0.30 * M.g + 0.30 * (1.0 - M.r) + 0.14 * d1.g, at = 1.36 - 0.86 * ct.w, red = smoothstep(at, at + 0.16, eat), halo = smoothstep(at - 0.34, at + 0.06, eat);
    coat = mix(coat, coat * vec3(0.70, 0.46, 0.30) + vec3(0.020, 0.007, 0.002), 0.60 * halo); coat = mix(coat, coat * vec3(0.60, 0.40, 0.27), 0.55 * run * smoothstep(0.35, 0.8, ct.w + 0.3 * pm.g)); /* it runs down from where it starts */
    vec3 rot = mix(rust * vec3(0.92, 0.72, 0.60), vec3(0.060, 0.036, 0.026), 0.55 * smoothstep(0.35, 0.85, d2.g)); col = mix(coat, rot, red); wRough = mix(wRough, 0.82, red); wMetal = 0.0; wN = mix(wN, wN * 0.6 + (rustNR.xy * 2.0 - 1.0) * 0.8, red);
    float fleck = pm.b * (0.62 + 0.55 * far.g) + 0.45 * M.g + 0.10 * (d1.g - 0.5), chip = smoothstep(0.64, 0.94, fleck) * (1.0 - red); col = mix(col, col * vec3(0.80, 0.60, 0.44), 0.55 * smoothstep(0.38, 0.72, fleck) * (1.0 - red)); col = mix(col, rust * vec3(0.80, 0.62, 0.50), 0.72 * chip); wRough = mix(wRough, 0.7, chip);
    if (scuff > 0.0) { col = mix(col, vec3(0.150, 0.140, 0.130) * (0.7 + 0.6 * d1.r), 0.52 * scuff * (1.0 - red)); wMetal = 0.45 * scuff * (1.0 - red); wRough = mix(wRough, 0.34, 0.6 * scuff); }
    ${POOL(0.60, 0.78)} col *= 1.0 - 0.40 * damp; wRough = mix(wRough, mix(0.24, 0.05, pool), damp); wN *= 1.0 - 0.92 * pool; wMetal *= 1.0 - pool; wWet = max(damp, 0.35 * run); }`;
  }
  clone() { return new SteelMaterial(this.name); }
  dress(s) { flat(s); super.dress(s); }
}
defineMaterial('M_lodestar_steel', () => new SteelMaterial());
const define = (name, p, pars, code, extra) => { class M extends ShipMaterial { constructor() { super({ frost: 0, dust: 0, ...p }, name); this.pars = pars; this.code = code; if (extra) Object.assign(this.uniforms_, extra()); } clone() { return new M(); } } defineMaterial(name, () => new M()); };
/** Teak that has not been scrubbed since the charter, and wet. a: 1 the laid deck, 0.5 boards and hatch covers, trodden pale. */
define('M_lodestar_teak', { rough: 0.6, normal: 0.12, grime: 0.30 }, 'uniform sampler2D tTeakA, tTeakNR;', `{ ${HEAD} vec2 tu = vWearUv / vec2(2.08, 4.16); vec3 t = texture2D(tTeakA, tu).rgb; vec4 tn = texture2D(tTeakNR, tu); float pale = smoothstep(0.42, 0.78, far.g * 0.62 + d2.a * 0.30 + 0.16 * (t.b - 0.5)); if (M.a < 0.75) pale = 0.25 + 0.6 * pale;
    col = mix(vec3(0.115, 0.066, 0.040), vec3(0.310, 0.205, 0.128), t.r) * (0.80 + 0.40 * t.b); col = mix(col, vec3(0.225, 0.205, 0.180) * (0.62 + 0.72 * t.r), 0.72 * pale); /* silver where nobody walks any more */ col = mix(col, col * vec3(0.78, 0.92, 0.66), 0.40 * smoothstep(0.60, 0.9, 1.0 - M.r + 0.4 * far.r)); col = mix(col, vec3(0.012, 0.012, 0.013), 0.94 * t.g);
    wN = (tn.xy * 2.0 - 1.0) * 1.0; wAO = pow(M.r, uAoPower) * tn.w; wRough = 0.46 + 0.36 * tn.z; wMetal = 0.0; ${POOL(0.55, 0.76)} damp = max(damp, 0.45 * up); col *= 1.0 - 0.46 * damp; wRough = mix(wRough, mix(0.30, 0.045, pool), damp); wN *= 1.0 - 0.90 * pool; wWet = damp; }`, () => ({ tTeakA: { value: sharedTexture('lodestar_teak_a') }, tTeakNR: { value: sharedTexture('lodestar_teak_nr') } }));
/** a: 1 chain, forged and wet; 0.5 wire rope: u runs round it, v along, both in metres; 0 rope of manila, laid the same way. */
define('M_lodestar_chain', { rough: 0.55, normal: 0.25, grime: 0.42 }, '', `{ ${HEAD} if (M.a > 0.75) { float r = smoothstep(0.34, 0.70, d1.g * 0.5 + d2.g * 0.4 + 0.2 * (1.0 - M.r)); col = mix(vec3(0.085, 0.082, 0.080) * (0.7 + 0.6 * d1.r), rust * vec3(0.85, 0.66, 0.54), 0.85 * r); wMetal = 0.7 * (1.0 - r); wRough = mix(0.34, 0.78, r); wN += (rustNR.xy * 2.0 - 1.0) * 0.6 * r; }
    else { float hemp = step(M.a, 0.25), k = mix(9.0, 7.0, hemp), q = vWearUv.y * k + vWearUv.x * 6.0 * k * 0.55, f = fract(q), w = fwidth(q), near = clamp(1.4 - w * 1.6, 0.0, 1.0), ridge = 4.0 * f * (1.0 - f); wN = vec2((f - 0.5) * 0.5, (f - 0.5) * 1.5) * near; vec3 a = mix(vec3(0.105, 0.098, 0.088), vec3(0.185, 0.170, 0.150), d1.r), b = mix(vec3(0.170, 0.128, 0.076), vec3(0.330, 0.262, 0.165), d1.r); col = mix(a, b, hemp) * (0.45 + 0.75 * mix(0.66, ridge, near)); float r = smoothstep(0.50, 0.85, d2.g * 0.6 + far.g * 0.4) * (1.0 - hemp); col = mix(col, vec3(0.120, 0.052, 0.024) * (0.5 + 0.7 * ridge), 0.75 * r); wMetal = 0.55 * (1.0 - hemp) * (1.0 - r); wRough = mix(0.42, 0.9, max(hemp, r)); } wWet = 0.5 * up; }`);
/** Brass is visibly brass: no coil moves it. a: 1 kept bright by somebody's sleeve, 0.5 left alone, green in its corners. */
define('M_lodestar_brass', { paint: 0xb98b3c, rough: 0.26, metal: 1, normal: 0.10, grime: 0.30 }, '', `{ ${HEAD} float old = M.a > 0.75 ? 0.35 : 1.0, v = old * smoothstep(0.48, 0.80, d1.g * 0.45 + d2.g * 0.35 + 0.40 * (1.0 - M.r)); col = mix(vec3(0.640, 0.390, 0.115) * (0.72 + 0.45 * d2.b), vec3(0.300, 0.175, 0.055), 0.45 * old * d1.g); col = mix(col, vec3(0.105, 0.225, 0.170), 0.85 * v); col = mix(col, vec3(0.86, 0.60, 0.24), 0.6 * M.g); wMetal = 1.0 - v; wRough = mix(0.20 + 0.22 * d1.r * old, 0.78, v); wWet = 0.4; }`);
/** a: 1 rubber, tyres, hose; 0.5 canvas, dressed with linseed; 0 cork and kapok, in red covers. */
define('M_lodestar_rubber', { rough: 0.8, normal: 0.35, grime: 0.40 }, '', `{ ${HEAD} if (M.a > 0.75) { col = vec3(0.020, 0.020, 0.022) * (0.7 + 0.8 * d2.b); col = mix(col, vec3(0.10, 0.095, 0.085), 0.4 * smoothstep(0.6, 0.9, d1.g) * up); wRough = 0.62; } else if (M.a > 0.25) { vec2 wv = sin(vWearUv * 900.0); float near = clamp(1.0 - fwidth(vWearUv.x + vWearUv.y) * 500.0, 0.0, 1.0); col = mix(vec3(0.105, 0.112, 0.082), vec3(0.200, 0.198, 0.148), d2.b) * (0.8 + 0.4 * far.b) * (1.0 + 0.12 * wv.x * wv.y * near); col *= 1.0 - 0.35 * smoothstep(0.5, 0.85, drip.g); wRough = 0.86; } else { col = vec3(0.420, 0.085, 0.035) * (0.65 + 0.5 * d2.b); wRough = 0.8; } wMetal = 0.0; ${POOL(0.60, 0.72)} col *= 1.0 - 0.3 * damp; wRough = mix(wRough, 0.25, 0.7 * damp); wWet = damp; }`);

/** Every painted or bare piece that is no plate: rails, ladders, winches, frames. One draw, its paint looked up by masks.a. */
class WorkMaterial extends ShipMaterial {
  constructor() { super({ rough: 0.55, normal: 0.20, grime: 0.36, rust: 0.42, frost: 0, dust: 0 }, 'M_lodestar_steelwork'); this.args = []; const P = Object.values(PAINTS); this.uniforms_.uPaints = { value: P.map(([c, r]) => new Vector4(...linear(c), r)) }; this.uniforms_.uMetals = { value: P.map((p) => p[2]) }; this.pars = 'uniform vec4 uPaints[16]; uniform float uMetals[16]; flat varying int vCoat;'; this.code = `{ ${HEAD} if (vCoat == 15 || vCoat == 6 || vCoat == 10) { col = paint * (0.75 + 0.5 * d2.b); wMetal = 0.0; wRough = cp.a; } if (vCoat == 11) { col = cp.rgb; wMetal = 0.0; } else col = mix(col, col * vec3(0.62, 0.42, 0.29), 0.45 * smoothstep(0.52, 0.86, drip.g * 0.6 + d2.g * 0.4) * wall); wRough = mix(wRough, 0.24, 0.55 * up); wWet = 0.45 * up; }`; }
  clone() { return new WorkMaterial(); }
  dress(s) { flat(s); s.fragmentShader = swap(swap(s.fragmentShader, 'vec3 paint = mix(uPaint2, uPaint, step(0.5, M.a));', 'vec4 cp = uPaints[vCoat]; vec3 paint = cp.rgb;', 'paint'), 'wMetal = uBase.y;', 'wMetal = uMetals[vCoat]; wRough = clamp(wRough + cp.a - uBase.x, 0.05, 1.0);', 'metal'); super.dress(s); }
}
defineMaterial('M_lodestar_steelwork', () => new WorkMaterial());

/** Lamps (a 1, sodium), panes (a 0.75: dark, the morning in them; 0.5: somebody has left a light on), side lights (a 0.3 red, a 0.15 green). */
class LensMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0x07090b, roughness: 0.10, metalness: 0, emissive: new Color(1, 1, 1), emissiveIntensity: 1, envMapIntensity: 1.3 }); this.name = 'M_lodestar_lens'; this.userData.keepMasks = true; }
  clone() { return new LensMaterial(); }
  onBeforeCompile(s) {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying float vLens;').replace('#include <project_vertex>', '#include <project_vertex>\nvLens = masks.a;');
    s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLens;'), '#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vLens > 0.87 ? vec3(7.4, 3.9, 1.35) : vLens > 0.62 ? vec3(0.0) : vLens > 0.4 ? vec3(0.95, 0.52, 0.20) : vLens > 0.22 ? vec3(5.0, 0.16, 0.05) : vec3(0.10, 3.4, 0.9);', 'lens');
  }
  customProgramCacheKey() { return 'lodestarLens'; }
}
defineMaterial('M_lodestar_lens', () => new LensMaterial());
let signs = null;
defineMaterial('M_decal_l', () => {
  if (signs) return signs; signs = new MeshStandardMaterial({ map: sharedTexture('lodestar_signs', true), transparent: true, roughness: 0.5, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  signs.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lodeGlobals); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vShip; varying vec3 vShipAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvShip = masks.rb; vShipAt = (modelMatrix * vec4(transformed, 1.0)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nhpLampsBaked = 1.0;').replace('#include <lights_fragment_begin>', sunless('vShip.x * vShip.x'));
    const total = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;'; s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vShip; varying vec3 vShipAt; uniform vec3 uCutLamp, uCutFill;${LODE_GLSL}`), total, `{ float sky = vShip.x * vShip.x; reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * sky + diffuseColor.rgb * (uCutLamp * vShip.y * vShip.y * ${LAMP.toFixed(2)} + uCutFill + 3.2 * hpLode(vShipAt, inverseTransformDirection(normal, viewMatrix))); reflectedLight.indirectSpecular *= sky; }\n${total}`, 'signs');
  }; signs.customProgramCacheKey = () => 'lodestarSigns'; return signs;
});
