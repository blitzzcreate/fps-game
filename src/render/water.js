// The surface of the water (part eight, section 20 of docs/ARCHITECTURE.md): ctx.render.water. Black, slow, a true level, with the lamps, the moon and the sky in it. No reflection pass:
//   - the sky is a look-up in the environment map, closed off where the dock has its roof;
//   - lamps, the moon and muzzle flashes are highlights worked out from where they stand: long streaks towards the eye, as ripples draw them;
//   - foam comes from a mask in the geometry, lit by the same lamps; along stone lies a broken skin of salt;
//   - how deep it is, and so how much of the bed one sees, comes from the layout (a pound), or from the geometry (the sea).
// One material for every sheet with the same tint and foam. Geometry, all but `position` may be missing: `normal`, and `foam` (vec4): x foam 0..1, y metres to the nearest stone / 4, z, w flow along x, z in m/s / 12.
// For a sheet of open sea (`sea: true`): `bed` (float), the world height of the ground under a vertex.
import { AddEquation, Color, CustomBlending, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, Vector4 } from 'three';
import { CARS8 } from '../world/layout.js'; import { ATMO_GLSL, atmoUniforms } from './atmosphere.js';

/** Lamps that stand in the water at once: the nearest ones. */ export const LAMPS = 24;
/** Warm white of the working lamps on the Cut, linear, brightest channel 1. */ export const CUT_LAMP = [1.0, 0.76, 0.47];
/** Radiant strength of an ordinary lamp (power 1). */ const POWER = 7;
/** Every pound and by-wash in world metres: [x0, z0, x1, z1], bed. A culvert reaches a little into its pound, so that there is no shore where they meet. */
export const BASINS = CARS8.flatMap((c) => { const w = ([x0, z0, x1, z1], bed) => ({ rect: [x0 + c.at[0], z0 + c.at[2], x1 + c.at[0], z1 + c.at[2]], bed: bed + c.at[1] }), grow = ([x0, z0, x1, z1]) => [x0, z0 - 3, x1, z1 + 3]; return [...c.pounds.flatMap((p) => [p.box, ...[p.culvert, p.channel].filter(Boolean).map(grow)].map((r) => w(r, p.bed))), ...c.bywash.filter((b) => b.floor !== null).map((b) => w(b.rect, b.floor))]; });
/** The one stretch with a roof over it: world z from, to. */
export const ROOFED = (() => { const c = CARS8.find((d) => d.roofed), h = c.size[2] / 2; return [c.at[2] - h, c.at[2] + h]; })();
/** How strong a lamp marker of a section is: 1 on a post or a bracket; the ones that hang high under the roof of the dock have a whole floor to light. */
export const lampPower = (c, m) => (c.roofed && m.p[1] > 7.5 ? 2.2 : 1);
/** The lamps of the layout, until somebody says which ones there are. */
export const layoutLamps = () => CARS8.flatMap((c) => c.markers.filter((m) => m.type === 'light').map((m) => ({ pos: new Vector3(m.p[0] + c.at[0], m.p[1] + c.at[1], m.p[2] + c.at[2]), color: new Color(...CUT_LAMP), power: lampPower(c, m) })));

const VERT = /* glsl */`
#ifdef SEA
attribute float bed; varying float vBed;
#else
attribute vec4 foam; varying vec4 vFoam;
#endif
varying vec3 vPos, vUp;
void main() {
  vec4 p = vec4(position, 1.0); vec3 n = normal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  p = modelMatrix * p; vPos = p.xyz; vUp = mat3(modelMatrix) * n;
  #ifdef SEA
  vBed = bed;
  #else
  vFoam = foam;
  #endif
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FRAG = /* glsl */`
#include <common>
#include <lights_pars_begin>
${ATMO_GLSL}
varying vec3 vPos, vUp;
#ifdef SEA
varying float vBed;
#else
varying vec4 vFoam;
#endif
uniform samplerCube tEnv; uniform float uEnvGain, uTime, uFoamGain, uMoonDisc; uniform vec3 uTint, uSkyE; uniform vec4 uLampAt[${LAMPS}], uLampCol[${LAMPS}], uBasin[${BASINS.length}]; uniform float uBasinBed[${BASINS.length}]; uniform int uLampN; uniform vec2 uRoof;
float wh(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/** Value noise with its slope: x value 0..1, yz. */
vec3 wn(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0); float a = wh(i), b = wh(i + vec2(1.0, 0.0)), c = wh(i + vec2(0.0, 1.0)), d = wh(i + vec2(1.0, 1.0)); return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
/** The same, value only, at f waves a metre; what is finer than a pixel is its mean, or foam breaks up into dots at a glancing angle. */
float bn(vec2 p, float f, float px) { float k = smoothstep(0.22, 0.60, px * f); return k >= 1.0 ? 0.5 : mix(wn(p * f + f).x, 0.5, k); }
/** Slope of the ripples at p; waves too fine for the pixel go into the roughness instead. */
vec2 ripples(vec2 p, float px, float slow, float strong, inout float rough) {
  vec2 s = vec2(0.0); float t = uTime * slow, k = 0.42, a = 0.0046; mat2 turn = mat2(0.80, 0.60, -0.60, 0.80); vec2 q = p;
  for (int i = 0; i < 4; i++) { float on = 1.0 - smoothstep(0.22, 0.75, px * k); vec2 g = wn(q * k + vec2(t * 0.23, -t * 0.17) * (1.0 + float(i))).yz; mat2 back = i == 0 ? mat2(1.0) : i == 1 ? transpose(turn) : i == 2 ? transpose(turn * turn) : transpose(turn * turn * turn); s += back * g * a * strong * on; rough += a * a * strong * strong * 0.55 * (1.0 - on); q = turn * q + 17.3; k *= 2.35; a *= 0.92; }
  return s;
}
/** A lamp seen in rippled water. l: from here to it. The streak draws itself out towards the eye. */
float streak(vec3 l, vec3 V, vec2 slope, float r2) { float d = length(l); vec3 L = l / d; if (L.y <= 0.0) return 0.0; vec3 H = normalize(L + V); vec2 h = H.xz / max(H.y, 0.02) + slope; float s = r2 + 0.0011 / (1.0 + d * 0.25); return exp(-dot(h, h) / s) / (3.1416 * s * H.y * H.y * H.y * H.y * 4.0 * max(V.y, 0.05)) * min(1.0, 12.0 * L.y); }
/** Bubbles on black water at three sizes, carried along and drawn out by the flow: looked up at a few places along it, never by turning or stretching the pattern, because the flow is another at every point. */
float froth(vec2 p, vec2 flow, float amount, float px) {
  float T = 0.45, a = fract(uTime / T), b = fract(uTime / T + 0.5), w = abs(a * 2.0 - 1.0), v = length(flow), len = clamp(v / 9.0, 0.0, 1.0); vec2 dir = v > 0.3 ? flow / v : vec2(0.0); float n = 0.0;
  for (int i = 0; i < 2; i++) { vec2 q = p - flow * T * ((i == 0 ? a : b) - 0.5) + (i == 0 ? 0.0 : 5.7); float s = 0.0; for (int j = -1; j <= 1; j++) { vec2 r = q + dir * float(j) * 0.26 * len; s += bn(r, 1.9, px) * 0.36 + bn(r, 6.3, px) * 0.30; } s = s / 3.0 + bn(q, 15.0, px) * 0.19 + bn(q, 34.0, px) * 0.15; n += s * (i == 0 ? 1.0 - w : w); }
  float cut_ = mix(0.78, 0.20, amount); return smoothstep(cut_ - 0.03, cut_ + 0.17 + min(px, 0.3), n) * (0.72 + 0.56 * n);
}
void main() {
  vec3 ray = vPos - cameraPosition; float dist = length(ray); vec3 V = -ray / max(dist, 1e-4); if (!gl_FrontFacing) V.y = abs(V.y); vec2 P = vPos.xz; float pa = length(dFdx(P)), pb = length(dFdy(P)), px = max(pa, pb), pf = pow(px, 0.62) * pow(min(pa, pb), 0.38); // pf: for foam, which may keep a little more across the line of sight
  float edge = 4.0, depth = 4.0, amount = 0.0, roof = 0.0, strong = 1.0, slow = 1.0; vec2 flow = vec2(0.0);
  #ifdef SEA
  depth = vPos.y - vBed; if (depth <= 0.0) discard; edge = depth * 5.0; strong = mix(1.2, 2.6, smoothstep(0.3, 3.0, depth)); slow = 1.7;
  { // small waves run up the mud and leave a line
    float n = wn(P * 0.07).x, k = fract(depth * 1.9 + uTime * 0.045 + n * 1.3); amount = smoothstep(0.75, 0.05, depth) * smoothstep(0.80, 0.98, k) * 0.62 * (1.0 - smoothstep(0.15, 0.8, px * 0.25)); }
  #else
  { float best = -1e3; for (int i = 0; i < ${BASINS.length}; i++) { vec4 b = uBasin[i]; vec2 e = min(P - b.xy, b.zw - P); float m = min(e.x, e.y); if (m > best && vPos.y > uBasinBed[i] - 0.2 && vPos.y < uBasinBed[i] + 5.2) { best = m; depth = vPos.y - uBasinBed[i]; } } edge = vFoam.y > 1.5 ? (best > -0.5 ? max(best, 0.0) : 4.0) : vFoam.y * 4.0; }
  amount = clamp(vFoam.x, 0.0, 1.0) * uFoamGain; flow = vFoam.zw * 12.0; strong += 5.0 * amount + 0.22 * length(flow);
  roof = smoothstep(uRoof.x - 0.3, uRoof.x + 0.3, P.y) * smoothstep(uRoof.y + 0.3, uRoof.y - 0.3, P.y);
  #endif
  float r2 = 0.00016 * strong; vec2 slope = ripples(P, px, slow, strong, r2); { vec3 n = normalize(vUp); if (n.y < 0.0) n = -n; slope -= n.xz / max(n.y, 0.2); }
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y)); float NV = clamp(dot(N, V), 0.02, 1.0), F = 0.022 + 0.978 * pow(1.0 - NV, 5.0); F *= 1.0 - 0.35 * smoothstep(0.0, 0.05, r2); // broken water mirrors less at a glancing angle

  // The sky, or the dark under the roof. High walls stand round most of this water: near an edge the lowest sky is stone.
  vec3 R = reflect(-V, N); R.y = max(R.y, 0.012); R = normalize(R); vec3 sky = textureLod(tEnv, R, 0.4 + 1.6 * smoothstep(0.0, 0.01, r2)).rgb * uEnvGain; float open = 1.0;
  #ifndef SEA
  open = smoothstep(0.02, 0.34, R.y + 0.05); sky *= mix(0.42, 1.0, open);
  #endif
  sky *= 1.0 - 0.93 * roof; vec3 spec = sky, lit = uSkyE * uEnvGain * (1.0 - 0.9 * roof) * 0.3183;

  // The moon (or what there is of a sun behind the haze).
  #if NUM_DIR_LIGHTS > 0
  { vec3 L = normalize((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz), c = directionalLights[0].color * (1.0 - roof); vec3 H = normalize(L + V); vec2 h = H.xz / max(H.y, 0.02) + slope; float s = r2 + 0.00042; spec += c * min(exp(-dot(h, h) / s) / (3.1416 * s * pow(max(H.y, 0.05), 4.0) * 4.0 * max(V.y, 0.06)), 60.0) * uMoonDisc * max(L.y, 0.0); lit += c * max(L.y, 0.0) * 0.3183; }
  #endif
  // Lamps.
  for (int i = 0; i < ${LAMPS}; i++) { if (i >= uLampN) break; vec3 l = uLampAt[i].xyz - vPos; if (l.y < 0.05) continue; float in_ = smoothstep(uRoof.x - 0.3, uRoof.x + 0.3, uLampAt[i].z) * smoothstep(uRoof.y + 0.3, uRoof.y - 0.3, uLampAt[i].z); if (abs(in_ - roof) > 0.5) continue; float d2 = dot(l, l), e = uLampAt[i].w / (1.2 + d2); vec3 c = uLampCol[i].rgb;
    spec += c * min(e * streak(l, V, slope, r2), 26.0 * min(uLampAt[i].w * 0.14, 1.0)); lit += c * e * l.y * inversesqrt(d2) * 0.3183; }
  // Under the roof there is no sky, but there are lit walls: a dim warm band low down, or the dock full of water would be a hole in the picture.
  spec += roof * vec3(1.0, 0.72, 0.45) * mix(0.010, 0.060, smoothstep(0.75, 0.05, R.y)); lit += roof * vec3(1.0, 0.76, 0.5) * 0.02;
  #if NUM_POINT_LIGHTS > 0
  { vec3 vp = (viewMatrix * vec4(vPos, 1.0)).xyz; PointLight q; vec3 l; float d2, e; // flashes: what effects light up
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_POINT_LIGHTS; i ++) { q = pointLights[ i ]; l = ( vec4( q.position - vp, 0.0 ) * viewMatrix ).xyz; d2 = dot( l, l ); e = getDistanceAttenuation( sqrt( d2 ), q.distance, q.decay ); if ( e > 0.0 && l.y > 0.0 ) { spec += min( q.color * e * streak( l, V, slope, r2 * 2.0 ), vec3( 18.0 ) ); lit += q.color * e * l.y * inversesqrt( d2 ) * 0.3183; } }
  #pragma unroll_loop_end
  }
  #endif

  // Body, foam, and the skin of salt where it stands against stone.
  float clear = exp(-depth * 1.5 / max(NV, 0.35)); vec3 col = spec * F + (uTint * 0.6 + vec3(0.006, 0.011, 0.012)) * lit * (1.0 - clear); col += vec3(0.105, 0.092, 0.074) * lit * smoothstep(0.9, 0.25, depth) * (1.0 - clear) * (1.0 - F); /* a hand's breadth of it over mud is brown, not black */ float a = 1.0 - clear * (1.0 - F);
  vec3 white = vec3(0.70, 0.73, 0.72); float fine = 1.0 - smoothstep(0.08, 0.40, pf), fo = amount > 0.004 ? mix(amount * 0.8, froth(P, flow, amount, pf), fine) : 0.0; fo *= smoothstep(0.0, 0.05, amount);
  #ifndef SEA
  { float n = bn(P, 3.7, px) * 0.45 + bn(P, 13.0, px) * 0.33 + bn(P, 37.0, px) * 0.22, w = 0.03 + 0.42 * n * n; float skin = smoothstep(w + px * 0.7, max(w - 0.07 - px * 0.7, 0.0), edge) * smoothstep(0.18, 0.52, n + 0.16) * (1.0 - 0.7 * smoothstep(0.5, 6.0, length(flow))) * min(1.0, 0.22 / max(px, 0.01)); vec2 q = P + vec2(uTime * 0.006, 0.0); float flake = smoothstep(0.60, 0.74, bn(q, 6.3, px) * 0.5 + bn(q, 21.0, px) * 0.3 + bn(q, 1.1, px) * 0.2) * smoothstep(1.3, 0.1, edge) * fine; fo = max(fo, max(skin * 0.60, flake * 0.26)); }
  #endif
  fo = clamp(fo, 0.0, 1.0); col = mix(col, white * lit, fo); a = mix(a, 1.0, fo * 0.92);
  float soft = smoothstep(0.0, 0.05 + px * 0.5, edge); a *= mix(0.35, 1.0, soft); col *= mix(0.35, 1.0, soft);
  vec4 h = atmoHaze(ray); col = col * (1.0 - h.a) + h.rgb * h.a * a; gl_FragColor = vec4(min(col, vec3(60.0)), a);
}`;

/** material({tint, foam, sea}): one shared material per kind. tint: colour of the body. foam: how much of the mask shows, 0..1. setLamps(list): the working lamps that stand in it, [{pos: Vector3 (world), color, power}]; `pos`, `color` and `power` may change afterwards, 1 is an ordinary lamp. */
export function createWater() {
  const made = new Map(); let lamps = null, best = [], far = 1e9; const V4 = (n) => ({ value: Array.from({ length: n }, () => new Vector4()) });
  const shared = { ...atmoUniforms, tEnv: { value: null }, uEnvGain: { value: 1 }, uTime: { value: 0 }, /** How much of the key light has a disc to be mirrored. */ uMoonDisc: { value: 1 }, /** Irradiance of the open sky. */ uSkyE: { value: new Color(0.06, 0.1, 0.17) }, uLampAt: V4(LAMPS), uLampCol: V4(LAMPS), uLampN: { value: 0 }, uBasin: { value: BASINS.map((b) => new Vector4(...b.rect)) }, uBasinBed: { value: BASINS.map((b) => b.bed) }, uRoof: { value: ROOFED } };
  const list = () => (lamps ??= layoutLamps()), dist = (l, e) => { const x = l.pos.x - e.x, y = l.pos.y - e.y, z = l.pos.z - e.z; return x * x + y * y + z * z; };
  return {
    get lamps() { return list(); }, /** More of them that belong to the scenery (the moles): the environment's. */ outside: [], u: shared, setLamps(l = []) { lamps = [...l]; },
    material({ tint = 0x05090b, foam = 0, sea = false } = {}) {
      const key = `${new Color(tint).getHexString()}/${foam}/${sea ? 1 : 0}`; let m = made.get(key); if (m) return m;
      m = new ShaderMaterial({ name: 'M_water', vertexShader: VERT, fragmentShader: FRAG, defines: sea ? { SEA: 1 } : {}, lights: true, fog: false, transparent: true, depthWrite: true, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor, uniforms: { ...UniformsUtils.clone(UniformsLib.lights), ...shared, uTint: { value: new Color(tint) }, uFoamGain: { value: +foam } } });
      m.defaultAttributeValues = { foam: [0, 2, 0, 0], bed: [0, 0], normal: [0, 1, 0] }; made.set(key, m); return m;
    },
    /** Before a frame is drawn: which lamps are the nearest to `eye`. The last ones fade, so that none jumps in. */
    update(eye, time, env, gain) {
      shared.uTime.value = time % 3600; shared.tEnv.value = env ?? null; shared.uEnvGain.value = gain; if (!made.size) return; best.length = 0;
      for (const L of [list(), this.outside]) for (const l of L) { if (!(l.power > 0.001)) continue; const d = (l.d2_ = dist(l, eye)); if (best.length > LAMPS && d >= best[LAMPS].d2_) continue; let i = Math.min(best.length, LAMPS); if (best.length <= LAMPS) best.push(l); while (i > 0 && best[i - 1].d2_ > d) { best[i] = best[i - 1]; i--; } best[i] = l; }
      far = best.length > LAMPS ? Math.sqrt(best[LAMPS].d2_) : 1e9; const n = (shared.uLampN.value = Math.min(best.length, LAMPS)); for (let i = 0; i < n; i++) { const l = best[i], k = Math.min(1, Math.max(0, (far - Math.sqrt(l.d2_)) / (far * 0.12))); shared.uLampAt.value[i].set(l.pos.x, l.pos.y, l.pos.z, l.power * POWER * k); const c = l.color; c ? shared.uLampCol.value[i].set(c.r ?? c[0], c.g ?? c[1], c.b ?? c[2], 1) : shared.uLampCol.value[i].set(...CUT_LAMP, 1); }
    },
  };
}
