// Shared material library. Every model names its materials "M_*"; the asset loader swaps them for these.
//
// WearMaterial layers scanned rust, bare metal, grime and salt dust over a base coat, driven by per-vertex masks baked
// in Blender (attribute "masks", exported as COLOR_0):  R ambient occlusion · G edge wear · B grime · A primary/secondary paint.
// Models are UV-mapped in metres, so the same four textures work at every scale.
import './lighting.js'; // its chunks have to be in place before anything compiles
import { rimeUniforms } from './rime.js'; import { CRUST_PARS, SKY_OVER, crustUniforms } from './crust.js';
import { BufferAttribute, Color, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace, NoColorSpace, Texture, TextureLoader, Vector4, FrontSide } from 'three';

const TEX = 'assets/textures/';
const cache = new Map(); const loader = new TextureLoader(); let aniso = 8; const pending = [];
export function setMaxAnisotropy(v) { aniso = v; for (const t of cache.values()) { t.anisotropy = v; t.needsUpdate = !!t.image; } }
export function sharedTexture(name, srgb = false) {
  let t = cache.get(name); if (t) return t; if (typeof document === 'undefined') { t = new Texture(); cache.set(name, t); return t; } let done; pending.push(new Promise((r) => (done = r)));
  t = loader.load(`${TEX}${name}.webp`, () => done(), undefined, () => { console.warn('[materials] missing texture', name); done(); });
  t.flipY = false; t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.anisotropy = aniso; cache.set(name, t); return t;
}
/** Resolves when every shared texture requested so far has loaded. */
export const materialsReady = () => Promise.all(pending);

/** Uniforms shared by all wear materials; change them to restyle everything at once (e.g. storm makes things dustier). */
export const wearGlobals = { uSaltColor: { value: new Color(0.80, 0.775, 0.74) }, uDustBoost: { value: 0 }, uWet: { value: 0 }, /** 1: the ground goes down below the street here (the Cut), so what stands low is not near the salt. */ uDeep: { value: 0 }, /** uCrust, uRain 0..1: crystal on edges and undersides, rain running down everything (crust.js), with a clock. */ ...crustUniforms, /** uFrost 0..1: rime on everything (rime.js), with the wind it grew in and its texture. */ ...rimeUniforms };

const VERT_PARS = /* glsl */`
attribute vec4 masks; varying vec4 vMasks; varying vec2 vWearUv; varying vec3 vWearWorld;
`;
const FRAG_PARS = /* glsl */`
varying vec4 vMasks; varying vec2 vWearUv; varying vec3 vWearWorld;
uniform sampler2D tDetail, tMicro, tRustA, tRustNR;
uniform vec3 uPaint, uPaint2, uBare, uSaltColor; uniform vec4 uBase; // rough, metal, scale, normal strength
uniform vec4 uAge; // wear, rust, grime, dust
uniform float uDustBoost, uWet, uAoPower, uDeep, uRimeK;
${CRUST_PARS}
#ifdef WEAR_PATTERN
uniform sampler2D tPatternA, tPatternNR; uniform float uPatternScale, uPatternNormal;
#endif
float wChip, wRust, wDust, wGrime, wRough, wMetal, wAO; vec2 wN; vec3 wGlow = vec3(0.0);
`;
const MAP = /* glsl */`
{
  vec2 uv = vWearUv * uBase.z; vec4 d1 = texture2D(tDetail, uv * 0.5), d2 = texture2D(tDetail, uv * 0.13 + vec2(0.37, 0.61)); vec3 mic = texture2D(tMicro, uv).xyz; vec4 M = vMasks; M = clamp(M, 0.0, 1.0); /* at the rim of a triangle a sample may lie outside of it, and a mask then below nothing: a power of that is not a number */
  float cav = 1.0 - M.r;
  // Equalised noise: a threshold of (1-x) covers a fraction x of the surface.
  float n = clamp(mix(d1.g, d2.g, 0.35) + (d1.r - 0.5) * 0.25, 0.0, 1.0);
  float cover = uAge.x * (0.05 + 0.10 * d2.b + 0.95 * M.g); wChip = smoothstep(1.0 - cover - 0.05, 1.0 - cover + 0.05, n) * step(0.001, cover);
  float rc = uAge.y * (0.07 + 0.55 * M.g + 0.45 * M.b + 0.35 * cav + 0.30 * smoothstep(0.55, 1.0, d2.b)); float rn = clamp(mix(d1.g, d1.a, 0.35) * 0.8 + d2.r * 0.2, 0.0, 1.0); wRust = smoothstep(1.0 - rc - 0.16, 1.0 - rc + 0.10, rn) * step(0.001, rc);
  vec3 paint = mix(uPaint2, uPaint, step(0.5, M.a)); paint *= 0.86 + 0.28 * d2.b; paint = mix(paint, vec3(dot(paint, vec3(0.33))), 0.12 * d2.r); // sun fade
  vec4 rustNR = texture2D(tRustNR, uv * 0.6); vec3 rust = texture2D(tRustA, uv * 0.6).rgb * 0.95;
  wRough = clamp(uBase.x + (mic.z - 0.5) * 0.55 + (d1.b - 0.5) * 0.10, 0.04, 1.0); wMetal = uBase.y; vec3 col = paint; wAO = pow(clamp(M.r, 0.0, 1.0), uAoPower); { float o = 1.0 - wAO; wAO += 0.17 * o * o * o; } /* light bounces in corners too: baked black never means no light, and mid-tones stay put */ wN = (mic.xy * 2.0 - 1.0) * uBase.w;
  #ifdef WEAR_PATTERN
  { vec2 pu = vWearUv * uPatternScale; vec4 pnr = texture2D(tPatternNR, pu); vec3 pa = texture2D(tPatternA, pu).rgb; col *= pa * 1.7; wN += (pnr.xy * 2.0 - 1.0) * uPatternNormal; wRough = clamp(mix(wRough, pnr.z, 0.55), 0.05, 1.0); wAO *= mix(1.0, pnr.w, 0.8); }
  #endif
  vec3 bare = uBare * (0.8 + 0.4 * d1.r); col = mix(col, bare, wChip); wMetal = mix(wMetal, 0.95, wChip); wRough = mix(wRough, 0.32 + 0.25 * mic.z, wChip);
  float rk = wRust * (1.0 - 0.55 * wChip * M.g); col = mix(col, rust, rk); wMetal = mix(wMetal, 0.12, rk); wRough = mix(wRough, clamp(rustNR.z + 0.12, 0.0, 1.0), rk); wN = mix(wN, (rustNR.xy * 2.0 - 1.0) * 1.1, rk * 0.8);
  wGrime = clamp(uAge.z * (0.75 * cav + 0.65 * M.b * (0.4 + 0.6 * d1.a) + 0.22 * smoothstep(0.45, 0.95, d2.a)), 0.0, 1.0); col *= mix(vec3(1.0), vec3(0.30, 0.255, 0.21), wGrime); wRough = mix(wRough, 0.88, wGrime * 0.7); wMetal *= 1.0 - 0.5 * wGrime;
  // Salt dust settles on upward faces and cakes near the ground.
  vec3 wn = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix); float up = smoothstep(0.30, 0.95, wn.y), low = smoothstep(5.2, 0.6, vWearWorld.y) * mix(1.0, smoothstep(-9.0, -4.0, vWearWorld.y), uDeep);
  float dc = clamp((uAge.w + uDustBoost * 0.35) * (0.62 * up + 0.80 * low + 0.45 * cav * up), 0.0, 0.97); float dn = clamp(d2.b * 0.42 + d1.r * 0.26 + d1.g * 0.20 + (mic.z - 0.5) * 0.9 + 0.06, 0.0, 1.0); wDust = smoothstep(1.0 - dc - 0.10, 1.0 - dc + 0.16, dn) * step(0.01, dc);
  col = mix(col, uSaltColor * (0.86 + 0.2 * d1.r), wDust * 0.92); wRough = mix(wRough, 0.93, wDust); wMetal *= 1.0 - wDust; wN *= 1.0 - 0.55 * wDust;
  wRough = mix(wRough, wRough * 0.35, uWet * up);
  // Rime grows over all of that, never on anything that glows.
  if (uFrost > 0.0 && uRimeK > 0.0) { vec2 b; float rr, r = hpRime(wn, vWearUv, M.r, M.g, uRimeK, b, rr); col = mix(col, hpRimeColor(vWearUv), r * 0.95); wRough = mix(wRough, rr, r); wMetal *= 1.0 - r; wN = mix(wN * (1.0 - 0.7 * r), b, r); }
  // Part ten: crystal where current has been, and rain over all of it.
  if (uCrust > 0.0 && uRimeK > 0.0) { vec2 b; float deep, c = hpCrust(wn, vWearUv, M.r, M.g, uRimeK, b, deep); if (c > 0.0) { col = mix(col, hpCrustColor(deep), c * 0.95); wRough = mix(wRough, 0.16, c); wMetal *= 1.0 - c; wN = mix(wN, b, c); wGlow = hpCrustGlow(deep) * c; } }
  if (uRain > 0.0) { float sky = ${SKY_OVER('vWearWorld')}; hpWet(wn, vWearWorld, vWearUv, sky, col, wRough, wMetal, wN); }
  diffuseColor.rgb = col;
}
`;
const EMIT = 'if (uCrust > 0.0) totalEmissiveRadiance += wGlow;';
const NORMAL = /* glsl */`
{
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vWearUv), st1 = dFdy(vWearUv); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
  vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y; float det = max(dot(T, T), dot(B, B)); float sc = det == 0.0 ? 0.0 : inversesqrt(det);
  normal = normalize(normal + (T * sc) * wN.x - (B * sc) * wN.y); // v runs down (glTF), normal maps are Y-up
}
`;

export class WearMaterial extends MeshStandardMaterial {
  /** p: {paint, paint2, rough, metal, scale, normal, wear, rust, grime, dust, bare, ao, pattern, patternScale, patternNormal, emissive, emissiveIntensity, side, frost} (frost: how much rime it takes, 1; 0 for what is warm or has to stay legible) */
  constructor(p = {}) {
    super({ color: 0xffffff, roughness: 1, metalness: 1, side: p.side ?? FrontSide }); this.isWearMaterial = true; this.wear = p;
    const c = (v, d) => new Color(v ?? d);
    this.uniforms_ = {
      tDetail: { value: sharedTexture('wear_detail') }, tMicro: { value: sharedTexture('micro_nr') }, tRustA: { value: sharedTexture('rust_a', true) }, tRustNR: { value: sharedTexture('rust_nr') },
      uPaint: { value: c(p.paint, 0x888888) }, uPaint2: { value: c(p.paint2 ?? p.paint, 0x888888) }, uBare: { value: c(p.bare, 0x9a9892) },
      uBase: { value: new Vector4(p.rough ?? 0.5, p.metal ?? 0, p.scale ?? 1, p.normal ?? 0.35) }, uAge: { value: new Vector4(p.wear ?? 0.6, p.rust ?? 0.35, p.grime ?? 0.6, p.dust ?? 0.35) }, uAoPower: { value: p.ao ?? 1.2 }, uRimeK: { value: p.emissive ? 0 : p.frost ?? 1 }, ...wearGlobals,
    };
    if (p.pattern) { this.defines = { ...this.defines, WEAR_PATTERN: '' }; Object.assign(this.uniforms_, { tPatternA: { value: sharedTexture(p.pattern + '_a', true) }, tPatternNR: { value: sharedTexture(p.pattern + '_nr') }, uPatternScale: { value: p.patternScale ?? 0.5 }, uPatternNormal: { value: p.patternNormal ?? 1 } }); }
    if (p.emissive) { this.emissive.set(p.emissive); this.emissiveIntensity = p.emissiveIntensity ?? 1; }
  }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.uniforms_);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <project_vertex>', `#include <project_vertex>
      vMasks = masks; vWearUv = uv; { vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
      wp = batchingMatrix * wp;
      #endif
      #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
      #endif
      vWearWorld = (modelMatrix * wp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = wRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = wMetal;')
      .replace('#include <normal_fragment_maps>', NORMAL).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${EMIT}`).replace('#include <aomap_fragment>', `
      reflectedLight.indirectDiffuse *= wAO; reflectedLight.directDiffuse *= mix(1.0, wAO, 0.25);
      #if defined( USE_ENVMAP ) && defined( STANDARD )
      { float dNV = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectSpecular *= saturate(pow(dNV + wAO, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + wAO); }
      #endif`);
  }
  customProgramCacheKey() { return 'wear' + (this.wear.pattern ? 'P' : ''); }
  /** Independent copy with changed parameters. */
  variant(over) { return new WearMaterial({ ...this.wear, ...over }); }
  clone() { return new WearMaterial(this.wear); }
}

// ── Palette. Linear-ish hex values chosen to sit well under a warm low sun on white salt.
const W = (p) => () => new WearMaterial(p);
const glow = (color, k = 6) => () => { const m = new MeshStandardMaterial({ color: 0x050505, roughness: 0.4, metalness: 0, emissive: new Color(color), emissiveIntensity: k }); m.userData.glow = k; return m; };
const DEFS = {
  M_paint_white: W({ paint: 0xc9c4b8, rough: 0.52, wear: 0.62, rust: 0.42, grime: 0.75, dust: 0.35 }),
  M_paint_grey: W({ paint: 0x6d6f6e, rough: 0.55, wear: 0.55, rust: 0.38, grime: 0.65, dust: 0.4 }),
  M_paint_dark: W({ paint: 0x23272a, rough: 0.5, wear: 0.6, rust: 0.3, grime: 0.5, dust: 0.4 }),
  M_paint_orange: W({ paint: 0xc4500f, paint2: 0x23272a, rough: 0.46, wear: 0.66, rust: 0.4, grime: 0.65, dust: 0.35 }),
  M_paint_yellow: W({ paint: 0xd09a12, paint2: 0x1b1d1f, rough: 0.46, wear: 0.7, rust: 0.4, grime: 0.65, dust: 0.3 }),
  M_paint_red: W({ paint: 0x7d1f16, rough: 0.5, wear: 0.6, rust: 0.5, grime: 0.65, dust: 0.35 }),
  M_paint_teal: W({ paint: 0x2f5d5c, rough: 0.52, wear: 0.62, rust: 0.45, grime: 0.65, dust: 0.35 }),
  M_paint_blue: W({ paint: 0x243f5e, rough: 0.5, wear: 0.6, rust: 0.4, grime: 0.6, dust: 0.35 }),
  M_paint_green: W({ paint: 0x3d4a35, rough: 0.56, wear: 0.6, rust: 0.35, grime: 0.65, dust: 0.35 }),
  M_container: W({ paint: 0x8a8d8c, pattern: null, rough: 0.55, wear: 0.6, rust: 0.55, grime: 0.7, dust: 0.35 }),
  M_armor: W({ paint: 0x3a3f42, rough: 0.42, metal: 0.55, wear: 0.7, rust: 0.12, grime: 0.55, dust: 0.3, bare: 0xb0aca4 }),
  M_steel: W({ paint: 0x8d8a84, rough: 0.42, metal: 0.95, wear: 0.35, rust: 0.28, grime: 0.6, dust: 0.25 }),
  M_steel_dark: W({ paint: 0x3b3a38, rough: 0.46, metal: 0.9, wear: 0.6, rust: 0.18, grime: 0.55, dust: 0.25 }),
  M_steel_clean: W({ paint: 0xc4c2bd, rough: 0.16, metal: 1, wear: 0.1, rust: 0, grime: 0.18, dust: 0.05, normal: 0.12 }),
  M_rust: W({ paint: 0x6b4a36, rough: 0.8, metal: 0.3, wear: 0.25, rust: 1.35, grime: 0.6, dust: 0.3 }),
  M_brass: W({ paint: 0xb48a43, rough: 0.3, metal: 1, wear: 0.2, rust: 0.05, grime: 0.5, dust: 0.05 }),
  M_copper: W({ paint: 0xa8623c, rough: 0.36, metal: 1, wear: 0.2, rust: 0.05, grime: 0.6, dust: 0.1 }),
  M_tread: W({ paint: 0x7a7872, rough: 0.55, metal: 0.8, wear: 0.3, rust: 0.32, grime: 0.6, dust: 0.5, pattern: 'tread', patternScale: 0.55, patternNormal: 1.0 }),
  M_walkway: W({ paint: 0x8a867e, rough: 0.6, metal: 0.7, wear: 0.3, rust: 0.45, grime: 0.6, dust: 0.45, pattern: 'walkway', patternScale: 0.9, patternNormal: 1.0 }),
  M_rubber: W({ paint: 0x17181a, rough: 0.86, metal: 0, wear: 0, rust: 0, grime: 0.35, dust: 0.75, normal: 0.6 }),
  M_plastic: W({ paint: 0x1d1f22, rough: 0.55, metal: 0, wear: 0, rust: 0, grime: 0.35, dust: 0.12, normal: 0.25 }),
  M_fabric: W({ paint: 0x4a463c, rough: 0.95, metal: 0, wear: 0, rust: 0, grime: 0.5, dust: 0.45, normal: 0.8 }),
  M_salt: W({ paint: 0xd8d2c8, rough: 0.92, metal: 0, wear: 0, rust: 0, grime: 0.12, dust: 0.3, normal: 1.1 }),
  // Weapons: finer texture scale, very little dust.
  M_gun_metal: W({ paint: 0x2b2d30, rough: 0.36, metal: 0.92, scale: 3.2, wear: 0.62, rust: 0.02, grime: 0.4, dust: 0.04, normal: 0.12, bare: 0xb9b6b0 }),
  M_gun_polymer: W({ paint: 0x1c1e20, rough: 0.62, metal: 0, scale: 4, wear: 0.12, rust: 0, grime: 0.3, dust: 0.06, normal: 0.22, bare: 0x4a4a4a }),
  M_gun_paint: W({ paint: 0xb9b2a2, paint2: 0xc4500f, rough: 0.48, metal: 0.05, scale: 3, wear: 0.6, rust: 0.03, grime: 0.5, dust: 0.05, normal: 0.12 }),
  M_glove: W({ paint: 0x2a2825, rough: 0.82, metal: 0, scale: 5, wear: 0.1, rust: 0, grime: 0.4, dust: 0.12, normal: 0.8, bare: 0x6a6258 }),
  M_glass: () => new MeshPhysicalMaterial({ color: 0x0b1216, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 }),
  M_lens: () => new MeshPhysicalMaterial({ color: 0x05080a, roughness: 0.03, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8 }),
  M_glow_red: glow(0xff1c08, 9), M_glow_orange: glow(0xff5a0c, 8), M_glow_amber: glow(0xffa020, 7), M_glow_cyan: glow(0x38d8ff, 6), M_glow_white: glow(0xfff0da, 7), M_glow_green: glow(0x4bff6a, 5),
  M_dark: () => new MeshBasicMaterial({ color: 0x020202 }),
};
let decal = null;
DEFS.M_decal = () => (decal ??= Object.assign(new MeshStandardMaterial({ map: sharedTexture('decals', true), transparent: true, roughness: 0.62, metalness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { name: 'M_decal' }));

const lib = new Map(); const warned = new Set();
/** Shared instance by name. Unknown names fall back to M_paint_grey with a warning. */
export function getMaterial(name) {
  let m = lib.get(name); if (m) return m; const f = DEFS[name]; if (!f) { if (!warned.has(name)) { warned.add(name); console.warn('[materials] unknown material', name); } return getMaterial('M_paint_grey'); }
  m = f(); m.name = name; lib.set(name, m); return m;
}
/** Add or replace a library entry before models that use it are loaded. def is WearMaterial params or a factory. */
export function defineMaterial(name, def) { DEFS[name] = typeof def === 'function' ? def : W(def); lib.delete(name); }
export const materialNames = () => Object.keys(DEFS);

/** Swap "M_*" materials on a loaded model for library ones and move COLOR_0 into the "masks" attribute. */
export function applyMaterials(root) {
  root.traverse((o) => {
    if (!o.isMesh) return; const g = o.geometry;
    if (!g.attributes.masks) { if (g.attributes.color) { g.setAttribute('masks', g.attributes.color); g.deleteAttribute('color'); } }
    const swap = (m) => (m?.name?.startsWith('M_') ? getMaterial(m.name.replace(/\.\d+$/, '')) : m); o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    if ([].concat(o.material).some((m) => m.isWearMaterial)) ensureWearAttributes(g);
    if (!o.name.startsWith('NS_')) { o.castShadow = !([].concat(o.material)[0]?.transparent); o.receiveShadow = true; }
  });
  return root;
}
/** Give plain three.js geometry the attributes WearMaterial needs. */
export function ensureWearAttributes(g) {
  const n = g.attributes.position.count;
  if (!g.attributes.masks || g.attributes.masks.itemSize !== 4) { const src = g.attributes.masks, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = src ? src.getX(i) : 1; a[i * 4 + 1] = src ? src.getY(i) : 0; a[i * 4 + 2] = src ? src.getZ(i) : 0; a[i * 4 + 3] = 1; } g.setAttribute('masks', new BufferAttribute(a, 4)); }
  if (!g.attributes.uv) boxUV(g); return g;
}
/** Box-project UVs in metres for ad-hoc geometry (non-indexed faces look best). v runs down, like glTF. */
export function boxUV(g, scale = 1) { const p = g.attributes.position, nn = g.attributes.normal ?? (g.computeVertexNormals(), g.attributes.normal), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i)); let u, v; if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = -p.getZ(i) * Math.sign(nn.getX(i) || 1); v = -p.getY(i); } else { u = p.getX(i) * Math.sign(nn.getZ(i) || 1); v = -p.getY(i); } uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale; } g.setAttribute('uv', new BufferAttribute(uv, 2)); return g; }
