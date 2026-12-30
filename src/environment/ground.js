// The salt flat: pressure ridges, crystalline grain, brine that mirrors the sky, lanes crushed by the running gear, drifting dust and the
// convoy's own shadow; the Char, black volcanic glass with fire in its cracks; and the ground of the Terminus with its sidings. One shader on a disc that follows the camera. Pattern coordinates scroll with the distance travelled and are
// wrapped per layer in double precision, so nothing drifts or jitters however long the run lasts.
import { BufferAttribute, BufferGeometry, Color, Mesh, NoColorSpace, RepeatWrapping, ShaderMaterial, TextureLoader, UniformsLib, UniformsUtils, Vector2, Vector4 } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { lightUniforms } from '../render/lighting.js'; import { SKY_GLSL } from './sky.js'; import { HOLE_GLSL } from './cut.js'; import { RIME_GLSL, rimeU } from './rime.js'; import { THUNDER_GLSL, thunderU } from './thunder.js'; import { PANS_GLSL } from './pans.js'; import { LINE_X, NROAD, OFFICE_ROADS, roadUniforms } from './sidings.js';

/** Texture tile sizes in metres. crustB is the same picture turned by 90 degrees at another size; the two are mixed in patches so the eye finds no repeat. */
export const TILE = { crust: 24, crustB: 33.7, grain: 1.6, macro: 210, wide: 1490, drift: 95 };
/** Crawler tracks run at |x| = 7.05 +- 1 m under most cars and 8.05 under the gun deck, so the crushed lane widens there. Between them the plough has scraped the crust flat. */
export const LANE = { x: 7.05, half: 1.02, xWide: 7.55, halfWide: 1.52 };
export const NBOX = 34, NCAR = 8; // boxes and cars on stage at once: one train and the outriders

const f1 = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
/** Pattern lookups shared by the shading and by the raised mesh used when the camera is close to the ground. */
const PATTERN = /* glsl */`
vec4 wideAt(vec2 P) { return MACRO(vec2(P.y - uScroll.w, P.x) / ${f1(TILE.wide)}); }
vec4 macroAt(vec2 P) { return MACRO(vec2(P.x, P.y - uScroll.z) / ${f1(TILE.macro)}); }
vec2 warpOf(vec4 wide, vec4 mac) { return vec2(wide.r - 0.5, mac.r - 0.5) * vec2(10.0, 1.3); } // slow bends: enough to break up the tiling, too gentle to smear the plates
float pickOf(vec4 wide, vec4 mac) {
  #if Q < 1
  return 0.0;
  #endif
  return smoothstep(0.46, 0.54, mac.b * 0.35 + mac.a * 0.65 + (wide.b - 0.5) * 0.2); }
vec2 uvA(vec2 P, vec2 warp) { return vec2(P.x, P.y - uScroll.x) + warp; }
vec2 uvB(vec2 P, vec2 warp) { return vec2(P.y - uScroll2.x, P.x) + warp.yx; }
float basinOf(vec4 wide, vec4 mac) { return smoothstep(0.66, 0.90, wide.g * 0.55 + mac.g * 0.5); }
/** 0 salt, 1 the Char. The border is a line across the world (uBiome.x) torn into tongues; .y: ground in front of it, .z: behind it. */
float charOf(vec2 P, vec4 wide, vec4 mac, float soft) { float d = uBiome.x - P.y + (mac.r - 0.5) * 34.0 + (mac.a - 0.5) * 9.0; if (uAir.x > 0.0) d += (wide.r - 0.5) * 2600.0;  return mix(uBiome.z, uBiome.y, smoothstep(-soft, soft, d)); }
/** Where the glass is still hot underneath: 0..1. */
float heatOf(vec4 wide, vec4 mac) { return smoothstep(0.66, 0.92, mac.g * 0.50 + wide.g * 0.36 + mac.a * 0.14); }
`;
const VERT = /* glsl */`
varying vec3 vPos; uniform vec2 uAir;
#include <common>
#include <shadowmap_pars_vertex>
#ifdef RELIEF
uniform sampler2D tCrust, tGrain, tMacro, tChar; uniform vec4 uScroll, uScroll2, uBiome; uniform vec2 uFront; uniform float uRelief, uWet, uYard, uTown; attribute float cell;
#define MACRO(p) textureLod(tMacro, p, 0.0)
${PATTERN}
float reliefAt(vec2 P) {
  vec4 w = wideAt(P), m = macroAt(P); vec2 wp = warpOf(w, m); float k = pickOf(w, m), la = max(0.0, log2(cell / 0.0117)), h = mix(textureLod(tCrust, uvA(P, wp) / ${f1(TILE.crust)}, la).b, textureLod(tCrust, uvB(P, wp) / ${f1(TILE.crustB)}, la).b, k);
  float g = textureLod(tGrain, (vec2(P.x, P.y - uScroll.y) + wp * 0.13) / ${f1(TILE.grain)}, max(0.0, log2(cell / 0.0016) - 1.2)).b; float level = mix(-0.12, 0.34, basinOf(w, m) * uWet); h = max(h, level);
  float ch = charOf(P, w, m, 0.8), hc = 0.0; if (ch > 0.0) hc = textureLod(tChar, uvA(P, wp) / ${f1(TILE.crust)}, la).b;
  float ax = abs(P.x), wideL = step(uFront.y, P.y), on = step(uFront.x, P.y), lane = on * smoothstep(0.1, -0.12, abs(ax - mix(${f1(LANE.x)}, ${f1(LANE.xWide)}, wideL)) - mix(${f1(LANE.half)}, ${f1(LANE.halfWide)}, wideL)); h = mix(h, 0.10, lane); h = mix(h, 0.12 + (h - 0.12) * 0.25, on * smoothstep(6.3, 5.6, ax)); float rg = smoothstep(0.17, 0.40, h), salt = (h - 0.13) * 0.19 + (g - 0.5) * (0.006 + 0.030 * rg) * step(level, h - 0.001); if (ch <= 0.0) return salt;
  hc = mix(hc, 0.42, max(lane, on * smoothstep(6.3, 5.6, ax) * 0.8)); return mix(salt, (hc - 0.50) * 0.34 + (g - 0.5) * 0.008, ch);
}
#endif
void main() {
  vec3 transformed = position; vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  #ifdef RELIEF
  worldPosition.y += reliefAt(worldPosition.xz) * uRelief * max(1.0 - uYard - uTown, 0.0) * smoothstep(${f1(14)}, 9.0, length(position.xz));
  #endif
  vPos = worldPosition.xyz; vec4 mvPosition = viewMatrix * worldPosition; vec3 transformedNormal = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
  #define HAS_NORMAL
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix * mvPosition;
  if (uAir.x > 0.0) gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999); // from the airship the ground goes on past the camera's far plane
}`;

const FRAG = /* glsl */`
varying vec3 vPos;
#include <common>
${ATMO_GLSL}
${SKY_GLSL}
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform sampler2D tCrust, tGrain, tMacro, tChar; uniform vec4 uBiome; uniform vec3 uFire; uniform float uAsh, uTime; uniform samplerCube tEnv; uniform float uEnvLod, uEnvGain, uWet, uGlint, uGlitter, uDrift; uniform vec2 uFront; uniform vec4 uScroll, uScroll2; uniform vec2 uBlur; uniform vec3 uSunCol, uSaltA, uSaltB, uBrine, uDriftCol;
uniform sampler2D tYard; uniform float uYard, uTown, uMirage, uOffice; uniform vec4 uPlace; uniform vec2 uAir; uniform float uCut; uniform vec4 uSeat; // uCut: the Cut goes down here (cut.js)   uAir: seen from the airship, Head Office stands where the town has it (uSeat)
 uniform vec4 uRoadA[${NROAD}], uRoadB[${NROAD}]; // the Terminus: its share, its roads
uniform vec4 uBoxC[${NBOX}], uBoxH[${NBOX}], uCarA[${NCAR}], uCarB[${NCAR}]; // shadow boxes: centre, half size; cars: x, z centre, half width, half length | top, underside
#define CB_NOISE tMacro
${THUNDER_GLSL}
${PANS_GLSL}
uniform float uPans; // part ten: the pan fields behind the town, 0..1
vec4 fetch(sampler2D t, vec2 p, float tile, vec2 g1, vec2 g2) { return textureGrad(t, p / tile, g1 / tile, g2 / tile); }
#define MACRO(p) texture2D(tMacro, p)
${PATTERN}

/** How much of the convoy lies between p and a far point along L: 0 nothing, 1 solid. Edges soften with distance like a real penumbra. */
float convoyBlock(vec3 p, vec3 L, float wide) {
  vec3 inv = 1.0 / (L + vec3(1e-5)); float s = 1.0;
  for (int i = 0; i < ${NBOX}; i++) { vec3 n = (uBoxC[i].xyz - p) * inv, k = abs(inv) * uBoxH[i].xyz; float tN = max(max(n.x - k.x, n.y - k.y), n.z - k.z), tF = min(min(n.x + k.x, n.y + k.y), n.z + k.z), d = tF - max(tN, 0.0); s *= 1.0 - smoothstep(0.0, 0.35 + max(tN, 0.0) * wide, d); }
  return 1.0 - s;
}
/** Share of the sky hidden by the vehicles standing on the salt around p. */
float convoyCover(vec3 p) {
  float open = 1.0;
  for (int i = 0; i < ${NCAR}; i++) { float dx = abs(p.x - uCarA[i].x) - uCarA[i].z, dz = abs(p.z - uCarA[i].y) - uCarA[i].w, H = uCarB[i].x; if (dx > 60.0 || dz > 14.0) continue; float a = max(dx, 0.0), b = max(dz, 0.0); float wall = 0.5 * (1.0 - a / sqrt(a * a + H * H)); float c = mix(0.93, wall, smoothstep(-1.8, 0.5, dx)); open *= 1.0 - c * (1.0 - smoothstep(-1.0, H * 0.9, dz)); }
  return 1.0 - open;
}

/** Sunlight or moonlight on the ground at g: the shadow map where it reaches, boxes beyond it. */
float sunAt(vec3 g, vec3 L) {
  if (uAir.x > 0.0) return 1.0;
  float know = 0.0, sun = 1.0;
  #ifdef HP_SUN_SHADOW
  vec2 sm = hpSunShadow2(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, vDirectionalShadowCoord[0].xyz, vec3(0.0, 1.0, 0.0)); sun = sm.x; know = sm.y;
  #endif
  float reach = 26.0 / max(L.y, 0.05) * length(L.xz) + 12.0;
  if (know < 0.999 && abs(g.x) < reach + 40.0) sun = mix(1.0 - convoyBlock(g, L, 0.012), sun, know);
  return sun;
}

// ── The Char.
float ggx(float nh, float r) { float a = r * r; a *= a; float d = nh * nh * (a - 1.0) + 1.0; return a / (PI * d * d); }
/** Black glass in curled plates, split by cracks; ash and grit lie in the hollows and in long drifts; in hot patches the cracks glow, and here and there a fissure is open.
    ash: ash already lying on the salt just before the border. */
vec3 charGround(vec2 P, vec3 V, vec3 L, float dist, vec4 wide, vec4 mac, vec2 warp, vec2 g1, vec2 g2, float fine, float px, float edge) {
  vec4 c = fetch(tChar, uvA(P, warp), ${f1(TILE.crust)}, g1, g2); float gf = smoothstep(60.0, 5.0, dist); vec4 gr = vec4(0.5); if (gf > 0.0) gr = fetch(tGrain, vec2(P.x, P.y - uScroll.y) + warp * 0.13, ${f1(TILE.grain)}, g1, g2);
  #if Q > 0
  { float k = pickOf(wide, mac); if (k > 0.001) { vec4 t = fetch(tChar, uvB(P, warp), ${f1(TILE.crustB)}, g1.yx, g2.yx); t.xy = t.yx; c = mix(c, t, k); } }
  #endif
  vec2 slope = (c.xy * 2.0 - 1.0) * mix(0.95, 0.60, smoothstep(10.0, 140.0, dist)); float hgt = c.b, crack = c.a, heat = heatOf(wide, mac);
  // Ash: long drifts along the way of travel, hollows, crushed lanes. It is what makes the ground race by.
  float drift = fetch(tMacro, vec2(P.x * 2.3, P.y - uScroll2.y), ${f1(TILE.drift)}, g1, g2).b, patchy = fetch(tMacro, vec2(P.x, P.y - uScroll2.y).yx * 2.0 + 13.0, ${f1(TILE.drift)}, g1.yx * 2.0, g2.yx * 2.0).a, grit = smoothstep(0.56, 0.86, patchy * 0.55 + drift * 0.30 + mac.b * 0.22 + (0.5 - hgt) * 0.55 + (gr.b - 0.5) * 0.22 * gf);
  float lane = 0.0, bed = 0.0, ruts = 0.5; if (P.y > uFront.x && abs(P.x) < 11.5) {
    float ax = abs(P.x) + (mac.b - 0.5) * 0.30 + (gr.b - 0.5) * 0.10, wideL = smoothstep(uFront.y - 0.6, uFront.y + 0.6, P.y), ends = smoothstep(uFront.x, uFront.x + 2.0, P.y), cx = mix(${f1(LANE.x)}, ${f1(LANE.xWide)}, wideL), hw = mix(${f1(LANE.half)}, ${f1(LANE.halfWide)}, wideL);
    lane = smoothstep(0.12, -0.12, abs(ax - cx) - hw) * ends; bed = smoothstep(cx - hw + 0.25, cx - hw - 0.35, ax) * ends; ruts = fetch(tMacro, vec2(P.x * 26.0, P.y - uScroll2.y), ${f1(TILE.drift)}, vec2(0.0), g1 + g2).b; float hx = (ax - cx - hw - 0.45) / 0.55, heap = exp(-hx * hx) * ends;
    slope = mix(slope, slope * 0.2 + vec2((ruts - 0.5) * 0.5, 0.0), max(lane, bed * 0.7)); slope.x += sign(P.x) * hx * heap * 0.42; grit = max(grit, max(lane * (0.72 + 0.28 * ruts), max(bed * (0.35 + 0.5 * ruts), heap))); crack *= 1.0 - max(lane, bed * 0.8); }
  slope += (gr.xy * 2.0 - 1.0) * gf * mix(0.10, 0.62, grit); vec3 N = normalize(vec3(slope.x, 1.0, slope.y)), g = vec3(P.x, 0.0, P.y); float NV = max(dot(N, V), 0.03);
  vec3 glass = mix(vec3(0.014, 0.015, 0.018), vec3(0.030, 0.026, 0.024), mac.a), ash = mix(vec3(0.105, 0.101, 0.100), vec3(0.058, 0.054, 0.053), mac.r) * (0.62 + 0.62 * gr.a) * uAsh, alb = mix(glass, ash, grit); alb *= 1.0 - 0.85 * smoothstep(0.45, 1.0, crack);
  float rough = mix(mix(0.16, 0.34, mac.r), 0.90, grit); rough = mix(rough, 0.42, (1.0 - grit) * smoothstep(12.0, 160.0, dist) * 0.55); // facets too small to see widen the gloss
  float sun = sunAt(g, L), cover = abs(P.x) < 90.0 ? convoyCover(g) : 0.0, nl = max(dot(N, L), 0.0);
  #if Q > 1
  if (dist < 45.0) { vec2 q = P + L.xz / max(L.y, 0.12) * 0.045; nl *= 1.0 - 0.7 * smoothstep(0.02, 0.18, fetch(tChar, uvA(q, warp), ${f1(TILE.crust)}, g1, g2).b - hgt - 0.05) * smoothstep(45.0, 25.0, dist) * step(pickOf(wide, mac), 0.5); }
  #endif
  vec3 amb = PI * textureLod(tEnv, N, uEnvLod).rgb * uEnvGain * (1.0 - cover), E = uSunCol * nl * sun + amb, H = normalize(L + V), spec = vec3(0.0); float fr = 1.0 - max(dot(V, H), 0.0);
  spec += uSunCol * sun * nl * (0.05 + 0.95 * pow(fr, 5.0)) * min(ggx(max(dot(N, H), 0.0), max(rough, 0.2)), 40.0) * 0.25 / max(nl * NV * 1.6 + 0.12, 0.12);
  #if NUM_POINT_LIGHTS > 0
  { vec3 vp = (viewMatrix * vec4(g, 1.0)).xyz, vn = normalize(mat3(viewMatrix) * N), vv = normalize(-vp); IncidentLight il;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_POINT_LIGHTS; i ++) { getPointLightInfo(pointLights[ i ], vp, il); E += il.color * max(dot(vn, il.direction), 0.0); spec += il.color * (1.0 - grit) * 0.06 * min(ggx(max(dot(vn, normalize(il.direction + vv)), 0.0), rough + 0.12), 12.0); }
  #pragma unroll_loop_end
  }
  #endif
  // The sky in the glass: strongest at a low angle, broken up by the plates.
  vec3 R = reflect(-V, N); R.y = max(R.y, 0.012 + 0.25 * max(-R.y, 0.0)); R = normalize(R); float F = 0.045 + 0.955 * pow(1.0 - NV, 5.0) * (1.0 - 0.85 * sqrt(rough)); vec3 refl = textureLod(tEnv, R, 0.6 + rough * 5.5).rgb * uEnvGain;
  #if Q > 0
  if (abs(P.x) < 60.0) { float hit = convoyBlock(g, R, 0.05 + rough * 0.4); refl *= 1.0 - hit * 0.88; }
  #endif
  vec3 col = alb * E * RECIPROCAL_PI + spec * (1.0 - 0.9 * grit) + refl * F * (1.0 - 0.92 * grit);
  #if Q > 0
  // Splinters that catch the moon.
  { float still = smoothstep(3.0, 0.6, length(uBlur) / max(px, 1e-4)), lobe = exp(-(1.0 - max(H.y, 0.0)) * 3.0) * sun * uGlint; if (still * lobe > 0.02 && dist < 600.0) { float l = log2(max(fine, 0.0012) / 0.0052), l0 = floor(l); vec2 q = vec2(P.x, P.y - uScroll.y); float s0 = textureLod(tGrain, q / (${f1(TILE.grain)} * exp2(l0)) + 0.37, 0.0).b, s1 = textureLod(tGrain, q / (${f1(TILE.grain)} * exp2(l0 + 1.0)) + 0.37, 0.0).b; col += uSunCol * mix(smoothstep(0.985, 1.0, s0), smoothstep(0.985, 1.0, s1), l - l0) * lobe * still * 0.40; } }
  #endif
  // Fire below: cracks in hot patches, breathing slowly, and open fissures that wander over the plain beside the route.
  float beat = 0.80 + 0.20 * sin(uTime * 0.9 + mac.r * 21.0 + mac.a * 9.0), k = heat * beat * (1.0 - 0.55 * grit); vec3 deep = vec3(1.0, 0.045, 0.004), hot = vec3(1.0, 0.22, 0.025);
  float cr = crack * crack; vec3 fire = (deep * (cr * 0.85 + crack * 0.05) + hot * cr * cr * 1.3 * heat * heat) * k;
  float off = smoothstep(13.0, 24.0, abs(P.x)); if (off > 0.0) {
    #define SOFTMAC(q) textureLod(tMacro, vec2((q).x, (q).y - uScroll.z) / ${f1(TILE.macro)}, lodF).r
    float lodF = max(2.4, log2(px / 0.41)), e = 1.7 + px, v = SOFTMAC(P), vx = SOFTMAC(P + vec2(e, 0.0)), vz = SOFTMAC(P + vec2(0.0, e)), gl = length(vec2(vx - v, vz - v)) / e; v += (hgt - 0.5) * 0.006 + (gr.b - 0.5) * 0.002 * gf;
    float d = abs(v - 0.46) / max(gl, 0.003), torn = textureLod(tMacro, vec2(P.x, P.y - uScroll.z).yx * 2.0 / ${f1(TILE.macro)} + 0.37, max(lodF - 1.0, 0.0)).a, open = smoothstep(0.34, 0.60, torn) * smoothstep(0.36, 0.56, wide.g * 0.55 + mac.a * 0.12 + wide.a * 0.33) * smoothstep(0.004, 0.012, gl) * off, w = 0.08 + 0.75 * torn * torn * mac.a, soft = max(px * 0.8, 0.08), line = smoothstep(w + soft, max(w - soft, 0.0), d) * min(1.0, 2.6 * w / max(px, 0.01));
    fire += open * beat * (mix(deep * 1.5, hot * 3.0, smoothstep(w, 0.0, d) * smoothstep(0.30, 0.70, mac.a)) * line * (0.65 + 0.7 * gr.b) + deep * exp(-d / 1.1) * (0.02 + 3.6 * alb.r) * 0.5 * (0.35 + 0.65 * max(N.y, 0.0)) + deep * F * exp(-d / 4.0) * 0.35 * (1.0 - grit)); }
  fire *= mix(0.35, 1.0, smoothstep(-40.0, 60.0, edge)); return col + fire * uFire;
}

/** Ash racing low over the glass, then the haze. */
vec3 charFinish(vec3 col, vec2 P, vec2 g1, vec2 g2, vec3 ray, vec3 V, vec3 L) {
  if (uDrift > 0.01) { vec2 dp = vec2(P.x - uScroll2.z, P.y - uScroll2.w); float d1 = fetch(tMacro, dp.yx * vec2(0.55, 2.1), ${f1(TILE.drift)}, (g1 + g2).yx * 0.6, vec2(0.0)).a, d2 = textureLod(tMacro, dp.yx * vec2(0.16, 0.5) / ${f1(TILE.drift)} + 0.31, 1.0).r, dr = smoothstep(0.50, 0.95, d1 * 0.62 + d2 * 0.5) * uDrift; col = mix(col, uDriftCol * (uSunCol * 0.16 + PI * textureLod(tEnv, vec3(0.0, 1.0, 0.0), uEnvLod).rgb * uEnvGain) * RECIPROCAL_PI, dr * 0.6); }
  return atmoApply(col, ray);
}

// ── The Terminus: rolled hardpan, stained and oiled, with the last of the salt in it; roads of ballast, sleepers and rails run off in bundles (sidings.js).
/** Where the yard has already come through while it dissolves in. */
/** Head Office stands on the same rolled hardpan, in a ragged apron round the tower, and so do its railways. */
float officeOf(vec2 P, vec4 mac) {
  float r = (mac.r - 0.5) * 34.0 + (mac.a - 0.5) * 12.0, k = smoothstep(5.0, -4.0, length(max(abs(P - vec2(0.0, -22.0)) - vec2(22.0, 126.0), 0.0)) - 52.0 + r);
  for (int i = 0; i < ${NROAD}; i++) { if (uRoadB[i].z <= 0.0) continue; vec2 o = P - uRoadA[i].xy; float s = dot(o, vec2(-uRoadA[i].w, uRoadA[i].z)), t = dot(o, uRoadA[i].zw), w = (uRoadB[i].x - 1.0) * uRoadB[i].y, far = length(max(vec2(max(-s, s - w), max(-t, t - uRoadB[i].z)), 0.0)), wide = step(2.5, uRoadB[i].x); k = max(k, smoothstep(3.0, -2.0, far - mix(4.5, 20.0, wide) + r * mix(0.12, 0.6, wide))); }
  return uOffice * k;
}
/** From the world to the metres of Head Office, for places and for directions. */
vec2 seated(vec2 v) { return vec2(uSeat.x * v.x + uSeat.y * v.y, uSeat.x * v.y - uSeat.y * v.x); }
float yardOf(vec4 wide, vec4 mac) { return smoothstep(0.0, 0.16, uYard * 1.16 - (mac.r * 0.45 + mac.a * 0.35 + mac.b * 0.20)); }
vec3 yardGround(vec2 P, vec3 V, vec3 L, float dist, vec4 wide, vec4 mac, vec2 g1, vec2 g2, float px, vec3 ray) {
  float near = smoothstep(90.0, 8.0, dist); vec4 a = fetch(tYard, P, 8.0, g1, g2), b = fetch(tYard, P.yx * vec2(1.0, -1.0) + 3.7, 37.0, g1.yx, g2.yx);
  #define YTAP(q, l) textureLod(tMacro, (q), l)
  float lm = max(0.0, log2(px / 0.9)); vec4 m1 = YTAP(P / 460.0 + 0.13, lm - 1.1), m2 = YTAP(P.yx / 97.0 + 0.41, lm + 1.1); // stains stand still in the world: they do not use the scroll
  float tone = (a.b - 0.5) * mix(0.6, 1.0, near) + (b.b - 0.5) * 0.7; vec2 slope = (a.xy * 2.0 - 1.0) * 0.75 * mix(0.35, 1.0, near) + (b.yx * 2.0 - 1.0) * 0.22;
  vec3 alb = mix(vec3(0.320, 0.264, 0.196), vec3(0.190, 0.162, 0.128), smoothstep(0.25, 0.80, m1.r * 0.6 + m2.a * 0.4)); alb *= 1.0 + 1.25 * tone;
  float salt = smoothstep(0.68, 0.98, m1.b * 0.42 + m2.r * 0.40 + (tone + 0.5) * 0.28); alb = mix(alb, vec3(0.60, 0.575, 0.53) * (0.9 + 0.5 * tone), salt * 0.62);
  float oil = 0.8 * smoothstep(0.55, 1.0, m2.g * 0.50 + m1.a * 0.50 - tone * 0.35), grime = 0.0, rough = mix(0.88, 0.70, 1.0 - salt), metal = 0.0, sheen = 0.0;
  // Hardcore spread round the yard itself, and tyre tracks of its road vehicles.
  { vec2 q = max(abs(P - vec2(0.0, -20.0)) - vec2(20.0, 124.0), 0.0); float d = length(q), hard = smoothstep(46.0, 14.0, d + (m2.r - 0.5) * 34.0); alb = mix(alb, vec3(0.235, 0.222, 0.208) * (0.42 + 1.05 * mix(0.5, a.a, near)), hard * 0.8); slope *= 1.0 - 0.4 * hard; oil = max(oil, 0.8 * hard * smoothstep(0.55, 1.0, m2.g)); }
  // Roads. Footprints are measured across and along each road, so distant ones fade into stripes instead of crawling.
  float bed = 0.0, sleeper = 0.0, rail = 0.0, side = 0.0; vec2 axis = vec2(0.0, -1.0);
  for (int i = 0; i < ${NROAD}; i++) {
    vec2 o = P - uRoadA[i].xy, dir = uRoadA[i].zw, nrm = vec2(-dir.y, dir.x); float t = dot(o, dir), s = dot(o, nrm), n = uRoadB[i].x, gap = uRoadB[i].y; if (t < 0.0 || t > uRoadB[i].z || s < -4.0 || s > n * gap + 4.0) continue;
    float k = clamp(floor(s / gap + 0.5), 0.0, n - 1.0), d = s - k * gap, fs = abs(dot(g1, nrm)) + abs(dot(g2, nrm)) + 1e-4, ft = abs(dot(g1, dir)) + abs(dot(g2, dir)) + 1e-4, ends = smoothstep(0.0, 5.0, min(t, uRoadB[i].z - t));
    float e = abs(d) + (m2.a - 0.5) * 0.5, w = 0.30 + fs * 0.5, bb = smoothstep(1.85 + w, 1.85 - w, e) * ends, all = clamp(fs / gap - 0.4, 0.0, 1.0); bb = mix(bb, 0.62 * ends, all);
    float st = abs(fract(t / 0.65) - 0.5) * 0.65, sw = 0.5 * ft, sl = mix(clamp((0.125 + sw * 0.5 - st) / max(sw, 0.012), 0.0, 1.0), 0.385, smoothstep(0.25, 0.60, ft)) * smoothstep(1.27 + fs * 0.5, 1.23 - fs * 0.5, abs(d));
    float rd = abs(abs(d) - 0.76), rw = 0.5 * fs + 0.004, r = clamp((0.036 + rw - rd) / (2.0 * rw), 0.0, 1.0) * min(1.0, 0.072 / fs + step(fs, 0.072)); r = mix(r, 0.026, all); if (bb <= bed * 0.999) continue;
    bed = bb; sleeper = sl * bb; rail = r * ends; axis = dir; side = exp(-d * d * 3.2) * (1.0 - all) + 0.4 * all; }
  if (bed > 0.002) {
    float h = mix(0.45, a.a, near); vec3 stone = mix(vec3(0.300, 0.285, 0.268), vec3(0.215, 0.160, 0.125), smoothstep(0.35, 0.8, m1.g)) * (0.38 + 1.15 * h) * mix(1.0, 0.55, side * smoothstep(0.3, 0.8, m2.b));
    #if Q > 0
    if (near > 0.02) { float e = 0.011; vec2 dh = vec2(fetch(tYard, P + vec2(e, 0.0), 8.0, g1, g2).a, fetch(tYard, P + vec2(0.0, e), 8.0, g1, g2).a) - h; slope = mix(slope, -dh * 1.7 * near, bed * (1.0 - sleeper)); }
    #endif
    vec3 wood = mix(vec3(0.115, 0.092, 0.074), vec3(0.190, 0.170, 0.150), m2.r) * (0.75 + 0.9 * (tone + 0.5) * 0.6); alb = mix(alb, mix(stone, wood, sleeper * smoothstep(0.95, 0.55, h)), bed); oil *= 1.0 - 0.6 * bed; salt *= 1.0 - bed; }
  float wet = smoothstep(0.865, 0.905, m2.g * 0.55 + m1.g * 0.45 - tone * 0.12) * (1.0 - bed) * uWet; // rain and oil standing in the low places
  alb *= mix(vec3(1.0), vec3(0.34, 0.32, 0.31), oil * 0.85); rough = mix(rough, 0.42, oil * 0.7); alb = mix(alb, vec3(0.045, 0.040, 0.036), wet); slope *= 1.0 - 0.97 * wet;
  vec3 N = normalize(vec3(slope.x, 1.0, slope.y)), g = vec3(P.x, 0.0, P.y), H = normalize(L + V); float NV = max(dot(N, V), 0.03), nl = max(dot(N, L), 0.0), sun = sunAt(g, L), cover = abs(P.x) < 90.0 ? convoyCover(g) : 0.0;
  vec3 amb = PI * textureLod(tEnv, N, uEnvLod).rgb * uEnvGain * (1.0 - cover), E = uSunCol * nl * sun + amb; float fr = pow(1.0 - max(dot(V, H), 0.0), 5.0);
  #if NUM_POINT_LIGHTS > 0
  { vec3 vp = (viewMatrix * vec4(g, 1.0)).xyz, vn = normalize(mat3(viewMatrix) * N); IncidentLight il;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_POINT_LIGHTS; i ++) { getPointLightInfo(pointLights[ i ], vp, il); E += il.color * max(dot(vn, il.direction), 0.0); }
  #pragma unroll_loop_end
  }
  #endif
  vec3 col = alb * E * RECIPROCAL_PI + uSunCol * sun * nl * (0.04 + 0.96 * fr) * min(ggx(max(dot(N, H), 0.0), rough), 20.0) * 0.25 / max(nl * NV * 1.6 + 0.15, 0.15);
  if (wet + oil > 0.01) { vec3 R = reflect(-V, N); R.y = max(R.y, 0.02); float F = 0.03 + 0.97 * pow(1.0 - NV, 5.0); vec3 refl = textureLod(tEnv, normalize(R), mix(3.2, 0.3, wet)).rgb * uEnvGain;
    #if Q > 0
    if (abs(P.x) < 90.0) refl *= 1.0 - 0.85 * convoyBlock(g, normalize(R), 0.06);
    #endif
    col += refl * F * max(wet, oil * 0.35); }
  if (rail > 0.001) { // the running surface is polished: it shows the sky, brightest towards the sun
    vec3 up = vec3(0.0, 1.0, 0.0), R = reflect(-V, up), T = vec3(axis.x, 0.0, axis.y); R = normalize(vec3(R.x, max(R.y, 0.03), R.z)); float al = dot(H, T), an = exp(-al * al * 90.0) * max(H.y, 0.0); vec3 steel = textureLod(tEnv, R, 1.6).rgb * uEnvGain * vec3(0.60, 0.57, 0.54); steel = mix(steel, vec3(dot(steel, vec3(0.2126, 0.7152, 0.0722))), 0.65) + uSunCol * sun * an * 1.3; col = mix(col, steel, rail); }
  return atmoApply(col, ray);
}

// ── Basin Nine: streets of trodden salt and grey dust between the houses, coal-black round the boilers, the railway beside the halt. Past its edge the salt goes on, laid out in evaporation pans.
/** The town's own metres: seen from Head Office it lies turned and far off (town.js, placement()). */
vec2 inTown(vec2 P) { P -= uPlace.zw; return vec2(uPlace.x * P.x - uPlace.y * P.y, uPlace.y * P.x + uPlace.x * P.y); }
vec2 turned(vec2 v) { return vec2(uPlace.x * v.x - uPlace.y * v.y, uPlace.y * v.x + uPlace.x * v.y); }
/** Where the town's own ground lies: a ragged oval. */
float townOf(vec2 P, vec4 mac) { return uTown * smoothstep(1.05, 0.93, length((P + vec2(0.0, 48.0)) / vec2(256.0, 330.0)) + (mac.r - 0.5) * 0.16 + (mac.a - 0.5) * 0.06); }
/** P: in the town's metres, W: in the world's. */
${RIME_GLSL}
vec3 townGround(vec2 P, vec2 W, vec3 V, vec3 L, float dist, vec2 g1, vec2 g2, float px, vec3 ray) {
  float near = smoothstep(90.0, 8.0, dist); vec4 a = fetch(tYard, P, 8.0, g1, g2), b = fetch(tYard, P.yx * vec2(1.0, -1.0) + 3.7, 37.0, g1.yx, g2.yx); float lm = max(0.0, log2(px / 0.9)); vec4 m1 = textureLod(tMacro, P / 310.0 + 0.23, lm - 0.6), m2 = textureLod(tMacro, P.yx / 71.0 + 0.17, lm + 1.4);
  float tone = (a.b - 0.5) * mix(0.6, 1.0, near) + (b.b - 0.5) * 0.6; vec2 slope = (a.xy * 2.0 - 1.0) * 0.55 * mix(0.35, 1.0, near) + (b.yx * 2.0 - 1.0) * 0.15;
  vec3 alb = mix(vec3(0.575, 0.535, 0.475), vec3(0.420, 0.375, 0.315), smoothstep(0.30, 0.85, m1.r * 0.6 + m2.a * 0.4)) * (1.0 + 0.8 * tone); alb = mix(alb, vec3(0.70, 0.68, 0.64), 0.7 * smoothstep(0.62, 0.95, m1.b * 0.45 + m2.r * 0.40 + tone * 0.3)); float rough = 0.9;
  { float s = abs(P.x) - 39.5, k = floor(s / 28.5 + 0.5), d = abs(s - k * 28.5), w = 0.05 + px * 0.6; if (s > -6.0) { float rut = smoothstep(w + 0.16, 0.16 - w, abs(d - 0.8)) * (1.0 - smoothstep(0.4, 1.2, px)); alb *= 1.0 - 0.24 * rut * smoothstep(0.2, 0.6, m2.b); alb *= 1.0 + 0.10 * smoothstep(2.6, 1.2, d); } } // the middle of a street is worn pale, with two ruts
  { vec2 q = abs(P - vec2(48.0, -68.0)) - vec2(24.0, 30.0); float d = length(max(q, 0.0)), soot = smoothstep(16.0, 1.0, d + (m2.r - 0.5) * 16.0); alb *= mix(vec3(1.0), vec3(0.22, 0.21, 0.20), soot * 0.9); q = abs(P - vec2(-82.0, -62.0)) - vec2(62.0, 27.0); d = length(max(q, 0.0)); float brine = smoothstep(8.0, 0.0, d) * smoothstep(0.52, 0.66, m2.g * 0.6 + m1.a * 0.4); alb = mix(alb, vec3(0.27, 0.22, 0.17), brine * 0.8); rough = mix(rough, 0.25, brine); slope *= 1.0 - 0.8 * brine; }
  float bed = 0.0, rail = 0.0; if (P.y > 56.0 && P.x > 29.0 && P.x < 45.0) { float d = P.x - ${f1(LINE_X)}; d = d > 2.8 ? d - 5.6 : d; float t = P.y, w = 0.30 + px * 0.5; bed = smoothstep(1.85 + w, 1.85 - w, abs(d) + (m2.a - 0.5) * 0.5); float st = abs(fract(t / 0.65) - 0.5) * 0.65, sl = mix(smoothstep(0.125 + px, 0.125 - px, st), 0.385, smoothstep(0.2, 0.6, px)) * step(abs(d), 1.25); alb = mix(alb, mix(vec3(0.27, 0.25, 0.23) * (0.4 + 1.1 * mix(0.45, a.a, near)), vec3(0.15, 0.125, 0.10), sl), bed); rail = clamp((0.036 + px * 0.25 - abs(abs(d) - 0.76)) / max(px * 0.5, 0.01), 0.0, 1.0) * min(1.0, 0.072 / px); }
  { float fr = rimeShare(W, m1.r) * smoothstep(0.20, 0.55, m2.r * 0.5 + a.b * 0.3 + 0.30); alb = mix(alb, RIME_WHITE * (0.92 + 0.3 * tone), fr * 0.93); rough = mix(rough, 0.85, fr); alb *= 1.0 - 0.4 * uRime.z * uRime.y * (1.0 - fr); } // part nine
  float pool = 0.0; if (uRime.w > 0.0) { pool = uRime.w * smoothstep(0.62, 0.34, m2.r * 0.55 + (tone + 0.5) * 0.35 + m1.a * 0.20); alb *= 1.0 - uRime.w * (0.34 + 0.30 * pool); rough = mix(rough, mix(0.42, 0.10, pool), uRime.w); slope *= 1.0 - 0.95 * pool; } // part ten: it rains
  vec3 N = normalize(vec3(slope.x, 1.0, slope.y)), g = vec3(W.x, 0.0, W.y), H = normalize(L + V); float NV = max(dot(N, V), 0.03), nl = max(dot(N, L), 0.0), sun = sunAt(g, L), cover = abs(W.x) < 90.0 ? convoyCover(g) : 0.0;
  vec3 amb = PI * textureLod(tEnv, N, uEnvLod).rgb * uEnvGain * (1.0 - 0.6 * cover) * vec3(1.02, 0.97, 0.88), E = uSunCol * nl * sun + amb; float fr = pow(1.0 - max(dot(V, H), 0.0), 5.0); vec3 col = alb * E * RECIPROCAL_PI + uSunCol * sun * nl * (0.04 + 0.96 * fr) * min(ggx(max(dot(N, H), 0.0), rough), 20.0) * 0.25 / max(nl * NV * 1.6 + 0.15, 0.15);
  if (rough < 0.6) { vec3 R = reflect(-V, N); R.y = max(R.y, 0.02); col += textureLod(tEnv, normalize(R), 1.5).rgb * uEnvGain * (0.03 + 0.97 * pow(1.0 - NV, 5.0)) * (1.0 - rough); } if (rail > 0.001) { vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0)); R.y = max(R.y, 0.03); col = mix(col, textureLod(tEnv, normalize(R), 1.6).rgb * uEnvGain * 0.55, rail); }
  return col;
}
/** Heat over open ground: seen very flat, far away, it mirrors the sky and swims. */
vec3 mirage(vec3 col, vec3 ray, float dist) { if (uMirage <= 0.0 || dist < 160.0) return col; vec3 d = ray / dist; float sw = textureLod(tMacro, vec2(atan(d.x, d.z) * 3.1, uTime * 0.021), 0.0).a + 0.6 * textureLod(tMacro, vec2(atan(d.x, d.z) * 11.0 + 0.3, uTime * 0.047 + 0.5), 0.0).g; float k = uMirage * smoothstep(0.0165, 0.0035, -d.y + (sw - 0.8) * 0.007) * smoothstep(160.0, 420.0, dist); vec3 R = normalize(vec3(d.x, abs(d.y) + 0.004, d.z)); return mix(col, atmoSky(thunderhead(skyColor(R), R), R), k * 0.85); }

${HOLE_GLSL}
void main() {
  if (uCut > 0.5 && cutHole(toCut(vPos.xz))) discard;
  vec3 ray = vPos - cameraPosition; float dist = length(ray); vec3 V = -ray / max(dist, 1e-4), L = uAtmo[2].xyz;

  // Pixel footprint on the ground plus the distance travelled while the shutter is open, as one ellipse. Handing its axes to the
  // anisotropic filter blurs the salt along the direction of travel for free.
  vec2 a = dFdx(vPos.xz), b = dFdy(vPos.xz); float xx = a.x * a.x + b.x * b.x, y0 = a.y * a.y + b.y * b.y, x0 = xx, yy = y0 + uBlur.y * uBlur.y, xy = a.x * a.y + b.x * b.y + uBlur.x * uBlur.y; xx += uBlur.x * uBlur.x; float h = 0.5 * (xx - yy), m = 0.5 * (xx + yy), r = sqrt(h * h + xy * xy) + 1e-12;
  vec2 e = h > 0.0 ? vec2(h + r, xy) : vec2(xy, r - h); e /= max(length(e), 1e-9); vec2 g1 = e * sqrt(m + r), g2 = vec2(-e.y, e.x) * sqrt(max(m - r, 1e-12)); float fine = sqrt(max(m - r, 1e-12)), px = sqrt(max(x0, y0));

  // Large-scale character of the flat.
  vec2 P = vPos.xz; vec4 wide = wideAt(P), mac = macroAt(P); vec2 warp = warpOf(wide, mac);
  float yd = 0.0; vec3 yard = vec3(0.0); if (uYard > 0.0) { yd = uYard >= 1.0 ? 1.0 : yardOf(wide, mac); if (yd > 0.0) yard = yardGround(P, V, L, dist, wide, mac, g1, g2, px, ray); if (yd >= 1.0) { gl_FragColor = vec4(yard, 1.0); return; } }
  if (uOffice > 0.0) { bool far = uAir.y > 0.0; vec2 O = far ? seated(P) + uSeat.zw : P; yd = officeOf(O, mac); if (yd > 0.0) yard = yardGround(O, V, L, dist, wide, mac, far ? seated(g1) : g1, far ? seated(g2) : g2, px, ray); if (yd >= 1.0) { gl_FragColor = vec4(yard, 1.0); return; } }
  vec2 T = P; if (uTown > 0.0) T = inTown(P);
  float tn = 0.0; vec3 town = vec3(0.0); if (uTown > 0.0) { tn = townOf(T, mac) * (1.0 - yd); if (tn > 0.0) town = atmoApply(mirage(townGround(T, P, V, L, dist, turned(g1), turned(g2), px, ray), ray, dist), ray); if (tn >= 0.999) { gl_FragColor = vec4(town, 1.0); return; } }
  float ch = 0.0; vec3 burnt = vec3(0.0);
  if (uBiome.y + uBiome.z > 0.0) { ch = charOf(P, wide, mac, 0.35 + px); float into = uBiome.y > uBiome.z ? uBiome.x - P.y : P.y - uBiome.x; if (min(uBiome.y, uBiome.z) > 0.0) into = 1e5; if (ch > 0.0) burnt = charGround(P, V, L, dist, wide, mac, warp, g1, g2, fine, px, into); if (ch >= 1.0) { gl_FragColor = vec4(mix(mix(charFinish(burnt, P, g1, g2, ray, V, L), yard, yd), town, tn), 1.0); return; } }

  // Crust: two copies of the scan-like ridge network, chosen by patches.
  vec2 pa = uvA(P, warp), pb = uvB(P, warp); float pick = pickOf(wide, mac); vec4 cr = vec4(0.0); vec2 nc = vec2(0.0);
  if (pick < 0.999) { vec4 t = fetch(tCrust, pa, ${f1(TILE.crust)}, g1, g2); cr += t * (1.0 - pick); nc += (t.xy * 2.0 - 1.0) * (1.0 - pick); }
  if (pick > 0.001) { vec4 t = fetch(tCrust, pb, ${f1(TILE.crustB)}, g1.yx, g2.yx); cr += t * pick; nc += (t.yx * 2.0 - 1.0) * pick; }
  float hgt = cr.b, grainFade = smoothstep(70.0, 6.0, dist); vec4 gr = vec4(0.5); if (grainFade > 0.0) gr = fetch(tGrain, vec2(P.x, P.y - uScroll.y) + warp * 0.13, ${f1(TILE.grain)}, g1, g2);
  float pits = 1.0; vec2 slope = nc * 1.12 + (gr.xy * 2.0 - 1.0) * 0.5 * grainFade;
  #ifdef RELIEF
  float close = smoothstep(9.0, 1.2, dist); { vec4 mg = fetch(tGrain, vec2(P.x, P.y - uScroll.y) * 4.0 + 0.7, ${f1(TILE.grain)}, g1 * 4.0, g2 * 4.0); slope += ((gr.xy * 2.0 - 1.0) * 0.55 + (mg.xy * 2.0 - 1.0) * 0.75) * close; pits = mix(1.0, (0.70 + 0.42 * gr.b) * (0.80 + 0.30 * mg.b), close); } // popcorn crust and single crystals
  #endif

  // Behind the plough: a scraped bed, lanes crushed by the crawler tracks, and loose salt heaped along both edges.
  float lane = 0.0, bed = 0.0, heap = 0.0, ruts = 0.0; if (P.y > uFront.x && abs(P.x) < 11.5) {
    float ax = abs(P.x) + (mac.b - 0.5) * 0.30 + (gr.b - 0.5) * 0.10, sgn = sign(P.x), wideL = smoothstep(uFront.y - 0.6, uFront.y + 0.6, P.y), ends = smoothstep(uFront.x, uFront.x + 2.0, P.y), cx = mix(${f1(LANE.x)}, ${f1(LANE.xWide)}, wideL), hw = mix(${f1(LANE.half)}, ${f1(LANE.halfWide)}, wideL);
    lane = smoothstep(0.12, -0.12, abs(ax - cx) - hw) * ends; bed = smoothstep(cx - hw + 0.25, cx - hw - 0.35, ax) * ends; float hx = (ax - cx - hw - 0.45) / 0.55; heap = exp(-hx * hx) * ends;
    ruts = fetch(tMacro, vec2(P.x * 26.0, P.y - uScroll2.y), ${f1(TILE.drift)}, vec2(0.0), g1 + g2).b; slope = mix(slope, slope * 0.25 + vec2((ruts - 0.5) * 0.55, 0.0), lane); slope = mix(slope, slope * 0.45 + vec2((ruts - 0.5) * 0.22, 0.0), bed); slope.x += sgn * hx * heap * 0.42; slope += (gr.xy * 2.0 - 1.0) * heap * 0.7; hgt = mix(hgt, 0.10 + 0.05 * ruts, max(lane, bed * 0.7)) + heap * 0.16;
  }

  // Old tyre marks: pairs of wheel tracks wandering along the route, broken up where the crust healed.
  float mark = 0.0;
  #if Q > 0
  if (abs(P.x) > 11.0 && abs(P.x) < 75.0) { float k = (P.y - uScroll.w) * ${f1(+((Math.PI * 2) / TILE.wide).toFixed(8))}, w = 0.03 + px * 0.6; vec4 x = vec4(19.0 + 5.0 * sin(k * 3.0) + 2.0 * sin(k * 7.0 + 1.0), -23.0 + 7.0 * sin(k * 2.0 + 2.0) + 2.5 * sin(k * 9.0), 47.0 + 14.0 * sin(k * 2.0 + 4.0), -52.0 + 11.0 * sin(k * 4.0 + 1.0)); vec4 d = abs(abs(P.x - x) - 0.98) - 0.17; vec4 m = smoothstep(vec4(w), vec4(-w), d); mark = max(max(m.x, m.y), max(m.z, m.w)) * (1.0 - uTown) * smoothstep(0.25, 0.55, mac.a) * (1.0 - smoothstep(0.35, 1.0, px)); slope *= 1.0 - 0.6 * mark; hgt = mix(hgt, 0.12, mark * 0.7); }
  #endif

  // Brine: shallow basins where water stands between the ridges, with a damp rim.
  float basin = basinOf(wide, mac) * uWet, level = mix(-0.12, 0.34, basin), band = 0.018 + min(px * 0.5, 0.16);
  float water = smoothstep(level + band, level - band, hgt) * step(0.001, basin) * (1.0 - 0.35 * lane) * (1.0 - 0.8 * bed), damp = max(smoothstep(level + 0.22 + band, level - 0.02, hgt) * step(0.001, basin), lane * 0.42);

  // Beyond the town the brine is led into pans, forty metres by seventy, with low dykes of salt between them.
  float dyke = 0.0, tint = 0.0; if (uTown > 0.0) { vec2 c = vec2((abs(T.x) - 290.0) / 46.0, T.y / 74.0), i = floor(c), f = fract(c), q = min(f, 1.0 - f) * vec2(46.0, 74.0); float h = fract(sin(dot(i, vec2(127.1, 311.7)) + step(0.0, T.x) * 9.0) * 43758.5453); if (uPans < 0.5 && c.x > 0.0 && c.x < 11.0 && abs(T.y) < 900.0 && h > 0.10) { float e = min(q.x, q.y) + (gr.b - 0.5) * 0.5 * grainFade + (mac.a - 0.5) * 1.6, w = 0.12 + px * 0.6; dyke = uTown * smoothstep(1.5 + w, 1.5 - w, e); water = mix(water, h > 0.30 ? 0.96 : 0.0, uTown * (1.0 - dyke)); water *= 1.0 - dyke; tint = h * uTown * (1.0 - dyke); slope *= 1.0 - 0.7 * tint; } }

  // Part ten: the same thing out behind the town, as far as one sees: clay banks with a crust along the brine, white pans, pink ones, mirrors, some with the salt just coming (pans.js).
  float clay = 0.0, rosy = 0.0, snow = 0.0, muddy = 0.0; if (uPans > 0.0) { vec2 q = panAt(P + (mac.ra - 0.5) * vec2(1.4, 1.0)); float far = smoothstep(16.0, 90.0, px), w = 0.10 + px * 0.5, mix_ = mac.b * 0.6 + mac.r * 0.4;
    if (q.x >= 0.0) { float e = q.x + (gr.b - 0.5) * 0.35 * grainFade, in_ = smoothstep(BANK - w, BANK + w, e), h = q.y; clay = uPans * (1.0 - in_); float rim = in_ * smoothstep(BANK + 1.7 + w + mac.a, BANK + 0.2, e);
      float wet = h < 0.46 ? 1.0 : h < 0.56 ? smoothstep(0.50, 0.42, mix_ + 0.5 * (hgt - 0.25)) : 0.0; rosy = h > 0.56 && h < 0.68 ? 1.0 : h > 0.38 && h < 0.46 ? 0.7 : 0.0; muddy = h > 0.68 && h < 0.77 ? 1.0 : 0.0; snow = max(rim, h > 0.77 ? 1.0 : h > 0.46 && h < 0.56 ? 1.0 - wet : 0.0);
      wet = mix(wet * in_ * (1.0 - 0.8 * rim), 0.46, far); rosy = mix(rosy, 0.18, far) * in_; snow = mix(snow, 0.30, far) * in_; muddy *= in_ * (1.0 - far); water = mix(water, wet * 0.97, uPans); damp = mix(damp, wet * 0.5 + muddy, uPans); slope *= 1.0 - uPans * (0.45 + 0.3 * snow); tint = 0.0; }
    else if (q.x > -1.5) { clay = uPans; water *= 1.0 - uPans; } else water *= 1.0 - 0.6 * uPans; }

  // Colour.
  float age = clamp(mac.r * 0.55 + wide.r * 0.6 - 0.18, 0.0, 1.0); vec3 alb = mix(uSaltA, uSaltB, age * age * (3.0 - 2.0 * age)); alb *= 0.60 + 0.58 * cr.a + (gr.a - 0.5) * 0.30 * grainFade; alb *= (0.95 + 0.10 * mac.a) * pits;
  alb = mix(alb, alb * vec3(0.70, 0.675, 0.655), damp); alb = mix(alb, mix(uBrine, tint > 0.75 ? vec3(0.42, 0.21, 0.17) : vec3(0.30, 0.37, 0.35), step(0.3, tint)) * (0.8 + 0.4 * mac.a), water * 0.86); alb = mix(alb, uSaltA * 0.95, dyke); if (uPans > 0.0) { alb = mix(alb, uSaltA * (0.90 + 0.20 * cr.a) * (0.94 + 0.12 * mac.r), snow * uPans * (1.0 - water)); alb = mix(alb, mix(vec3(0.70, 0.40, 0.34), vec3(0.76, 0.55, 0.47), cr.a) * (0.85 + 0.3 * mac.a), rosy * uPans * (1.0 - 0.7 * water)); alb = mix(alb, vec3(0.40, 0.375, 0.32) * (0.7 + 0.5 * cr.a), muddy * uPans); alb = mix(alb, mix(vec3(0.36, 0.305, 0.235), vec3(0.62, 0.58, 0.51), smoothstep(0.42, 0.72, mac.b * 0.5 + cr.a * 0.3 + gr.a * 0.2)) * (0.75 + 0.45 * cr.a), clay); } alb *= 1.0 - lane * (0.16 + 0.24 * (1.0 - ruts)); alb *= 1.0 - bed * 0.10 * (0.5 + ruts); alb *= 1.0 - 0.17 * mark; alb = mix(alb, uSaltA * (0.86 + 0.2 * gr.a), heap * 0.7); if (uRime.y > 0.0) { float fr = rimeShare(P, mac.r); alb = mix(alb, RIME_WHITE * (0.9 + 0.3 * (cr.a - 0.5)), 0.85 * fr); water *= 1.0 - 0.8 * fr; }
  if (uRime.w > 0.0) { float low = smoothstep(0.42, 0.16, hgt + 0.25 * (mac.r - 0.5)) * (1.0 - 0.7 * clay); alb *= 1.0 - 0.36 * uRime.w * (1.0 - water); water = max(water, uRime.w * mix(0.30, 0.92, low)); damp = max(damp, uRime.w); } // rain
  if (uBiome.y + uBiome.z > 0.0) { float d = (uBiome.y > uBiome.z ? P.y - uBiome.x : uBiome.x - P.y) + (mac.r - 0.5) * 34.0, soot = smoothstep(150.0, 0.0, d); alb *= mix(vec3(1.0), vec3(0.13, 0.12, 0.115), soot * smoothstep(0.75, 0.25, mac.a * 0.5 + gr.b * 0.25 + (hgt - 0.2) * 0.5 + 0.55 * (1.0 - soot))); } // soot thickens towards the glass
  vec3 N = normalize(vec3(slope.x, 1.0, slope.y) * vec3(1.0 - 0.85 * water, 1.0, 1.0 - 0.85 * water)); float NV = max(dot(N, V), 0.02);

  // Sunlight, with the convoy's shadow from the shadow map where it reaches and from boxes beyond it.
  vec3 g = vec3(P.x, 0.0, P.y); float sun = sunAt(g, L);
  float nl = max(dot(N, L), 0.0);
  #if Q > 1
  if (dist < 45.0) { vec2 o = L.xz / max(L.y, 0.12); vec2 q1 = P + o * 0.022, q2 = P + o * 0.052; float ph = pick < 0.5 ? hgt : hgt; // ridges shade the salt behind them
    float h1 = pick < 0.5 ? fetch(tCrust, vec2(q1.x, q1.y - uScroll.x) + warp, ${f1(TILE.crust)}, g1, g2).b : fetch(tCrust, vec2(q1.y - uScroll2.x, q1.x) + warp.yx, ${f1(TILE.crustB)}, g1.yx, g2.yx).b; nl *= 1.0 - 0.55 * smoothstep(0.02, 0.16, h1 - ph - 0.06) * smoothstep(45.0, 25.0, dist) * (1.0 - lane); }
  #endif
  // Rough crust sends light back towards its source (Oren-Nayar, sigma about 35 degrees): bright down-sun, textured up-sun.
  float s = dot(L, V) - nl * NV, t = s > 0.0 ? max(nl, NV) : 1.0, body = nl * (0.83 + 0.24 * s / t);
  float cover = abs(P.x) < 90.0 ? convoyCover(g) : 0.0; vec3 amb = PI * textureLod(tEnv, N, uEnvLod).rgb * uEnvGain * (1.0 - cover), E = uSunCol * body * sun + amb;
  #if NUM_POINT_LIGHTS > 0
  { vec3 vp = (viewMatrix * vec4(g, 1.0)).xyz, vn = normalize(mat3(viewMatrix) * N); IncidentLight il;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_POINT_LIGHTS; i ++) { getPointLightInfo(pointLights[ i ], vp, il); E += il.color * max(dot(vn, il.direction), 0.0); }
  #pragma unroll_loop_end
  }
  #endif
  vec3 col = alb * E * RECIPROCAL_PI, Hv = normalize(L + V);

  #if Q > 0
  // Glints: crystal faces that happen to mirror the sun. Cells keep a constant size on screen, so they never alias into noise or vanish.
  float still = smoothstep(3.0, 0.6, length(uBlur) / max(px, 1e-4)); float lobe = exp(-(1.0 - max(Hv.y, 0.0)) * 5.5) * sun * uGlint;
  if (still * lobe > 0.02 && dist < 900.0) { float l = log2(max(fine, 0.0012) / 0.0052), l0 = floor(l), k = l - l0; vec2 q = vec2(P.x, P.y - uScroll.y); float s0 = textureLod(tGrain, q / (${f1(TILE.grain)} * exp2(l0)) + 0.37, 0.0).b, s1 = textureLod(tGrain, q / (${f1(TILE.grain)} * exp2(l0 + 1.0)) + 0.37, 0.0).b; float sp = mix(smoothstep(0.988, 1.0, s0), smoothstep(0.988, 1.0, s1), k); col += uSunCol * sp * lobe * still * 0.62 * (1.0 - water); }
  #endif
  // A soft sheen towards the sun on damp and flat-lying crystals.
  { float nh = max(dot(N, Hv), 0.0), F = 0.04 + 0.96 * pow(1.0 - max(dot(V, Hv), 0.0), 5.0); float rough = mix(0.62, 0.30, damp), a2 = rough * rough; a2 *= a2; float dn = nh * nh * (a2 - 1.0) + 1.0; col += uSunCol * sun * nl * F * min(a2 / (PI * dn * dn), 60.0) * 0.25 / max(nl * NV * 2.0 + 0.3, 0.3); }

  // Standing brine mirrors the sky, the sun and the machines.
  if (water > 0.004) {
    vec2 rip = (fetch(tGrain, vec2(P.x, P.y - uScroll.y) * 0.31 + warp, ${f1(TILE.grain)}, g1 * 0.31, g2 * 0.31).xy - 0.5) * 0.05 + (mac.ab - 0.5) * 0.012; if (uRime.w > 0.0 && dist < 90.0) rip += (fetch(tGrain, P * 2.3 + vec2(uTime * 3.1, uTime * 2.3), ${f1(TILE.grain)}, g1 * 2.3, g2 * 2.3).xy - 0.5) * 0.16 * uRime.w * smoothstep(90.0, 10.0, dist); vec3 nw = normalize(vec3(rip.x, 1.0, rip.y)), R = reflect(-V, nw); R.y = max(abs(R.y), 0.004); R = normalize(R);
    float F = 0.02 + 0.98 * pow(1.0 - max(dot(nw, V), 0.0), 5.0); vec3 refl = atmoSky(thunderhead(skyColor(R), R), R); float mu = max(dot(R, L), 0.0); refl += uSunCol * sun * uGlitter * (pow(mu, 1600.0) * 46.0 + pow(mu, 130.0) * 0.55);
    if (abs(P.x) < 70.0) { float hit = convoyBlock(g, normalize(R + vec3(rip.x, 0.0, rip.y) * 1.5), 0.05); refl = mix(refl, vec3(0.055, 0.056, 0.06) * (amb / 3.0 + 0.6), hit * (0.72 + 0.28 * mac.a)); }
    col = mix(col, col * (1.0 - F) + refl * F, water);
  }

  // Dust drifting low over the flat, fastest in a storm.
  if (uDrift > 0.01) { vec2 dp = vec2(P.x - uScroll2.z, P.y - uScroll2.w); float d1 = fetch(tMacro, dp.yx * vec2(0.55, 2.1), ${f1(TILE.drift)}, (g1 + g2).yx * 0.6, vec2(0.0)).a, d2 = texture2D(tMacro, dp.yx * vec2(0.16, 0.5) / ${f1(TILE.drift)} + 0.31).r; float dr = smoothstep(0.52, 0.95, d1 * 0.62 + d2 * 0.5) * uDrift; col = mix(col, uDriftCol * (uSunCol * sun * 0.30 + amb) * RECIPROCAL_PI, dr * 0.85); }
  col = atmoApply(mirage(col, ray, dist), ray); if (ch > 0.0) col = mix(col, charFinish(burnt, P, g1, g2, ray, V, L), ch);
  gl_FragColor = vec4(mix(mix(col, yard, yd), town, tn), 1.0);
}`;

function disc(rings, seg) { // polar grid: fine near the camera, coarse far away
  const p = [0, 0, 0], ix = []; for (const r of rings) for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let i = 0; i < seg; i++) ix.push(0, 1 + ((i + 1) % seg), 1 + i); for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) { const a = 1 + k * seg + i, b = 1 + k * seg + ((i + 1) % seg), c = a + seg, d = b + seg; ix.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g;
}

/** The yard has no hull: its walls, the roof of the shed and the bigger things standing in it. */
function yardBoxes(v, out) { let n = 0; for (const c of v.platform.colliders) { if (!/yardwall|roof|parked|cabin|towerleg|container/.test(c.kind)) continue; const s = c.half, h = [s.x, s.y, s.z]; out.push({ v, c: [c.center.x, c.center.y, c.center.z], h, dyn: null, score: c.kind === 'roof' || !n++ ? 1e6 : s.y * Math.max(s.x, s.z) * (c.center.y + s.y) }); } }
/** The town: its closing fronts and the roof of the boiler house. What is lower stands behind them. */
function townBoxes(v, out) { let n = 0; for (const c of v.platform.colliders) { if (c.kind !== 'front' && c.kind !== 'roof') continue; const s = c.half; out.push({ v, c: [c.center.x, c.center.y, c.center.z], h: [s.x, s.y, s.z], dyn: null, score: c.kind === 'roof' || !n++ ? 1e6 : s.y * Math.max(s.x, s.z) * (c.center.y + s.y) }); } }
/** Head Office: each hall from the salt up to its roof, for the shadow of the tower. */
function officeBoxes(v, out) { const lid = v.platform.colliders.find((c) => c.kind === 'ceiling'); if (!lid) return; const [w, , l] = v.platform.size, up = v.def.at[1], top = lid.center.y + lid.half.y; out.push({ v, c: [0, (top - up) / 2, 0], h: [w / 2, (top + up) / 2, l / 2], dyn: null, score: 1e6 }); }
/** The biggest things on each vehicle, as boxes, for shadows and reflections beyond the shadow map. Platform-local. */
export function shadowBoxes(vehicles, limit = NBOX) {
  const out = []; for (const v of vehicles) {
    const P = v.platform; if (v.def.train === 3) { yardBoxes(v, out); continue; } if (v.def.train === 4) { townBoxes(v, out); continue; } if (v.def.train === 5) { officeBoxes(v, out); continue; } const hull = P.colliders.filter((c) => c.kind === 'hull'), [w, , l] = P.size; const y0 = Math.min(2.4, ...hull.map((c) => c.aabb.min.y)); out.push({ v, c: [0, (y0 + v.def.size[1]) / 2, 0], h: [w / 2, (v.def.size[1] - y0) / 2, l / 2], score: 1e6 });
    for (const c of P.colliders) { if (!/container|tank|house|stack|tower|cabin|wall|gantry|machinery/.test(c.kind)) continue; const s = c.half, top = c.center.y + s.y - v.def.size[1]; if (top < 2 || v.isCar === false) continue; const k = c.type === 'cyl' ? 0.9 : 1; out.push({ v, c: [c.center.x, c.center.y, c.center.z], h: [s.x * k, s.y, s.z * k], dyn: c.tags.includes('dynamic') ? c : null, score: s.y * Math.max(s.x, s.z) * (top + 1) }); }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** The electric works: what stands higher than its fences, whole houses as one box each. World heights, platform-local. */
export function stationBoxes(vehicles) {
  const out = []; for (const v of vehicles) { if (v.def?.train !== 10) continue; const [w, , l] = v.platform.size; if (v.def.roofed) { const top = Math.max(...v.platform.colliders.filter((c) => c.kind === 'roof').map((c) => c.center.y + c.half.y)); out.push({ v, c: [0, top / 2, 0], h: [w / 2, top / 2, l / 2], dyn: null }); continue; }
    for (const c of v.platform.colliders) { const s = c.half, top = c.center.y + s.y; if (!/^(wall|rick|transformer|windpump|roof)$/.test(c.kind) || top < 2.4 || c.tags?.includes('dynamic') || Math.max(s.x, s.z) < 1.2 || c.solid === false) continue; out.push({ v, c: [c.center.x, c.center.y, c.center.z], h: [s.x, s.y, s.z], dyn: null, score: s.y * Math.max(s.x, s.z) }); } }
  return out.sort((a, b) => (b.score ?? 1e6) - (a.score ?? 1e6)).slice(0, NBOX);
}

const INNER = 6; // rings of the disc that the raised mesh covers, up to 14 m
function reliefDisc() {
  const seg = 300, radii = []; let r = 0.06; while (r < 14) { radii.push(r); r += Math.max(0.012, r * 0.0215); } radii.push(14); const g = disc(radii, seg), n = g.attributes.position.count, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = g.attributes.position.getX(i), z = g.attributes.position.getZ(i); c[i] = Math.max(0.012, Math.hypot(x, z) * 0.0215); } g.setAttribute('cell', new BufferAttribute(c, 1)); return g;
}

export class Ground {
  constructor(ctx, sky) {
    this.ctx = ctx; const V4 = (n) => ({ value: Array.from({ length: n }, () => new Vector4(0, -1e4, 0, 0)) });
    const own = { tCrust: { value: null }, tGrain: { value: null }, tMacro: { value: null }, tChar: { value: null }, tYard: { value: null }, /** Shares of the yard and the town, 0..1; the town also lies below Head Office, somewhere else (uPlace: cos, sin, x, z). */ uYard: { value: 0 }, uTown: { value: 0 }, /** Share of the ground round Head Office. */ uOffice: { value: 0 }, /** From the airship: 1; Head Office is not at the origin: 1. */ uAir: { value: new Vector2() }, /** 1: the land goes down along the Cut, and this ground has a hole there. */ uCut: { value: 0 }, uSeat: { value: new Vector4(1, 0, 0, 0) }, uPlace: { value: new Vector4(1, 0, 0, 0) }, /** Share of the pan fields of part ten, 0..1. */ uPans: { value: 0 }, /** Heat shimmer over far ground, 0..1. */ uMirage: { value: 0 }, uRoadA: { value: roadUniforms()[0].map((v) => new Vector4(...v)) }, uRoadB: { value: roadUniforms()[1].map((v) => new Vector4(...v)) }, /** z of the border, share of char in front of it, behind it. */ uBiome: { value: new Vector4(1e6, 0, 0, 0) }, uFire: { value: new Color(1, 1, 1) }, uAsh: { value: 1 }, uTime: sky.u.uTime, tEnv: { value: null }, uEnvLod: { value: 5 }, uEnvGain: { value: 1 }, uScroll: { value: new Vector4() }, uScroll2: { value: new Vector4() }, uBlur: { value: new Vector2(0, 0.22) }, uRelief: { value: 1 }, uWet: { value: 1 }, uGlint: { value: 1 }, uGlitter: { value: 1 }, uDrift: { value: 0.1 }, uFront: { value: new Vector2(-172, -112) }, uSunCol: { value: new Color() }, uSaltA: { value: new Color(0.84, 0.83, 0.805) }, uSaltB: { value: new Color(0.70, 0.665, 0.615) }, uBrine: { value: new Color(0.30, 0.285, 0.25) }, uDriftCol: { value: new Color(0.72, 0.68, 0.62) }, uBoxC: V4(NBOX), uBoxH: V4(NBOX), uCarA: V4(NCAR), uCarB: V4(NCAR) };
    const s = sky.u, shared = {}; for (const k of ['tLoA', 'tHiA', 'tLoB', 'tHiB', 'uSkyA', 'uSkyB', 'uSkyMix', 'uSkyCap', 'uSkyAzA', 'uSkyAzB', 'uDetail', 'tLoC', 'tHiC', 'uSkyC', 'uNight', 'uSkyAzC', 'tLoD', 'tHiD', 'uSkyD', 'uEarly', 'uSkyAzD']) shared[k] = s[k];
    this.u = { ...UniformsUtils.clone(UniformsLib.lights), ...own, ...shared, ...atmoUniforms, ...lightUniforms, uRime: rimeU.uRime, uRimeAt: rimeU.uRimeAt, ...thunderU }; this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, defines: { Q: 2 }, lights: true, fog: false });
    this.mesh = new Mesh(disc([0.25, 0.7, 1.6, 3.4, 7, 14, 28, 56, 112, 230, 480, 1000, 2100, 4000, 5900], 64), this.mat); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.renderOrder = 900; this.mesh.name = 'salt'; this.drift = [0, 0]; /** World height the ground is drawn at: it comes up to meet the airship. */ this.base = 0; this.wideDisc = null; this.disc = this.mesh.geometry;
    // Raised crust for cameras close to the ground: real silhouettes and parallax within 14 m. Replaces the inner rings of the disc.
    this.near = new Mesh(reliefDisc(), new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, defines: { RELIEF: 1, Q: 2 }, lights: true, fog: false })); this.near.receiveShadow = true; this.near.frustumCulled = false; this.near.renderOrder = 899; this.near.name = 'salt_near'; this.near.visible = false; this.prev = null; this.vel = new Vector2(); this.train = 0;
  }
  async load() { const tl = new TextureLoader(), L = (n) => tl.loadAsync(`assets/textures/env/${n}.webp`).then((t) => { t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; t.anisotropy = n === 'salt_macro' || n === 'dust' ? 4 : 16; t.needsUpdate = true; return t; }); [this.u.tCrust.value, this.u.tGrain.value, this.u.tMacro.value, this.dust, this.u.tChar.value, this.u.tYard.value] = await Promise.all(['salt_crust', 'salt_grain', 'salt_macro', 'dust', 'char_glass', 'yard_ground'].map(L)); }
  /** q 0: one crust layer, no ridge shadows or glints. 1: adds the second layer. 2: everything. */
  setQuality(q, aniso) { for (const k of ['tCrust', 'tGrain', 'tChar', 'tYard']) { const t = this.u[k].value; if (t && t.anisotropy !== aniso) { t.anisotropy = aniso; t.needsUpdate = true; } } for (const m of [this.mat, this.near.material]) if (m.defines.Q !== q) { m.defines.Q = q; m.needsUpdate = true; } }
  /** Boxes for the train on stage (the other one stands hidden in the same place) and the outriders. */
  stage(n) { this.train = n; this.on = [...this.ctx.convoy.vehicles.values()].filter((v) => !v.isCar || v.def.train === undefined || v.def.train === n); this.boxes = n === 10 ? stationBoxes(this.on) : n >= 7 ? [] /* four hundred metres up, or below the ground */ : shadowBoxes(this.on); }
  /** Seen from high up the ground needs fewer rings close by and goes on to the horizon. */
  far(on) { if (on === this.isFar) return; this.isFar = on; if (on) this.wideDisc ??= disc([60, 180, 400, 800, 1500, 3000, 6000, 14000, 40000], 48); this.mesh.geometry = on ? this.wideDisc : this.disc; }
  /** Whose railways the ground shows. */
  roads(office) { if (this.office === office) return; this.office = office; const [a, b] = roadUniforms(office ? OFFICE_ROADS : undefined); a.forEach((v, i) => this.u.uRoadA.value[i].set(...v)); b.forEach((v, i) => this.u.uRoadB.value[i].set(...v)); }
  update(dt, dist, speed, wind) {
    if (this.train !== this.ctx.convoy.train) this.stage(this.ctx.convoy.train);
    const u = this.u, W = TILE.drift / 0.01, m = (x, p) => ((x % p) + p) % p; u.uScroll.value.set(m(dist, TILE.crust), m(dist, TILE.grain), m(dist, TILE.macro), m(dist, TILE.wide)); this.drift[0] = m(this.drift[0] + wind.x * dt, W); this.drift[1] = m(this.drift[1] + wind.z * 1.4 * dt, W); u.uScroll2.value.set(m(dist, TILE.crustB), m(dist, TILE.drift), this.drift[0], this.drift[1]); 
    // Shutter: half a frame at 60 Hz, using the ground's velocity relative to the camera. A camera left standing on the salt sees it sharp.
    const c = this.ctx.camera.position, rd = Math.max(dt, 1e-4); if (dt > 0) { const px = this.prev, dx = px ? c.x - px[0] : 0, dz = px ? c.z - px[1] : 0; if (Math.hypot(dx, dz) < 1.2 + 60 * rd) { const k = Math.min(1, dt * 20); this.vel.x += (dx / rd - this.vel.x) * k; this.vel.y += (dz / rd - this.vel.y) * k; } else this.cut = true; this.prev = [c.x, c.z]; if (this.cut) { this.cut = false; this.vel.set(0, 0); this.settle = 2; } else if (this.settle > 0) { this.settle--; this.vel.set(dx / rd, dz / rd); } }
    const ts = (this.ctx.time.scale / 120) * (this.ctx.settings.motionBlur === false ? 0.3 : 1); u.uBlur.value.set(-this.vel.x * ts, (speed - this.vel.y) * ts);
    this.mesh.position.set(c.x, this.base, c.z); const low = c.y < 3.2 && !this.isFar && u.uYard.value + u.uTown.value < 0.999; /* the yard, the town and what lies round Head Office have no raised crust */ this.near.visible = low; this.near.position.copy(this.mesh.position); if (!this.isFar) this.mesh.geometry.setDrawRange(low ? (64 + (INNER - 1) * 128) * 3 : 0, Infinity); u.uRelief.value = Math.min(1, Math.max(0, (3.2 - c.y) / 0.8));
    for (let i = 0; i < NBOX; i++) { const b = this.boxes[i], C = u.uBoxC.value[i], H = u.uBoxH.value[i]; if (!b || b.v.hidden) { C.set(0, -1e4, 0, 0); H.set(0, 0, 0, 0); continue; } const p = b.v.platform.position, q = b.dyn?.center; C.set((q ? q.x : b.c[0]) + p.x, (q ? q.y : b.c[1]) + p.y, (q ? q.z : b.c[2]) + p.z, 0); H.set(b.h[0], b.dyn && !b.dyn.enabled ? 0 : b.h[1], b.h[2], 0); }
    let i = 0; for (const v of this.on) { if (i >= NCAR) break; const p = v.platform.position, [w, h, l] = v.platform.size; u.uCarA.value[i].set(p.x, p.z, w / 2 - 0.4, l / 2); u.uCarB.value[i].set(v.hidden ? 0.001 : v.def.train === 3 ? 5.1 : v.def.train === 4 ? 9 : v.def.train === 5 ? 18 : h + (v.isCar ? 1.5 : 1), 2, 0, 0); if (v.hidden || v.def.train >= 7) u.uCarA.value[i].y = 1e5; i++; }
    if (this.train >= 3) { u.uFront.value.set(1e5, 1e5); return; } const two = this.train === 2, z = (id) => this.ctx.convoy.vehicle(id).platform.position.z; u.uFront.value.set(z(two ? 'vesper' : 'engine') - 24, z(two ? 'casthouse' : 'gundeck') - 28);
  }
}
