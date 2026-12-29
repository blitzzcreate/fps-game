// Materials of the far art of the ice works: clear ice with something in it, the frozen-in boats, the frost on breakfast, the far model of the mole. Imported by blockart.js.
//
// Clear ice, without a refraction pass and in one opaque draw. A block is a skin with a box known to its shader. The ray of the eye is bent as it goes in (n 1.31: inside it never leans more than 50 degrees from the face, whatever the angle one looks at) and
// followed through the box: against five little pictures with depth of what stands inside, one for every face (tools/blender/blocks/bake.py), against two cracks and a cloud of air round the middle, and at last against the far side of the box, whose edges one sees.
// So a thing jumps at the edge of a block, swims as one walks past and looks nearer than it is, as in real ice.
import { AdditiveBlending, Color, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { WearMaterial, defineMaterial, sharedTexture } from '../render/materials.js'; import { RIME_PARS, rimeUniforms } from '../render/rime.js';

const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] ice block: shader has changed,', what); return src.replace(a, b); };
/** Stamp purple: the Trustee's, and nothing else in the game (--stamp in style.css). */ export const STAMP = 0xb041ff;
/** `thing` of a block with nothing in it. */ export const NOTHING = 15;
/** uBlockFrost 0..1: how much of a block has gone white on the outside. uBlockWet 0..1: noon, everything runs. */ export const blockGlobals = { uBlockFrost: { value: 0.5 }, uBlockWet: { value: 0 } };

const PARS = RIME_PARS + /* glsl */`
varying vec3 vIceAt, vIceWorld; varying vec4 vIceBox; varying vec2 vIceTurn;
uniform sampler2D tIceA, tIceND, tDetail; uniform float uBlockFrost, uBlockWet;
float iFrost, iClear; vec3 iBent, iRime;
vec3 iceIn(vec3 v) { float c = vIceTurn.x < 0.5 ? 1.0 : vIceTurn.x < 1.5 ? 0.0 : vIceTurn.x < 2.5 ? -1.0 : 0.0, s = vIceTurn.x < 0.5 ? 0.0 : vIceTurn.x < 1.5 ? 1.0 : vIceTurn.x < 2.5 ? 0.0 : -1.0; return vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z); }
vec3 iceSun() {
  #if NUM_DIR_LIGHTS > 0
  return iceIn(inverseTransformDirection(directionalLights[0].direction, viewMatrix));
  #else
  return vec3(0.3, 0.9, 0.3);
  #endif
}
/** What one sees in the block: p where the eye goes in, r the bent ray, n the face (axis), fw metres to a pixel. */
vec3 iceInside(vec3 p, vec3 r, vec3 f, float fw, float eye) {
  vec3 H = vIceBox.xyz, inv = 1.0 / (abs(r) + 1e-5), tt = (H - p * sign(r)) * inv; float tE = max(0.0, min(tt.x, min(tt.y, tt.z))); vec3 q = p + r * tE;
  // The far side: the floor dark, the walls green, the top bright, and a white line where two of them meet.
  vec3 e = H - abs(q), on = step(tt, vec3(tE + 1e-4)); float second = on.x > 0.5 ? min(e.y, e.z) : on.y > 0.5 ? min(e.x, e.z) : min(e.x, e.y); vec4 g = textureLod(tDetail, (q.xy * 0.41 + q.z * vec2(0.37, 0.53)) + vIceTurn.y, 0.0);
  float hi = clamp(q.y / H.y * 0.5 + 0.5, 0.0, 1.0); vec3 back = on.y > 0.5 ? (r.y > 0.0 ? vec3(0.74, 0.90, 0.95) : vec3(0.13, 0.22, 0.25)) : mix(vec3(0.17, 0.30, 0.34), vec3(0.46, 0.66, 0.72), hi * hi); back *= 0.82 + 0.36 * g.g; back = mix(back, vec3(0.86, 0.95, 0.98), 0.62 * smoothstep(0.085, 0.015, second) * (0.45 + 0.8 * g.r)); vec3 col = back; float t = tE;
  // The thing.
  int id = int(vIceBox.w + 0.5);
  if (id < ${NOTHING}) {
    vec3 D = id < 12 ? vec3(1.6, 1.4, 1.0) : vec3(2.8, 2.8, 2.0), U, W, Z; vec2 tile; // across, down, into the block
    if (f.z > 0.5) { U = vec3(1, 0, 0); W = vec3(0, -1, 0); Z = vec3(0, 0, -1); tile = vec2(0, 256); } else if (f.z < -0.5) { U = vec3(-1, 0, 0); W = vec3(0, -1, 0); Z = vec3(0, 0, 1); tile = vec2(256, 256); }
    else if (f.x > 0.5) { U = vec3(0, 0, -1); W = vec3(0, -1, 0); Z = vec3(-1, 0, 0); tile = vec2(512, 160); } else if (f.x < -0.5) { U = vec3(0, 0, 1); W = vec3(0, -1, 0); Z = vec3(1, 0, 0); tile = vec2(672, 160); } else { U = vec3(0, 0, 1); W = vec3(1, 0, 0); Z = vec3(0, -1, 0); tile = vec2(832, 192); }
    vec3 di = 1.0 / D, s0 = vec3(dot(p * di, U), dot(p * di, W), dot(p * di, Z)) + 0.5, ds = vec3(dot(r * di, U), dot(r * di, W), dot(r * di, Z)); float deep = 1.0 / abs(dot(D, Z)); vec2 cell = vec2(float(id & 1) * 1024.0 + tile.x, float(id >> 1) * 256.0);
    #define ICE_UV(a) ((cell + vec2(clamp((a).x * tile.y, 1.5, tile.y - 1.5), clamp((a).y * 256.0, 1.5, 254.5))) / 2048.0)
    #define ICE_ND(s) (textureLod(tIceND, ICE_UV((s).xy), far_) * vec4(1.0, 1.0, 1.0, 2.0) - vec4(0.0, 0.0, 0.0, 1.0)) /* a: see bake.py */
    #define ICE_IN(s, m) ((s).z > (m).b && (s).z < max((m).a, (m).b + thick) && (m).a > (m).b - 0.01)
    float lod = max(0.0, log2(fw * 256.0 / D.y)), far_ = lod - 1.0, n = eye > 18.0 ? 12.0 : eye > 7.0 ? 26.0 : 40.0, dt = tE / n, a = 0.0, b = -1.0, thick = max(0.06 * deep, 1.15 * dt * abs(ds.z)); /* never thinner than a step, or the ray slips through and an outline frays */ far_ = max(0.0, far_);
    // Start at the near side of it all: between the skin and the thing there is nothing to meet.
    for (float i = 1.0; i <= n; i++) { float k = dt * i; vec3 s = s0 + ds * k; vec4 m = ICE_ND(s); if (ICE_IN(s, m)) { b = k; a = k - dt; break; } }
    if (b > 0.0) {
      for (int i = 0; i < 5; i++) { float k = 0.5 * (a + b); vec3 s = s0 + ds * k; vec4 m = ICE_ND(s); if (ICE_IN(s, m)) b = k; else a = k; }
      vec3 s = s0 + ds * b; vec2 uv = ICE_UV(s.xy); vec4 m = ICE_ND(s); vec2 nn = m.rg * 2.0 - 1.0; vec3 N = normalize(U * nn.x + W * nn.y - Z * sqrt(max(0.05, 1.0 - dot(nn, nn)))); vec3 L = iceSun();
      col = textureLod(tIceA, uv, lod).rgb * (0.26 + 0.78 * max(0.0, dot(N, L)) + 0.36 * max(0.0, N.y) + 0.14 * max(0.0, dot(N, f))) * 1.25; t = b;
    }
  }
  col = mix(vec3(0.33, 0.52, 0.56), col, exp(-t * vec3(0.46, 0.19, 0.15))); // the ice itself
  // Air: a feathery cloud that the freezing drove to the middle, thinner in front of something.
  float air = 0.0; for (int i = 0; i < 3; i++) { vec3 c = p + r * t * (0.28 + 0.3 * float(i)); vec2 w = c.xz / H.xz; float d = dot(w, w); vec4 z = textureLod(tDetail, vec2(c.x + c.z, c.y * 0.32) * 0.55 + vIceTurn.y * 1.7, 1.0); air += exp(-d * 3.4) * smoothstep(0.48, 0.92, z.g * 0.62 + z.b * 0.38 + 0.12 * (0.5 - c.y / H.y)); }
  col = mix(col, vec3(0.80, 0.91, 0.95), min(0.55, air * (id < ${NOTHING} ? 0.06 : 0.34)));
  // Cracks: two planes that stop somewhere.
  for (int i = 0; i < 2; i++) { float h = vIceTurn.y * (7.31 + 5.17 * float(i)) + 0.37 * float(i); vec3 cn = normalize(vec3(sin(h * 6.1), 0.5 * sin(h * 11.7) + 0.2, cos(h * 6.1))); float cd = (fract(h * 3.7) - 0.5) * 0.9 * min(H.x, H.z), k = (cd - dot(p, cn)) / (dot(r, cn) + 1e-4); if (k > 0.0 && k < t) { vec3 c = p + r * k; vec2 cu = vec2(dot(c, normalize(cross(cn, vec3(0, 1, 0)))), c.y); vec4 z = textureLod(tDetail, cu * vec2(0.37, 0.29) + h, 0.0); float rim = length(cu - vec2(sin(h * 23.0), cos(h * 17.0)) * 0.4 * H.y) / H.y, a = smoothstep(0.62 + 0.3 * z.b, 0.30, rim); float edge = smoothstep(0.10, 0.0, abs(rim - 0.46 - 0.3 * (z.b - 0.5))); col = mix(col, vec3(0.90, 0.97, 1.0), a * (0.10 + 0.32 * smoothstep(0.5, 0.75, z.g)) + 0.20 * edge); } }
  // A few strings of bubbles close under the skin, each at a depth and with a lean of its own.
  { float k = 0.07 / max(0.3, abs(dot(r, f))); if (k < t && fw < 0.012) { vec3 c = p + r * k; vec2 u = f.y > 0.5 ? c.xz : vec2(c.x * abs(f.z) + c.z * abs(f.x), c.y); float lane = floor(u.x * 5.0 + 0.6 * u.y); vec2 h = hpRimeHash(vec2(lane, vIceTurn.y * 91.0)); float x = fract(u.x * 5.0 + 0.6 * u.y) - 0.3 - 0.4 * h.y + 0.05 * sin(u.y * 9.0 + h.x * 20.0), v = u.y * (17.0 + 9.0 * h.y), run = smoothstep(0.75, 0.2, abs(u.y / H.y - (h.y - 0.5) * 1.4)); vec2 g = hpRimeHash(vec2(floor(v), lane + 7.0)); float w = 0.035 + 0.05 * g.x, d = length(vec2(x + 0.03 * (g.y - 0.5), (fract(v) - 0.5 - 0.3 * (g.x - 0.5)) * 0.24)), aa = fw * 6.0; col += vec3(0.24, 0.28, 0.30) * step(0.72, h.x) * step(0.3, g.y) * run * smoothstep(w + aa, w - aa, d) * (0.4 + 0.6 * smoothstep(0.3 * w, w, d)); } }
  return col;
}`;
const MAP = /* glsl */`{
  vec3 p = vIceAt, H = vIceBox.xyz, a = abs(p) / H, f = a.y >= a.x && a.y >= a.z ? vec3(0, sign(p.y), 0) : a.x > a.z ? vec3(sign(p.x), 0, 0) : vec3(0, 0, sign(p.z)); vec3 fwp = fwidth(p); float fw = max(length(fwp) * 0.6, 1e-5), eye = length(vViewPosition);
  vec2 su = f.y > 0.5 ? p.xz : f.x != 0.0 ? p.zy : p.xy; vec4 d1 = texture2D(tDetail, su * 0.55 + vIceTurn.y), d2 = texture2D(tDetail, su * 0.16 + vIceTurn.yy * vec2(3.1, 1.7)); vec3 e = H - abs(p); float edge = f.x != 0.0 ? min(e.y, e.z) : f.y != 0.0 ? min(e.x, e.z) : min(e.x, e.y);
  // Rime: along the edges, over the top, in ferns up from the foot.
  float up = f.y > 0.5 ? 1.0 : 0.0, n = d1.g * 0.55 + d2.g * 0.30 + d1.r * 0.15; float cover = uBlockFrost * (0.10 + 0.78 * smoothstep(0.16, 0.0, edge) + 0.46 * up + 0.34 * smoothstep(-0.55, -1.0, p.y / H.y) * (1.0 - up)); cover *= (0.45 + 0.55 * uFrost) * (1.0 - 0.75 * uBlockWet); iFrost = smoothstep(1.0 - cover - 0.12, 1.0 - cover + 0.22, n) * 0.94;
  vec3 wn = iceIn(inverseTransformDirection(normalize(vNormal), viewMatrix)), v = iceIn(normalize(vIceWorld - cameraPosition)); { /* melted smooth: only broad waves, or every edge inside would fray */ vec4 w1 = textureLod(tDetail, su * 0.21 + vIceTurn.y, 5.0), w2 = textureLod(tDetail, su * 0.13 + vIceTurn.yy * 2.3, 5.0); wn = normalize(wn + (vec3(w1.r, w2.g, w1.b) - 0.5) * 0.16); } iBent = refract(v, wn, 1.0 / 1.31); if (dot(iBent, iBent) < 0.5) iBent = -f;
  vec3 col = iFrost > 0.97 ? vec3(0.8) : iceInside(p, iBent, f, fw, eye); diffuseColor.rgb = col;
  // The stamp, on the long sides, by hand and never twice alike.
  if (abs(f.z) > 0.5) { float side = f.z, h = fract(vIceTurn.y * 5.3 + 0.31 * side), W = min(1.45, H.x * 1.42), k = (h - 0.5) * 0.24; vec2 c = vec2((fract(h * 7.0) - 0.5) * 0.18 * H.x, H.y * (0.42 + 0.16 * (h - 0.5))), q = vec2(p.x * side, p.y) - c; q = vec2(cos(k) * q.x + sin(k) * q.y, cos(k) * q.y - sin(k) * q.x) / vec2(W, W * 0.25); if (abs(q.x) < 0.49 && abs(q.y) < 0.49) { float ink = textureLod(tIceA, (vec2(1024.0, 1792.0) + vec2(q.x + 0.5, 0.5 - q.y) * vec2(1024.0, 256.0)) / 2048.0, max(0.0, log2(fw * 1024.0 / W))).r; ink = smoothstep(0.06, 0.55, ink) * (0.93 - 0.35 * iFrost); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.125, 0.010, 0.29), ink); iFrost *= 1.0 - ink; } }
  iClear = 1.0 - iFrost; iRime = hpRimeColor(su);
}`;
/** Clear ice. Geometry: position and normal, iceAt (vec3: where in its block, metres from the middle), iceBox (vec4: half its size, `thing`), iceTurn (vec2: quarter turns about y, a number of its own). */
export class BlockIce extends MeshStandardMaterial {
  constructor() { super({ color: 0xffffff, roughness: 0.1, metalness: 0 }); this.name = 'M_bl_ice'; this.u = { tIceA: { value: sharedTexture('../models/convoy/blocks_a', true) }, tIceND: { value: sharedTexture('../models/convoy/blocks_nd') }, tDetail: { value: sharedTexture('wear_detail') }, ...rimeUniforms, ...blockGlobals }; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iceAt; attribute vec4 iceBox; attribute vec2 iceTurn; varying vec3 vIceAt, vIceWorld; varying vec4 vIceBox; varying vec2 vIceTurn;').replace('#include <project_vertex>', '#include <project_vertex>\nvIceAt = iceAt; vIceBox = iceBox; vIceTurn = iceTurn; vIceWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = swap(s.fragmentShader, '#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${PARS}`, 'pars');
    s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', MAP, 'map').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.09, 0.82, iFrost);');
    // Light goes round inside: a side in the shade is not dark, and the sun does not stop at the face it falls on. Rime is lit like snow.
    s.fragmentShader = swap(s.fragmentShader, TOTAL, `{ vec3 E = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.004)), S = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.004)); reflectedLight.directDiffuse = diffuseColor.rgb * iClear * (E * 1.08 + S * 0.55) + iRime * iFrost * (E + S); reflectedLight.indirectDiffuse = vec3(0.0); }\n${TOTAL}`, 'light');
  }
  customProgramCacheKey() { return 'blockIce'; } clone() { return new BlockIce(); }
}
defineMaterial('M_bl_ice', () => new BlockIce());

// ── Paints. They fold into the palette (palette.js), so names keep clear of /rubber|fabric|armor|glass|salt/. Nothing here needs more rime than it is made of.
const L = (name, p) => defineMaterial(`M_bl_${name}`, { rough: 0.7, wear: 0, rust: 0, grime: 0, dust: 0, ...p });
/** Rime as a body of its own (what lies thick), plates of sea ice, icicles. */ L('rime', { paint: 0xdde9f2, rough: 0.86, normal: 1.2, scale: 2.2 }); L('slab', { paint: 0xa9c6d0, rough: 0.34, normal: 0.6, wear: 0.5, bare: 0xe8f2f6 }); L('drip', { paint: 0xbcd7e2, rough: 0.12, normal: 0.1 });
L('blue', { paint: 0x2f5a74, rough: 0.6, grime: 0.6, bare: 0x4a3a2e, wear: 0.35 }); L('net', { paint: 0x4a5a48, rough: 0.96, normal: 1.2, scale: 3, grime: 0.6 }); L('fish', { paint: 0x8fa9b2, rough: 0.3, metal: 0.3 }); L('sail', { paint: 0x7a3a26, rough: 0.95, normal: 1, grime: 0.5 });

// ── The mole from afar (convoy/mole_far): by daylight, complete as it comes out of the file. What the rime does not already whiten of itself wears that of render/rime.js.
const T = '../models/convoy/'; const F = (name, p) => defineMaterial(`M_bl_${name}`, { rough: 0.85, wear: 0, rust: 0, grime: 0.6, dust: 0, ...p });
F('brick', { paint: 0xd2cdc2, normal: 0.3, pattern: T + 'town_brick', patternScale: 0.5, patternNormal: 0.8 }); F('stone', { paint: 0x8f938f, normal: 0.3, pattern: T + 'town_block', patternScale: 1 / 3, patternNormal: 1 }); F('floor', { paint: 0x9aa2a4, normal: 0.3, pattern: T + 'town_flag', patternScale: 1 / 3.4, patternNormal: 0.8 });
F('cork', { paint: 0x8a6a48 }); F('slate', { paint: 0x4b5258, rough: 0.6 }); F('lag', { paint: 0x2c2826, rough: 0.9 }); F('grit', { paint: 0xa57c6c, rough: 0.95, normal: 1 }); F('tank', { paint: 0x3b2430, rough: 0.5, metal: 0.4, grime: 0.7 }); F('farglaze', { paint: 0xb9ccd6, rough: 0.28, grime: 0, frost: 0.3 }); F('farblock', { paint: 0x86b4c2, rough: 0.14, grime: 0, frost: 0.35 });
F('farice', { paint: 0x2c4a54, rough: 0.10, grime: 0, normal: 0.12, scale: 0.4, frost: 0.55 });
/** The lamp over the Trustee's press. */ defineMaterial('M_bl_press', () => { const m = new MeshStandardMaterial({ color: 0x0a0210, roughness: 0.4, emissive: new Color(STAMP), emissiveIntensity: 9 }); m.userData.glow = 9; return m; });

// ── Frost on Basin Nine. It grows: rime by a noise, thickening from what it sits on; an icicle down from its root (uv.y 0 there, 1 at the tip), each in its own time.
/** uGrown 0..1: how much of it is there. */ export const frostGlobals = { uGrown: { value: 0 } };
class Growing extends WearMaterial {
  constructor(name, p, drip = false) { super({ wear: 0, rust: 0, grime: 0, dust: 0, frost: 0, ...p }); this.name = name; this.args = [name, p, drip]; this.drip = drip; this.userData.keepMasks = true; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); s.uniforms.uGrown = frostGlobals.uGrown; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uGrown;'); if (!this.drip) s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nvarying float vRimOf;', 'growing'), 'vWearWorld = (modelMatrix * wp).xyz; }', 'vWearWorld = (modelMatrix * wp).xyz; } vRimOf = uv.y; vWearUv = vWearWorld.xz + vWearWorld.y * vec2(0.7, 0.4);', 'growing uv'); if (!this.drip) s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\ntransformed -= normal * 0.02 * (1.0 - smoothstep(0.0, 0.8, uGrown));', 'growing');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGrown; varying float vRimOf;'.replace(this.drip ? ' varying float vRimOf;' : '', '')); s.fragmentShader = swap(swap(s.fragmentShader, 'void main() {', 'void main() {\n' + (this.drip ? '{ float h = hpRimeHash(floor(vWearWorld.xz * 9.0)).x; if (vWearUv.y > clamp(uGrown * 1.9 - 0.9 * h, 0.0, 1.05) || uGrown < 0.02) discard; }'
      : '{ vec4 a = texture2D(tDetail, vWearWorld.xz * 0.9 + vWearWorld.y * 0.7), b = texture2D(tFrost, vWearWorld.xz * 1.7 + vWearWorld.y); float n = a.g * 0.6 + a.r * 0.2 + b.a * 0.2; if (n > (uGrown * 1.12 - 0.04) * (1.0 - 0.75 * smoothstep(0.15, 1.0, vRimOf))) discard; }'), 'growing main'),
      'diffuseColor.rgb = col;', this.drip ? 'diffuseColor.rgb = mix(col, vec3(0.66, 0.78, 0.84), 0.5 * (1.0 - vWearUv.y));' : 'diffuseColor.rgb = hpRimeColor(vWearUv); { vec3 k = hpSparkle(vWearUv); wRough = mix(0.9, 0.2, k.z); wN += k.xy * k.z; }', 'growing colour');
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + (this.drip ? 'Drip' : 'Growing'); } clone() { return new Growing(...this.args); }
}
defineMaterial('M_bl_frost', () => new Growing('M_bl_frost', { paint: 0xdde9f2, rough: 0.88, normal: 1.1, scale: 2 })); defineMaterial('M_bl_icicle', () => new Growing('M_bl_icicle', { paint: 0xbcd7e2, rough: 0.1, normal: 0.1 }, true));
