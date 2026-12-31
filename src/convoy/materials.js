// Paint and surfaces used only by the vehicles. Imported by index.js and, by itself, by the model viewer.
import { Color, DoubleSide, MeshStandardMaterial } from 'three'; import { WearMaterial, defineMaterial, sharedTexture, wearGlobals } from '../render/materials.js'; import { BrickMaterial, LitWearMaterial, SlagMaterial, litDecal, litStandard } from './lamplight.js';

// Freight container liveries: sun-bleached, scraped, streaked.
defineMaterial('M_box_oxide', { paint: 0x7c3a22, rough: 0.58, wear: 0.62, rust: 0.62, grime: 0.7, dust: 0.36 });
defineMaterial('M_box_blue', { paint: 0x2f5169, rough: 0.56, wear: 0.6, rust: 0.55, grime: 0.68, dust: 0.36 });
defineMaterial('M_box_sand', { paint: 0xa8916a, rough: 0.6, wear: 0.6, rust: 0.55, grime: 0.72, dust: 0.38 });
defineMaterial('M_box_green', { paint: 0x4a5c49, rough: 0.58, wear: 0.6, rust: 0.55, grime: 0.7, dust: 0.36 });
defineMaterial('M_box_white', { paint: 0xb9b6ac, rough: 0.55, wear: 0.62, rust: 0.6, grime: 0.8, dust: 0.34 });
defineMaterial('M_box_orange', { paint: 0xa9491a, rough: 0.55, wear: 0.62, rust: 0.55, grime: 0.68, dust: 0.36 });
// Crawler links: polished by the salt on the outside, caked in the corners.
defineMaterial('M_track', { paint: 0x4a4742, rough: 0.44, metal: 0.9, wear: 0.75, rust: 0.3, grime: 0.7, dust: 0.55, bare: 0x9c978d });
// Galvanised pipework and lagging for the refinery.
defineMaterial('M_galv', { paint: 0x9aa09f, rough: 0.5, metal: 0.72, wear: 0.3, rust: 0.34, grime: 0.6, dust: 0.3 });
defineMaterial('M_lagging', { paint: 0xb5ac98, rough: 0.72, metal: 0.25, wear: 0.4, rust: 0.42, grime: 0.8, dust: 0.36, normal: 0.7 });

// Scanned clutter: one atlas for every prop (tools/blender/convoy/props.mjs), dusted with the same salt as the painted parts.
class PropMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0xffffff, roughness: 1, metalness: 1, map: sharedTexture('props/clutter_a', true) }); this.isPropMaterial = true; this.uniforms_ = { tNRM: { value: sharedTexture('props/clutter_nrm') }, tDetail: { value: sharedTexture('wear_detail') }, uSaltColor: wearGlobals.uSaltColor, uDustBoost: wearGlobals.uDustBoost }; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.uniforms_); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPropPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPropPos = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNRM, tDetail; uniform vec3 uSaltColor; uniform float uDustBoost; varying vec3 vPropPos; vec4 pNrm; float pDust;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { pNrm = texture2D(tNRM, vMapUv); vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float up = smoothstep(0.35, 0.95, wn.y); vec4 d = texture2D(tDetail, vPropPos.xz * 0.45 + vPropPos.y * 0.21); float n = d.b * 0.45 + d.r * 0.3 + d.g * 0.25;
          float dc = clamp((0.34 + uDustBoost * 0.35) * up + 0.05, 0.0, 0.95); pDust = smoothstep(1.0 - dc - 0.10, 1.0 - dc + 0.16, n); diffuseColor.rgb = mix(diffuseColor.rgb, uSaltColor * (0.86 + 0.2 * d.r), pDust * 0.9); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(pNrm.b, 0.93, pDust);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp((1.0 - pNrm.a) / 0.75, 0.0, 1.0) * (1.0 - pDust);')
      .replace('#include <normal_fragment_maps>', `{ vec2 nx = (pNrm.xy * 2.0 - 1.0) * (1.0 - 0.6 * pDust); vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vMapUv), st1 = dFdy(vMapUv); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y; float det = max(dot(T, T), dot(B, B)), sc = det == 0.0 ? 0.0 : inversesqrt(det); normal = normalize(normal + (T * sc) * nx.x - (B * sc) * nx.y); }`);
  }
  customProgramCacheKey() { return 'convoyProp'; }
}
defineMaterial('M_props', () => new PropMaterial()); defineMaterial('M_props_v', () => litStandard(new PropMaterial(), 'convoyPropLit'));
// Tarpaulins: sun-bleached canvas, stiff with salt.
defineMaterial('M_canvas', { paint: 0x857b5f, rough: 0.94, wear: 0.02, rust: 0.12, grime: 0.85, dust: 0.5, normal: 0.9, scale: 1.6 });
defineMaterial('M_canvas_orange', { paint: 0xb0531f, rough: 0.92, wear: 0.02, rust: 0.1, grime: 0.8, dust: 0.5, normal: 0.9, scale: 1.6 });

// ── The Vesper: soot, oxide and heat. `lit` marks materials whose grime mask holds baked lamp light (lamplight.js). Ash settles on them instead of salt.
const V = (name, p) => defineMaterial(`M_v_${name}`, { lit: 1, wear: 0.5, rust: 0.5, grime: 0.55, dust: 0.22, ...p });
V('dial', { paint: 0xcfc4a4, rough: 0.5, wear: 0.05, rust: 0.05, grime: 0.6, dust: 0.05 }); V('lever', { paint: 0xc01808, rough: 0.36, wear: 0.35, rust: 0.05, grime: 0.3, dust: 0.05 }); V('soot', { paint: 0x35302d, rough: 0.66 }); V('dark', { paint: 0x26231f, rough: 0.58, wear: 0.62 }); V('grey', { paint: 0x4d4843, rough: 0.6 }); V('slate', { paint: 0x38403f, rough: 0.55 }); V('olive', { paint: 0x4a4636, rough: 0.6 });
V('oxide', { paint: 0x4f271c, rough: 0.62, rust: 0.62, bare: 0x6f6862 }); V('oxide2', { paint: 0x6b3018, rough: 0.55, rust: 0.6 }); V('red', { paint: 0x5e1a12, rough: 0.52 }); V('ochre', { paint: 0xa87418, rough: 0.52, wear: 0.78, rust: 0.66 }); V('armor', { paint: 0x3f3f40, rough: 0.44, metal: 0.55, wear: 0.7, rust: 0.2, bare: 0xb0aca4 });
V('steel', { paint: 0x827d76, rough: 0.42, metal: 0.92, wear: 0.35, rust: 0.42 }); V('bright', { paint: 0xbab7b0, rough: 0.2, metal: 1, wear: 0.1, rust: 0.04, grime: 0.3, dust: 0.05, normal: 0.14 }); V('scale', { paint: 0x3a3430, rough: 0.62, metal: 0.6, wear: 0.42, rust: 0.5, bare: 0x8a7f76, normal: 0.7 });
V('ingot', { paint: 0x5d5853, rough: 0.55, metal: 0.8, wear: 0.4, rust: 0.45, normal: 0.6 }); V('plate', { paint: 0x5a544d, rough: 0.55, metal: 0.55, wear: 0.4, rust: 0.6, grime: 0.8 });
V('blued', { paint: 0x33373f, rough: 0.34, metal: 0.92, wear: 0.72, rust: 0.24, bare: 0xb08a52, grime: 0.4 }); V('rust', { paint: 0x5c3726, rough: 0.82, metal: 0.3, wear: 0.25, rust: 1.3 }); V('pipe', { paint: 0x6b6a66, rough: 0.52, metal: 0.7, wear: 0.35, rust: 0.55 }); V('lagging', { paint: 0x80735e, rough: 0.8, metal: 0.1, rust: 0.4, grime: 0.9 });
V('brass', { paint: 0x9a7436, rough: 0.36, metal: 1, wear: 0.25, rust: 0.1 }); V('rubber', { paint: 0x17171a, rough: 0.88, wear: 0, rust: 0, dust: 0.4 }); V('canvas', { paint: 0x4f4636, rough: 0.95, wear: 0.02, rust: 0.12, grime: 0.9, normal: 0.9, scale: 1.6 }); V('track', { paint: 0x3b3836, rough: 0.46, metal: 0.9, wear: 0.75, rust: 0.35, dust: 0.4, bare: 0x8c867e }); V('ash', { paint: 0x3b3734, rough: 0.96, wear: 0, rust: 0.1, grime: 0.4, dust: 0.5, normal: 1.2 });
defineMaterial('M_v_tread', () => new LitWearMaterial({ paint: 0x655f59, rough: 0.55, metal: 0.8, wear: 0.34, rust: 0.42, grime: 0.6, dust: 0.3, pattern: 'tread', patternScale: 0.55, patternNormal: 1.0 }));
defineMaterial('M_v_walkway', () => new LitWearMaterial({ paint: 0x6d665d, rough: 0.6, metal: 0.7, wear: 0.34, rust: 0.55, grime: 0.6, dust: 0.3, pattern: 'walkway', patternScale: 0.9, patternNormal: 1.0 }));
defineMaterial('M_v_brick', () => new BrickMaterial({ paint: 0xa0603a, rough: 0.92, metal: 0, wear: 0.05, rust: 0.12, grime: 0.7, dust: 0.1, normal: 0.8 }));
defineMaterial('M_decal_v', litDecal); defineMaterial('M_slag', () => new SlagMaterial()); defineMaterial('M_fire', () => new SlagMaterial(true));
const hot = (color, k) => () => { const m = new MeshStandardMaterial({ color: 0x050505, roughness: 0.6, emissive: new Color(color), emissiveIntensity: k }); m.userData.glow = k; return m; };
defineMaterial('M_glow_sodium', hot(0xffa040, 8)); defineMaterial('M_glow_hot', hot(0xff3405, 1.1));

// ── The Terminus: the company at home. Painted and looked after, so little dust and rust; everything stands near the ground, where the shared paints would cake.
const Y = (name, p) => defineMaterial(`M_y_${name}`, { rough: 0.5, wear: 0.42, rust: 0.24, grime: 0.55, dust: 0.1, ...p }), YT = '../models/convoy/yard_';
Y('cream', { paint: 0xc2b797 }); Y('white', { paint: 0xc9c7bd, rough: 0.6, wear: 0.5 }); Y('grey', { paint: 0x74787a }); Y('dark', { paint: 0x1e2324, wear: 0.4 }); Y('yellow', { paint: 0xd39a14, wear: 0.5 }); Y('orange', { paint: 0xb9500f }); Y('red', { paint: 0x8f1d12 }); Y('lever', { paint: 0xb81408, rough: 0.34, wear: 0.3, rust: 0.04, grime: 0.3 }); Y('green', { paint: 0x23463a, rough: 0.46, bare: 0x8c8f8a }); Y('blue', { paint: 0x213f63 }); Y('oxide', { paint: 0x5f2a1b, rough: 0.62, rust: 0.4 }); Y('sand', { paint: 0x9a8560 });
Y('armor', { paint: 0x3c4245, rough: 0.42, metal: 0.5, bare: 0xb0aca4 }); Y('steel', { paint: 0x8d8a84, rough: 0.42, metal: 0.95 }); Y('iron', { paint: 0x2f2d2b, rough: 0.55, metal: 0.75, wear: 0.3, rust: 0.42, bare: 0x86827a }); Y('bright', { paint: 0xc4c2bd, rough: 0.2, metal: 1, wear: 0.1, rust: 0, grime: 0.2, dust: 0.02, normal: 0.12 }); Y('galv', { paint: 0x969c9c, rough: 0.5, metal: 0.72, wear: 0.2 }); Y('rust', { paint: 0x5f4030, rough: 0.8, metal: 0.3, rust: 1.1 }); Y('brass', { paint: 0xb48a43, rough: 0.3, metal: 1, wear: 0.15, rust: 0.02, dust: 0.02 });
Y('rail', { paint: 0x4a3a30, rough: 0.7, metal: 0.45, wear: 0.12, rust: 0.95, bare: 0x8b857c }); Y('railtop', { paint: 0xb9b8b4, rough: 0.24, metal: 1, wear: 0.05, rust: 0.05, grime: 0.12, dust: 0, normal: 0.1 }); Y('rubber', { paint: 0x18191b, rough: 0.85, wear: 0, rust: 0, normal: 0.6 }); Y('flap', { paint: 0x26241f, rough: 0.62, wear: 0.05, rust: 0, grime: 0.7, dust: 0.22, normal: 0.5 }); Y('soot', { paint: 0x141311, rough: 0.9, wear: 0, rust: 0.1 }); Y('canvas', { paint: 0x6f694f, rough: 0.94, wear: 0.02, rust: 0.08, grime: 0.8, normal: 0.9, scale: 1.6 }); Y('ceramic', { paint: 0x5a2a18, rough: 0.16, wear: 0.02, rust: 0, grime: 0.35, dust: 0.05, normal: 0.05 }); Y('stone', { paint: 0x6a665f, rough: 0.9, wear: 0, rust: 0.06, grime: 0.3, dust: 0.06, normal: 0.9 }); Y('sandheap', { paint: 0xa98a5c, rough: 0.97, wear: 0, rust: 0, grime: 0.15, dust: 0, normal: 1.2 });
defineMaterial('M_y_tread', { paint: 0x74746f, rough: 0.55, metal: 0.8, wear: 0.3, rust: 0.24, grime: 0.6, dust: 0.1, pattern: 'tread', patternScale: 0.55, patternNormal: 1 }); defineMaterial('M_y_walkway', { paint: 0x7d7d78, rough: 0.6, metal: 0.7, wear: 0.3, rust: 0.3, grime: 0.6, dust: 0.08, pattern: 'walkway', patternScale: 0.9, patternNormal: 1 });
defineMaterial('M_y_concrete', { paint: 0xa19d93, rough: 0.86, wear: 0, rust: 0.06, grime: 0.68, dust: 0.12, normal: 0.3, pattern: YT + 'concrete', patternScale: 0.42, patternNormal: 0.9 });
defineMaterial('M_y_wood', { paint: 0x4a3c30, paint2: 0x8a765a, rough: 0.84, wear: 0, rust: 0.02, grime: 0.7, dust: 0.1, normal: 0.2, pattern: YT + 'wood', patternScale: 0.8, patternNormal: 1.1 });
/** Sheeting seen from both sides, so it stays out of the palette. */
class SheetMaterial extends WearMaterial { clone() { return new SheetMaterial(this.wear); } }
defineMaterial('M_y_roof', () => new SheetMaterial({ side: DoubleSide, paint: 0x5d6462, rough: 0.56, metal: 0.35, wear: 0.3, rust: 0.5, grime: 0.7, dust: 0.1 }));
/** Ballast, trodden down to cinders where people walk (masks.g) and black with oil where wagons drip (masks.b). */
class BallastMaterial extends WearMaterial {
  constructor() { super({ paint: 0x9c968c, rough: 0.9, wear: 0, rust: 0, grime: 0, dust: 0, normal: 0.1, pattern: YT + 'ballast', patternScale: 1 / 1.5, patternNormal: 1.15 }); this.name = 'M_y_ballast'; this.userData.keepMasks = true; Object.assign(this.uniforms_, { tCinderA: { value: sharedTexture(YT + 'cinder_a', true) }, tCinderNR: { value: sharedTexture(YT + 'cinder_nr') } }); }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tCinderA, tCinderNR;').replace('// Salt dust settles', `{
      vec2 gu = vWearUv; vec4 cn = texture2D(tCinderNR, gu * 0.55); vec3 ca = texture2D(tCinderA, gu * 0.55).rgb * uPaint * vec3(0.80, 0.74, 0.68) * 1.25, far = texture2D(tDetail, gu * 0.031).rgb;
      float ht = wAO / max(pow(clamp(M.r, 0.0, 1.0), uAoPower), 0.05), k = smoothstep(-0.16, 0.16, M.g * 1.5 - 0.42 - (ht - 0.55) * 0.55 + (d2.r - 0.5) * 0.35);
      col = mix(col, ca, k); wN = mix(wN, (cn.xy * 2.0 - 1.0) * 0.8, k); wRough = mix(wRough, cn.z, k); wAO = mix(wAO, pow(clamp(M.r, 0.0, 1.0), uAoPower) * cn.w, k);
      col *= 0.80 + 0.42 * far.b; col = mix(col, col * vec3(1.16, 0.98, 0.80), 0.7 * smoothstep(0.45, 0.9, far.g)); // rust and dust in broad drifts, against the tiling
      float oil = clamp(M.b * 1.25 - 0.12 + (d1.b - 0.5) * 0.3 * step(0.05, M.b), 0.0, 0.9); col *= mix(vec3(1.0), vec3(0.24, 0.22, 0.20), oil); wRough = mix(wRough, 0.42, oil * 0.6); }
  // Salt dust settles`);
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Ballast'; }
  clone() { return new BallastMaterial(); }
}
defineMaterial('M_y_ballast', () => new BallastMaterial());
let signs = null; defineMaterial('M_decal_y', () => (signs ??= new MeshStandardMaterial({ map: sharedTexture(YT + 'signs', true), transparent: true, roughness: 0.4, metalness: 0.02, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
defineMaterial('M_y_pane', () => new MeshStandardMaterial({ color: 0xb9c4bd, transparent: true, opacity: 0.2, roughness: 0.25, metalness: 0, depthWrite: false, side: DoubleSide })); defineMaterial('M_glow_violet', hot(0xa58cff, 2.2));
// ── Basin Nine.
import './townmat.js';
// ── Head Office.
import './officemat.js';
import './pitmat.js';
// ── The Underwriter.
import './shipmat.js';
import './skiffmat.js';
// ── The Cut.
import './canalmat.js';
import './bargemat.js';
// ── The ice works.
import './worksmat.js';
// ── The electric works.
import './stationmat.js';
// ── The minster.
import './minstermat.js';
// ── The Lodestar.
import './lodestarmat.js';
