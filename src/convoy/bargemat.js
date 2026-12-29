// Materials of the barges, of breakfast and of the far model of the Cut. Imported by materials.js.
import { AdditiveBlending, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, Vector4 } from 'three';
import { WearMaterial, defineMaterial, sharedTexture } from '../render/materials.js'; import { LitWearMaterial } from './lamplight.js'; import { PaletteMaterial } from './palette.js';

const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', DUST = '// Salt dust settles', swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] barge material: shader has changed,', what); return src.replace(a, b); };
/** Starboard green: the Receiver's lamp, and nothing else in the game. */ export const STARBOARD = 0x00d68f;
/** A working lamp of the Cut on something d metres away, as the water has it (src/render/water.js): radiant strength, and its colour. */ export const POWER = 7, WARM = new Color(1.0, 0.76, 0.47);
/** How many lamps a float is lit by besides its own lantern. */ export const NEAR = 6;
/** uBreakTime: seconds, moves the steam over the coffee. */ export const bargeGlobals = { uBreakTime: { value: 0 } };

// ── Paints. They fold into the palette (palette.js), so names keep clear of /rubber|fabric|armor|glass/.
const B = (name, p) => defineMaterial(`M_b_${name}`, { rough: 0.7, wear: 0.05, rust: 0, grime: 0.5, dust: 0.05, ...p });
B('iron', { paint: 0x34312e, rough: 0.55, metal: 0.55, wear: 0.4, rust: 0.55, bare: 0x8a857c }); B('rope', { paint: 0x8f7a56, rough: 0.96, normal: 1, wear: 0, scale: 3 }); B('salt', { paint: 0xd9d4ca, rough: 0.92, normal: 1.1, wear: 0, grime: 0.14 }); B('red', { paint: 0x77281b, rough: 0.6, wear: 0.35, bare: 0x4a3a2e, grime: 0.6 }); B('cream', { paint: 0xcfc3a0, rough: 0.55, wear: 0.35, bare: 0x4a3a2e, grime: 0.6 });
B('cloth', { paint: 0x5d5847, rough: 0.95, normal: 1, wear: 0 }); B('dark', { paint: 0x0d0c0b, rough: 0.95, wear: 0 }); B('pane', { paint: 0x10171a, rough: 0.12, wear: 0, grime: 0.2, normal: 0.05 }); B('blue', { paint: 0x35506b, rough: 0.35, wear: 0.4, bare: 0x1c1c1e, grime: 0.3 }); B('white', { paint: 0xd9d5c8, rough: 0.3, wear: 0.15, bare: 0x26282c, grime: 0.25 }); B('bread', { paint: 0xa8703a, rough: 0.9, wear: 0, normal: 0.8 }); B('yolk', { paint: 0xe09a18, rough: 0.3, wear: 0, grime: 0 }); B('coffee', { paint: 0x1d0f07, rough: 0.1, wear: 0, grime: 0 });
defineMaterial('M_glow_starboard', () => { const m = new MeshStandardMaterial({ color: 0x020504, roughness: 0.4, emissive: new Color(STARBOARD), emissiveIntensity: 7 }); m.userData.glow = 7; return m; });

/** Timber of the boats: tarred (masks.a 1) or bare and grey (0). The texture is the yard's. */
const TIMBER = { paint: 0x5e5850, paint2: 0xa39783, rough: 0.62, wear: 0.05, rust: 0, grime: 0.55, dust: 0.04, normal: 0.25, bare: 0x6a5d4c, pattern: '../models/convoy/yard_wood', patternScale: 0.8, patternNormal: 1.1 };
defineMaterial('M_b_wood', () => new WearMaterial(TIMBER));

// ── In the water and under the lamps.
const floatPars = /* glsl */`uniform vec4 uFLamp[${NEAR + 1}]; uniform float uFSky; varying float vFloatY;
  vec3 floatLight(vec3 at, vec3 n) { float e = 0.0; for (int i = 0; i < ${NEAR + 1}; i++) { vec3 d = uFLamp[i].xyz - at; float q = dot(d, d); e += uFLamp[i].w * max(0.0, dot(n, d) * inversesqrt(q + 0.01) * 0.86 + 0.14) / (1.2 + q); } return vec3(${WARM.r}, ${WARM.g}, ${WARM.b}) * e * 0.3183; }`;
/** Uniforms of one float: the lamps round it in world metres (xyz, strength), the last one its own lantern; how much of the sky it sees. */
export const floatUniforms = () => ({ uFLamp: { value: Array.from({ length: NEAR + 1 }, () => new Vector4(0, -1e4, 0, 0)) }, uFSky: { value: 1 } });
/** Lit by the lamps of its berth, wet and green below its own waterline. The lamps of the Cut are no lights of three.js, and what moves cannot carry a bake. */
function injectFloat(s, u, wear) {
  Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFloatY;' + (wear ? '' : ' varying vec3 vWearWorld;')).replace('#include <project_vertex>', `#include <project_vertex>\nvFloatY = position.y;${wear ? '' : ' vWearWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'}`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${floatPars}${wear ? '' : ' varying vec3 vWearWorld;'}`);
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() {\n  hpLampsBaked = 1.0; /* floatLight() is the same light, worked out for this berth */');
  if (wear) s.fragmentShader = swap(s.fragmentShader, DUST, `{ float line = -0.86 + 0.07 * (d2.g - 0.5) + 0.05 * (d1.r - 0.5), wet = smoothstep(line + 0.02, line - 0.05, vFloatY), crust = smoothstep(line + 0.10, line + 0.03, vFloatY) * (1.0 - wet) * smoothstep(0.35, 0.6, d1.g), weed = wet * smoothstep(0.30, 0.62, d1.a * 0.5 + d2.r * 0.5 + 0.12 * smoothstep(-0.92, -1.1, vFloatY));
      col = mix(col, col * vec3(0.42, 0.44, 0.42), wet); col = mix(col, vec3(0.045, 0.075, 0.030) * (0.5 + 1.1 * d1.r), weed * 0.85); col = mix(col, uSaltColor * 0.8, crust * 0.6); wRough = mix(wRough, 0.22 + 0.3 * weed, wet); wMetal *= 1.0 - wet; }\n  ${DUST}`, 'waterline');
  s.fragmentShader = swap(s.fragmentShader, TOTAL, `{ vec3 fn = inverseTransformDirection(normal, viewMatrix); reflectedLight.indirectDiffuse *= uFSky; reflectedLight.indirectSpecular *= mix(0.15, 1.0, uFSky); reflectedLight.indirectDiffuse += diffuseColor.rgb * floatLight(vWearWorld, fn)${wear ? ' * (1.0 - 0.5 * wMetal) * wAO' : ''}; }\n${TOTAL}`, 'lamps');
}
export class FloatWood extends WearMaterial { constructor(u = floatUniforms()) { super(TIMBER); this.name = 'float_wood'; this.u = u; } onBeforeCompile(s) { super.onBeforeCompile(s); injectFloat(s, this.u, true); } customProgramCacheKey() { return super.customProgramCacheKey() + 'Float'; } clone() { return new FloatWood(this.u); } }
export class FloatPaint extends PaletteMaterial { constructor(u = floatUniforms()) { super('float_paint'); this.u = u; } onBeforeCompile(s) { super.onBeforeCompile(s); injectFloat(s, this.u, true); } customProgramCacheKey() { return 'wearPalFloat'; } clone() { return new FloatPaint(this.u); } }
const signs = () => ({ map: sharedTexture('../models/convoy/barge_signs', true), transparent: true, roughness: 0.75, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
let board = null; defineMaterial('M_decal_b', () => (board ??= new MeshStandardMaterial(signs())));
export class FloatSigns extends MeshStandardMaterial { constructor(u = floatUniforms()) { super(signs()); this.name = 'float_decal'; this.u = u; } onBeforeCompile(s) { injectFloat(s, this.u, false); } customProgramCacheKey() { return 'floatSigns'; } clone() { return new FloatSigns(this.u); } }

// ── Breakfast: what rises from the coffee. A strip that always faces you; uv.y goes up.
export class SteamMaterial extends MeshBasicMaterial {
  constructor() { super({ color: 0xffffff, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }); this.name = 'breakfast_steam'; }
  onBeforeCompile(s) {
    s.uniforms.uBreakTime = bargeGlobals.uBreakTime; s.uniforms.tDetail = { value: sharedTexture('wear_detail') };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <project_vertex>', 'vS = uv; vec4 mvPosition = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0); mvPosition.x += position.x; gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; uniform float uBreakTime; uniform sampler2D tDetail;').replace('#include <map_fragment>', `{ float t = uBreakTime, y = vS.y, x = (vS.x - 0.5) * 2.0 + 0.55 * y * sin(y * 5.0 - t * 1.3) + 0.25 * y * sin(y * 11.0 - t * 2.1); float w = 0.16 + 0.55 * y, a = exp(-x * x / (w * w)) * smoothstep(0.0, 0.12, y) * pow(1.0 - y, 1.5); a *= 0.35 + 1.1 * texture2D(tDetail, vec2(x * 0.05 + 0.3, y * 0.16 - t * 0.06)).g * texture2D(tDetail, vec2(x * 0.09, y * 0.3 - t * 0.09)).b * 2.0; diffuseColor.rgb = vec3(0.075, 0.08, 0.088) * a; }`);
  }
  customProgramCacheKey() { return 'breakfastSteam'; }
}

// ── The far Cut (convoy/cut_far). It has to look right as it comes out of the file, without anybody to put it together: the light of its lamps is baked into masks.b (lamplight.js), their glare is in the model too, and the water is only black and smooth.
/** The lamps of the Cut are whiter than those of the Vesper. */ class FarWear extends LitWearMaterial { onBeforeCompile(s) { super.onBeforeCompile(s); s.fragmentShader = swap(s.fragmentShader, '* lampLight(wLamp);', `* vec3(${WARM.r}, ${WARM.g}, ${WARM.b}) * (wLamp * wLamp * 8.1);`, 'far lamps'); } customProgramCacheKey() { return super.customProgramCacheKey() + 'Far'; } }
const far = (name, p) => defineMaterial(`M_bf_${name}`, () => new FarWear({ rough: 0.7, wear: 0, rust: 0, grime: 0.5, dust: 0, ...p }));
far('iron', { paint: 0x2b2927, rough: 0.6, metal: 0.4 }); far('wood', { ...TIMBER, wear: 0 }); far('salt', { paint: 0xd9d4ca, rough: 0.92 }); far('red', { paint: 0x6d2a20 }); far('cream', { paint: 0xcfc8b8 }); far('blue', { paint: 0x39505c }); far('dark', { paint: 0x0b0a0a }); far('pane', { paint: 0x10171a, rough: 0.15 }); far('slate', { paint: 0x4a4e52, rough: 0.6, grime: 0.7 }); far('hull', { paint: 0x232527, paint2: 0x6d2a20, rough: 0.52 }); far('steel', { paint: 0x5a5d60, rough: 0.45, metal: 0.5 });
/** Dressed stone and mud from a hundred metres: courses, green and dark where the water stands. masks.a: stone (1) or mud (0), masks.g: wet. */
class FarStone extends FarWear {
  constructor(name = 'M_bf_stone', pattern = 'town_block', scale = 1 / 3) { super({ paint: 0xb9b2a4, paint2: 0x4a4238, rough: 0.85, wear: 0, rust: 0, grime: 0.7, dust: 0, normal: 0.3, pattern: '../models/convoy/' + pattern, patternScale: scale, patternNormal: 1 }); this.name = name; this.args = [name, pattern, scale]; this.userData.keepMasks = true; }
  onBeforeCompile(s) { super.onBeforeCompile(s); s.fragmentShader = swap(swap(s.fragmentShader, 'float cav = 1.0 - M.r;', 'float cav = 1.0 - M.r, damp_ = M.g; M.g = 0.0;', 'damp'), DUST, `col = mix(col, vec3(0.055, 0.065, 0.040) * (0.6 + 0.8 * d1.r), smoothstep(0.35, 0.65, damp_ + (d2.g - 0.5) * 0.3)); wRough = mix(wRough, 0.3, damp_);\n  ${DUST}`, 'damp line'); }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'FarStone'; } clone() { return new FarStone(...this.args); }
}
defineMaterial('M_bf_stone', () => new FarStone()); defineMaterial('M_bf_flag', () => new FarStone('M_bf_flag', 'town_flag', 1 / 3.4));
defineMaterial('M_bf_water', () => new MeshStandardMaterial({ color: 0x05090b, roughness: 0.07, metalness: 0.1 }));
/** Glare of a lamp: a card of HALO metres in the plane of x and y that turns to the eye, grows with the distance and is never smaller than a few pixels. */
const HALO = 0.4; class Halo extends MeshBasicMaterial {
  constructor(color, size) { super({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }); this.args = [color, size]; this.color.set(color); }
  onBeforeCompile(s) {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vH;').replace('#include <project_vertex>', `vH = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * vec4(position.x - (uv.x - 0.5) * ${HALO}, position.y + (uv.y - 0.5) * ${HALO}, position.z, 1.0); float far_ = -mvPosition.z; mvPosition.xyz *= 1.0 - min(0.5 / far_, 0.4); mvPosition.xy += vec2(vH.x, -vH.y) * ${this.args[1].toFixed(2)} * (1.0 + far_ * 0.012); gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vH;').replace('#include <map_fragment>', 'float r_ = length(vH), e_ = max(0.0, 1.0 - r_); diffuseColor.rgb *= (exp(-r_ * r_ * 90.0) * 2.4 + exp(-r_ * r_ * 9.0) * 0.24 + e_ * e_ * 0.07) * e_;');
  }
  customProgramCacheKey() { return `farHalo${this.args[1]}`; } clone() { return new Halo(...this.args); }
}
defineMaterial('M_bf_halo', () => new Halo(0xffe2b8, 0.9)); defineMaterial('M_bf_starboard', () => new Halo(STARBOARD, 2.6));
