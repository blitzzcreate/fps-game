// Head Office from inside: board-marked concrete, oiled wood, marble, linoleum, carpet, cabinets and shelves, glass. Imported by materials.js.
// The light of a room is baked (tools/blender/office/okit.py): masks.r is what comes in through the windows, masks.b what the lamps give, both as the square root of a share of
// DAY and LAMP below. It replaces the sky's ambient light on these materials altogether; only the sun itself is live. masks.g and masks.a belong to each material.
import { Color, DoubleSide, MeshStandardMaterial } from 'three'; import { WearMaterial, defineMaterial, sharedTexture } from '../render/materials.js';

/** Radiance of white paint that a stored 1 stands for: DAY and LAMP in okit.py. */ const DAY = 1.6, LAMP = 2.4;
const OT = '../models/convoy/office_', swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] office material: shader has changed,', what); return src.replace(a, b); };
/** uDayLight, uLampLight: colour times strength of the two baked lights; uRoomMix: how much of the live room light (render/interior.js: fill, and the emergency lamps when the blinds are down) comes on top.
 *  officeart.js turns them when the blinds shut. */
export const DAYLIGHT = [1.02, 1.0, 0.97], TUNGSTEN = [1.0, 0.82, 0.58];
export const roomGlobals = { uDayLight: { value: new Color(...DAYLIGHT) }, uLampLight: { value: new Color(...TUNGSTEN) }, uRoomMix: { value: 0.25 } };
const PARS = /* glsl */`
  uniform vec3 uDayLight, uLampLight; uniform float uRoomMix; float wDayB = 0.0, wLampB = 0.0;
  vec3 roomLight() { vec3 warm = mix(uLampLight * vec3(1.04, 0.95, 0.84), uLampLight, smoothstep(0.02, 0.5, wLampB * wLampB)); return uDayLight * wDayB * wDayB * ${DAY.toFixed(2)} + warm * wLampB * wLampB * ${LAMP.toFixed(2)}; }`;
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
/** Give a wear shader the light of the room. on: GLSL expression, 1 where the masks hold it. */
export function injectRoomLight(s, on = '1.0') {
  s.uniforms.uDayLight = roomGlobals.uDayLight; s.uniforms.uLampLight = roomGlobals.uLampLight; s.uniforms.uRoomMix = roomGlobals.uRoomMix; let f = s.fragmentShader.replace('#include <common>', `#include <common>${PARS}`);
  f = swap(f, 'float cav = 1.0 - M.r;', `if (${on} > 0.5) { wDayB = M.r; wLampB = M.b; M.r = 0.92; M.b = 0.18; } float cav = 1.0 - M.r;`, 'masks');
  s.fragmentShader = swap(f, TOTAL, `if (${on} > 0.5) { float open = smoothstep(0.08, 0.42, wDayB); reflectedLight.indirectDiffuse *= uRoomMix * (0.35 + 0.65 * open); reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.75 * wMetal) * roomLight(); reflectedLight.indirectSpecular *= 0.25 + 0.75 * open; reflectedLight.indirectSpecular += material.specularColorBlended * wMetal * roomLight() * 0.55; }\n${TOTAL}`, 'light sum');
}
const PAT = 'vec4 pnr = texture2D(tPatternNR, pu); vec3 pa = texture2D(tPatternA, pu).rgb;', DUST = '// Salt dust settles';
/** Wear material lit by the room. */
export class RoomMaterial extends WearMaterial {
  constructor(p, name) { super({ rust: 0, dust: 0, wear: 0, grime: 0.35, ...p }); this.name = name; this.userData.keepMasks = true; }
  onBeforeCompile(s) { super.onBeforeCompile(s); injectRoomLight(s); this.dress?.(s); }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Room' + this.name; }
  clone() { return new this.constructor(this.wear, this.name); }
}
const extra = (s, code, pars = '') => { if (pars) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${pars}`); s.fragmentShader = swap(s.fragmentShader, DUST, `${code}\n  ${DUST}`, 'dust'); };
/** Concrete with the print of its boards. a: raw (1) or limewashed smooth (0). g: damp and soot, 0..1. */
class BoardMaterial extends RoomMaterial {
  constructor() { super({ paint: 0xaaa69b, paint2: 0xc6c2b6, rough: 0.86, grime: 0.12, normal: 0.12, pattern: OT + 'board', patternScale: 1 / 3.2, patternNormal: 0.9 }, 'M_o_concrete'); }
  dress(s) {
    s.fragmentShader = swap(s.fragmentShader, PAT, 'vec4 pnr = texture2D(tPatternNR, pu); vec3 pa = texture2D(tPatternA, pu).rgb; float raw = step(0.5, M.a); pnr.xy = mix(mix(vec2(0.5), pnr.xy, 0.4), pnr.xy, raw); pa = mix(mix(vec3(0.6), pa, 0.35), pa, raw);', 'board');
    extra(s, `{ vec4 far = texture2D(tDetail, vWearUv * 0.023 + vec2(0.13, 0.71)), run = texture2D(tDetail, vec2(vWearUv.x * 0.27, vWearUv.y * 0.016)); vec3 gn = inverseTransformDirection(normalize(vNormal), viewMatrix); float side = 1.0 - smoothstep(0.4, 0.8, abs(gn.y));
      col *= mix(0.97, 0.91, side) + mix(0.06, 0.18, side) * far.b; col = mix(col, col * vec3(1.03, 0.98, 0.91), (0.2 + 0.5 * side) * smoothstep(0.45, 0.9, far.g)); col *= 1.0 - side * 0.20 * smoothstep(0.52, 0.86, run.a * 0.7 + run.r * 0.3); col *= 1.0 - 0.45 * M.g * (0.6 + 0.6 * d1.g); }`);
  }
}
defineMaterial('M_o_concrete', () => new BoardMaterial());
/** Marble flags of 1.2 m, pale and dark by turns. a: field (1) or the dark border (0). */
class MarbleMaterial extends RoomMaterial {
  constructor() { super({ paint: 0xcfc6b2, paint2: 0x2c3a35, rough: 0.2, grime: 0.12, normal: 0.03, pattern: OT + 'marble', patternScale: 1 / 2.4, patternNormal: 0.0 }, 'M_o_marble'); }
  dress(s) {
    s.fragmentShader = swap(s.fragmentShader, PAT, `vec2 gu = vWearUv / 1.2, id = floor(gu), fr = fract(gu), dx = dFdx(pu), dy = dFdy(pu); float h1 = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), h2 = fract(h1 * 97.3); vec2 q = pu + vec2(h1, h2) * 7.0; if (h2 > 0.5) { q = q.yx; dx = dx.yx; dy = dy.yx; }
      vec4 pnr = textureGrad(tPatternNR, q, dx, dy); vec3 pa = textureGrad(tPatternA, q, dx, dy).rgb; vec2 px = fwidth(gu), j2 = smoothstep(vec2(0.0), vec2(0.004) + px, fr) * smoothstep(vec2(0.0), vec2(0.004) + px, 1.0 - fr); wJoint = mix(1.0, j2.x * j2.y, clamp(1.2 - 14.0 * max(px.x, px.y), 0.0, 1.0));
      float dark = max(mod(id.x + id.y, 2.0), 1.0 - step(0.5, M.a)); col = mix(mix(uPaint2, uPaint, step(0.5, M.a)), uPaint2, dark) * (0.88 + 0.24 * h1); if (dark > 0.5) pa = mix(vec3(0.55), 2.1 - 2.1 * pa, 0.75);`, 'marble');
    extra(s, '{ vec4 far = texture2D(tDetail, vWearUv * 0.05); col *= mix(0.42, 1.0, wJoint) * (0.90 + 0.18 * far.b); float worn = smoothstep(0.45, 0.9, far.g); wRough = clamp(0.16 + 0.16 * worn + 0.35 * (1.0 - wJoint) + (d1.b - 0.5) * 0.10, 0.06, 1.0); }', 'float wJoint = 1.0;');
  }
}
defineMaterial('M_o_marble', () => new MarbleMaterial());
/** Linoleum in long sheets, waxed where nobody walks. a: field (1) or inlaid border (0). g: nothing yet. */
class LinoMaterial extends RoomMaterial {
  constructor() { super({ paint: 0x66735c, paint2: 0x3a2218, rough: 0.34, grime: 0.2, normal: 0.02, pattern: OT + 'lino', patternScale: 1 / 1.3, patternNormal: 0.09 }, 'M_o_lino'); }
  dress(s) {
    extra(s, `{ vec4 far = texture2D(tDetail, vWearUv * 0.041), marb = texture2D(tDetail, vWearUv * vec2(0.9, 0.35)); float field = step(0.5, M.a); col = mix(col, col * mix(vec3(0.72, 0.70, 0.62), vec3(1.25, 1.2, 1.02), marb.b), 0.55 * field); float seam = abs(fract(vWearUv.x / 2.0) - 0.5) * 2.0, sx = fwidth(vWearUv.x); col *= 1.0 - 0.5 * field * (1.0 - smoothstep(0.002, 0.006 + sx, seam)) * clamp(1.5 - sx * 60.0, 0.0, 1.0);
      float worn = smoothstep(0.35, 0.85, far.g); col *= 0.86 + 0.24 * far.b; col = mix(col, col * 1.18 + 0.012, 0.6 * worn * field); wRough = clamp(0.24 + 0.30 * worn + (d1.b - 0.5) * 0.12, 0.12, 1.0); }`);
  }
}
defineMaterial('M_o_lino', () => new LinoMaterial());
/** The boardroom's carpet. a: field (1) or stripe (0); g picks the stripe: gold below a half, black above. */
class CarpetMaterial extends RoomMaterial {
  constructor() { super({ paint: 0x742a24, paint2: 0xa5814a, rough: 0.97, grime: 0.2, normal: 0.3, pattern: OT + 'carpet', patternScale: 1 / 0.7, patternNormal: 0.8 }, 'M_o_carpet'); }
  dress(s) {
    extra(s, `{ vec4 far = texture2D(tDetail, vWearUv * 0.037); vec2 c = fract(vWearUv / 0.6) - 0.5, e = fract(vWearUv / 0.6 + 0.5) - 0.5; float px = fwidth(vWearUv.x) / 0.6, m = max(1.0 - smoothstep(0.05, 0.065 + px, abs(abs(c.x) + abs(c.y) - 0.17)), 1.0 - smoothstep(0.045, 0.06 + px, abs(e.x) + abs(e.y))); float field = step(0.5, M.a);
      col = mix(col, vec3(0.17, 0.085, 0.040) * (0.7 + 0.6 * d1.r), field * m * 0.75 * clamp(1.4 - px * 7.0, 0.35, 1.0)); if (field < 0.5 && M.g > 0.5) col *= 0.16; col *= 0.84 + 0.30 * far.b; col = mix(col, col * 1.25 + 0.008, 0.5 * smoothstep(0.5, 0.9, far.g)); }`);
  }
}
defineMaterial('M_o_carpet', () => new CarpetMaterial());
// Dark oiled wood. a: the common stain (1) or a lighter one (0). g: worn pale by hands.
class OiledMaterial extends RoomMaterial {
  constructor() { super({ paint: 0x6a4d37, paint2: 0x8e6a48, rough: 0.36, grime: 0.3, normal: 0.05, pattern: OT + 'wood', patternScale: 0.85, patternNormal: 0.45 }, 'M_o_wood'); }
  dress(s) { extra(s, '{ vec4 far = texture2D(tDetail, vWearUv * 0.11); col *= 0.84 + 0.30 * far.b; col = mix(col, col * vec3(1.7, 1.55, 1.35), M.g * smoothstep(0.3, 0.7, d1.g + 0.2) * 0.8); wRough = clamp(wRough - 0.06 + 0.16 * far.g, 0.12, 1.0); }'); }
}
defineMaterial('M_o_wood', () => new OiledMaterial());
/** Cabinet fronts (a = 1: drawers) and shelves of ledgers (a = 0). Texture coordinates count tiles, not metres: 2 x 1.44 m of drawers, 2 x 1.8 m of shelf. g: which of three enamels. */
class FilesMaterial extends RoomMaterial {
  constructor() { super({ paint: 0xffffff, rough: 0.42, grime: 0.2, normal: 0.05, scale: 1.8, pattern: OT + 'files', patternScale: 1, patternNormal: 1.0 }, 'M_o_files'); Object.assign(this.uniforms_, { tShelfA: { value: sharedTexture(OT + 'ledgers_a', true) }, tShelfNR: { value: sharedTexture(OT + 'ledgers_nr') } }); }
  dress(s) {
    s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tShelfA, tShelfNR;'), PAT, `float drw = step(0.5, M.a); vec4 pnr = mix(texture2D(tShelfNR, pu), texture2D(tPatternNR, pu), drw); vec3 pa = texture2D(tPatternA, pu).rgb;
      { float sat = max(pa.r, max(pa.g, pa.b)) - min(pa.r, min(pa.g, pa.b)), keep = max(smoothstep(0.06, 0.16, sat), smoothstep(0.42, 0.55, pa.g)); vec3 en = M.g < 0.33 ? vec3(0.30, 0.38, 0.30) : M.g < 0.67 ? vec3(0.44, 0.43, 0.39) : vec3(0.36, 0.25, 0.17); vec2 cell = floor(pu * 4.0); float h = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5); pa *= mix(en * (0.90 + 0.20 * h) * 0.80, vec3(1.0), keep); wMetal = drw * smoothstep(0.12, 0.2, sat) * 0.85; } pa = mix(texture2D(tShelfA, pu).rgb * 0.72, pa, drw);`, 'files');
  }
}
defineMaterial('M_o_files', () => new FilesMaterial());

// Paints and metals, folded into the palette (palette.js): room marks them as lit by the room.
const O = (name, p) => defineMaterial(`M_o_${name}`, { rough: 0.45, wear: 0.12, rust: 0, grime: 0.3, dust: 0, normal: 0.08, room: true, ...p });
O('brass', { paint: 0xc4954a, rough: 0.27, metal: 1, wear: 0.05, normal: 0.05 }); O('bronze', { paint: 0x7d5a33, rough: 0.36, metal: 1, wear: 0 }); O('steel', { paint: 0x9a9c9a, rough: 0.38, metal: 0.9 }); O('iron', { paint: 0x3f4242, rough: 0.5, metal: 0.7, wear: 0 }); O('rope', { paint: 0x2b2926, rough: 0.55, metal: 0.6, wear: 0 });
O('green', { paint: 0x33564a, rough: 0.32 }); O('cream', { paint: 0xd6ccb2, rough: 0.4 }); O('blue', { paint: 0x1d3372, rough: 0.26 }); O('red', { paint: 0x8a2a1c, rough: 0.36 }); O('black', { paint: 0x1d1c1b, rough: 0.34, wear: 0 }); O('grey', { paint: 0x6c706c, rough: 0.5, wear: 0 });
O('leather', { paint: 0x2d4a3a, rough: 0.55, normal: 0.35, wear: 0 }); O('oxblood', { paint: 0x5c2119, rough: 0.5, normal: 0.4, wear: 0 }); O('paper', { paint: 0xd2c7a8, rough: 0.95, wear: 0 }); O('white', { paint: 0xe2dccb, rough: 0.9, wear: 0 }); O('walnut', { paint: 0x4a2d1c, rough: 0.4, wear: 0 }); O('pine', { paint: 0x7a5434, rough: 0.6, wear: 0 }); O('yellow', { paint: 0xd09a22, rough: 0.45, wear: 0.1, bare: 0x55524c });
O('pit', { paint: 0x55534d, rough: 0.55, metal: 0.55, wear: 0.4, grime: 0.6 });
const glow = (c, k) => () => { const m = new MeshStandardMaterial({ color: 0x050505, roughness: 0.6, emissive: new Color(c), emissiveIntensity: k }); m.userData.glow = k; return m; }; defineMaterial('M_glow_tungsten', glow(0xffc98a, 5));
/** Glass one looks through: dusty towards the edges. Both the windows and the domes of the governors. */
defineMaterial('M_o_glass', () => new MeshStandardMaterial({ color: 0xc9d6d2, transparent: true, opacity: 0.10, roughness: 0.08, metalness: 0, depthWrite: false, side: DoubleSide }));
/** Frosted glass: lets light through, not shapes. masks.b and masks.r light it from behind as well. */
class FrostMaterial extends RoomMaterial {
  constructor() { super({ paint: 0xbfd0c6, rough: 0.5, grime: 0.1, normal: 0.35, side: DoubleSide }, 'M_o_frostglass'); this.transparent = true; this.opacity = 0.72; this.depthWrite = false; }
  dress(s) { s.fragmentShader = swap(s.fragmentShader, TOTAL, `reflectedLight.indirectDiffuse *= 1.25;\n${TOTAL}`, 'frost'); }
}
defineMaterial('M_o_frostglass', () => new FrostMaterial());
let signs = null;
/** Lettering lies on lit walls: it borrows the light of the room through the same masks. */
defineMaterial('M_decal_o', () => {
  if (signs) return signs; signs = new MeshStandardMaterial({ map: sharedTexture(OT + 'signs', true), transparent: true, roughness: 0.4, metalness: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  signs.onBeforeCompile = (s) => { s.uniforms.uDayLight = roomGlobals.uDayLight; s.uniforms.uLampLight = roomGlobals.uLampLight; s.uniforms.uRoomMix = roomGlobals.uRoomMix; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vRoom;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = masks.rb;'); s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vRoom;${PARS}`), TOTAL, `wDayB = vRoom.x; wLampB = vRoom.y; reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * uRoomMix + diffuseColor.rgb * roomLight();\n${TOTAL}`, 'signs'); }; signs.customProgramCacheKey = () => 'officeSigns'; return signs;
});
