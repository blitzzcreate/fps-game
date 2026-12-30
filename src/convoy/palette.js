// Collapses the many plain painted and metal materials of a vehicle into one material per surface class.
// Each vertex carries a palette index in masks.w; the shader fetches paint, roughness, wear and so on from a small table.
// A car drops from a dozen draws (times shadow cascades) to a handful, and authors can use as many colours as they like.
import { BufferAttribute, Color, DataTexture, FloatType, MeshBasicMaterial, NearestFilter, RGBAFormat } from 'three';
import { WearMaterial, ensureWearAttributes, wearGlobals } from '../render/materials.js';
import { surfaceOfMaterial } from '../core/geometry.js'; import { injectLampLight } from './lamplight.js'; import { injectRoomLight } from './officemat.js'; import { injectPitLight } from './pitmat.js'; import { injectShipLight } from './shipmat.js';

/** Slots of the paint table. The index travels in one byte. The three trains together use about 130. */ const MAX = 255, /** Paint, bare metal, age, then scale and light, then how much rime it takes. */ ROWS = 5, data = new Float32Array(MAX * ROWS * 4), index = new Map();
const table = new DataTexture(data, MAX, ROWS, RGBAFormat, FloatType); table.minFilter = table.magFilter = NearestFilter; table.needsUpdate = true;
const glowData = new Float32Array(32 * 4), glowIndex = new Map();
const glowTable = new DataTexture(glowData, 32, 1, RGBAFormat, FloatType); glowTable.minFilter = glowTable.magFilter = NearestFilter; glowTable.needsUpdate = true;

const _c = new Color(); const put = (i, row, r, g, b, a) => { const o = (row * MAX + i) * 4; data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = a; };
function entry(m, second) {
  const key = m.name + (second ? '|2' : ''); let i = index.get(key); if (i !== undefined) return i; i = index.size; if (i >= MAX) { console.warn('[convoy] palette full'); return 0; } index.set(key, i);
  const p = m.wear ?? { paint: 0x020202, rough: 1, wear: 0, rust: 0, grime: 0, dust: 0 }; _c.set((second ? p.paint2 : null) ?? p.paint ?? 0x888888); put(i, 0, _c.r, _c.g, _c.b, p.rough ?? 0.5); _c.set(p.bare ?? 0x9a9892); put(i, 1, _c.r, _c.g, _c.b, p.metal ?? 0);
  put(i, 2, p.wear ?? 0.6, p.rust ?? 0.35, p.grime ?? 0.6, p.dust ?? 0.35); put(i, 3, p.scale ?? 1, p.normal ?? 0.35, p.lit ? 1 : 0, typeof p.room === 'number' ? p.room : p.room ? 1 : 0); put(i, 4, p.emissive ? 0 : p.frost ?? 1, 0, 0, 0); table.needsUpdate = true; return i;
}
function glowEntry(m) { let i = glowIndex.get(m.name); if (i !== undefined) return i; i = glowIndex.size; glowIndex.set(m.name, i); const k = m.emissiveIntensity ?? 1; glowData.set([m.emissive.r * k, m.emissive.g * k, m.emissive.b * k, 1], i * 4); glowTable.needsUpdate = true; return i; }

const NAMES = ['uPaint', 'uPaint2', 'uBare', 'uBase', 'uAge', 'uRimeK'];
/** Turn the per-material uniforms of WearMaterial into globals filled from the table, whatever the rest of its shader does with them. */
export function injectPalette(s) {
  s.uniforms.tPal = { value: table }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying int vPal;').replace('#include <project_vertex>', '#include <project_vertex>\nvPal = int(masks.a * 255.0 + 0.5);');
  s.fragmentShader = s.fragmentShader.replace(/uniform\s+(float|vec2|vec3|vec4)\s+([^;]+);/g, (m, type, list) => { const keep = list.split(',').map((x) => x.trim()).filter((n) => !NAMES.includes(n)); return keep.length ? `uniform ${type} ${keep.join(', ')};` : ''; })
    .replace('#include <common>', '#include <common>\nuniform highp sampler2D tPal; flat varying int vPal; vec3 uPaint, uPaint2, uBare; vec4 uBase, uAge; float uLit, uRoom, uRimeK;')
    .replace('void main() {', `void main() {
      { vec4 p0 = texelFetch(tPal, ivec2(vPal, 0), 0), p1 = texelFetch(tPal, ivec2(vPal, 1), 0), p3 = texelFetch(tPal, ivec2(vPal, 3), 0);
        uPaint = p0.rgb; uPaint2 = p0.rgb; uBare = p1.rgb; uBase = vec4(p0.a, p1.a, p3.x, p3.y); uLit = p3.z; uRoom = p3.w; uAge = texelFetch(tPal, ivec2(vPal, 2), 0); uRimeK = texelFetch(tPal, ivec2(vPal, 4), 0).x; }`); injectLampLight(s, 'uLit'); injectRoomLight(s, '(uRoom > 0.5 && uRoom < 1.5 ? 1.0 : 0.0)'); injectPitLight(s, '(uRoom > 1.5 && uRoom < 2.5 ? 1.0 : 0.0)'); injectShipLight(s, '(uRoom > 2.5 ? 1.0 : 0.0)');
}
export class PaletteMaterial extends WearMaterial {
  constructor(name) { super({}); this.name = name; this.isPalette = true; }
  onBeforeCompile(s) { super.onBeforeCompile(s); injectPalette(s); }
  customProgramCacheKey() { return 'wearPal'; }
  clone() { return new PaletteMaterial(this.name); }
}
class GlowMaterial extends MeshBasicMaterial {
  constructor() { super({ color: 0xffffff }); this.name = 'M_pal_glow'; }
  onBeforeCompile(s) {
    s.uniforms.tGlow = { value: glowTable }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; flat varying int vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = int(masks.w * 255.0 + 0.5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2D tGlow; flat varying int vGlow;').replace('#include <map_fragment>', 'diffuseColor.rgb = texelFetch(tGlow, ivec2(vGlow, 0), 0).rgb;');
  }
  customProgramCacheKey() { return 'convoyGlow'; }
}
const mats = {}; const NAME = { metal: 'M_pal_metal', armor: 'M_pal_armor', rubber: 'M_pal_rubber', salt: 'M_pal_salt' };
export const paletteMaterial = (cls) => (mats[cls] ??= cls === 'glow' ? new GlowMaterial() : new PaletteMaterial(NAME[cls]));
/** Which palette material a library material folds into, or null to leave it alone (patterns, glass, decals, props). */
function classOf(m) {
  if (!m || m.transparent || Array.isArray(m) || m.isPalette) return null; if (m.userData.glow) return 'glow'; if (m.name === 'M_dark') return 'metal';
  if (!m.isWearMaterial || m.wear.pattern || m.constructor !== WearMaterial) return null; const s = surfaceOfMaterial(m.name); return NAME[s] ? s : null;
}
/** Swap materials under root and write palette indices. Call before mergeStatic / toSkinned. */
export function palettize(root) {
  root.traverse((o) => {
    if (!o.isMesh) return; const m = o.material, c = classOf(m); if (!c) return; let g = o.geometry; if (g.userData.palette === m.name) { o.material = paletteMaterial(c); return; } if (g.userData.palette) g = o.geometry = g.clone();
    ensureWearAttributes(g); const src = g.attributes.masks, n = src.count, a = new Uint8Array(n * 4), i1 = c === 'glow' ? glowEntry(m) : entry(m, false), i2 = c === 'glow' ? i1 : m.wear?.paint2 !== undefined ? entry(m, true) : i1;
    for (let i = 0; i < n; i++) { a[i * 4] = Math.round(src.getX(i) * 255); a[i * 4 + 1] = Math.round(src.getY(i) * 255); a[i * 4 + 2] = Math.round(src.getZ(i) * 255); a[i * 4 + 3] = src.getW(i) < 0.5 ? i2 : i1; }
    g.setAttribute('masks', new BufferAttribute(a, 4, true)); g.userData.palette = m.name; o.material = paletteMaterial(c); if (c === 'glow') o.castShadow = false;
  }); return root;
}
/** Palette index (0..1, for masks.w) of a library material, for geometry made at runtime. */
export const paletteSlot = (m) => entry(m, false) / 255;
export { wearGlobals };
