// The salt flat: pressure ridges, crystalline grain, brine that mirrors the sky, lanes crushed by the running gear, drifting dust and the
// convoy's own shadow, in one shader on a disc that follows the camera. Pattern coordinates scroll with the distance travelled and are
// wrapped per layer in double precision, so nothing drifts or jitters however long the run lasts.
import { BufferAttribute, BufferGeometry, Color, Mesh, NoColorSpace, RepeatWrapping, ShaderMaterial, TextureLoader, UniformsLib, UniformsUtils, Vector2, Vector4 } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { lightUniforms } from '../render/lighting.js'; import { SKY_GLSL } from './sky.js';

/** Texture tile sizes in metres. crustB is the same picture turned by 90 degrees at another size; the two are mixed in patches so the eye finds no repeat. */
export const TILE = { crust: 24, crustB: 33.7, grain: 1.6, macro: 210, wide: 1490, drift: 95 };
/** Crawler tracks run at |x| = 7.05 +- 1 m under most cars and 8.05 under the gun deck, so the crushed lane widens there. Between them the plough has scraped the crust flat. */
export const LANE = { x: 7.05, half: 1.02, xWide: 7.55, halfWide: 1.52 };
export const NBOX = 34, NCAR = 8;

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
`;
const VERT = /* glsl */`
varying vec3 vPos;
#include <common>
#include <shadowmap_pars_vertex>
#ifdef RELIEF
uniform sampler2D tCrust, tGrain, tMacro; uniform vec4 uScroll, uScroll2; uniform vec2 uFront; uniform float uRelief, uWet; attribute float cell;
#define MACRO(p) textureLod(tMacro, p, 0.0)
${PATTERN}
float reliefAt(vec2 P) {
  vec4 w = wideAt(P), m = macroAt(P); vec2 wp = warpOf(w, m); float k = pickOf(w, m), la = max(0.0, log2(cell / 0.0117)), h = mix(textureLod(tCrust, uvA(P, wp) / ${f1(TILE.crust)}, la).b, textureLod(tCrust, uvB(P, wp) / ${f1(TILE.crustB)}, la).b, k);
  float g = textureLod(tGrain, (vec2(P.x, P.y - uScroll.y) + wp * 0.13) / ${f1(TILE.grain)}, max(0.0, log2(cell / 0.0016) - 1.2)).b; float level = mix(-0.12, 0.34, basinOf(w, m) * uWet); h = max(h, level);
  float ax = abs(P.x), wideL = step(uFront.y, P.y), on = step(uFront.x, P.y), lane = on * smoothstep(0.1, -0.12, abs(ax - mix(${f1(LANE.x)}, ${f1(LANE.xWide)}, wideL)) - mix(${f1(LANE.half)}, ${f1(LANE.halfWide)}, wideL)); h = mix(h, 0.10, lane); h = mix(h, 0.12 + (h - 0.12) * 0.25, on * smoothstep(6.3, 5.6, ax)); float rg = smoothstep(0.17, 0.40, h); return (h - 0.13) * 0.19 + (g - 0.5) * (0.006 + 0.030 * rg) * step(level, h - 0.001);
}
#endif
void main() {
  vec3 transformed = position; vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  #ifdef RELIEF
  worldPosition.y += reliefAt(worldPosition.xz) * uRelief * smoothstep(${f1(14)}, 9.0, length(position.xz));
  #endif
  vPos = worldPosition.xyz; vec4 mvPosition = viewMatrix * worldPosition; vec3 transformedNormal = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
  #define HAS_NORMAL
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;

const FRAG = /* glsl */`
varying vec3 vPos;
#include <common>
${ATMO_GLSL}
${SKY_GLSL}
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform sampler2D tCrust, tGrain, tMacro; uniform samplerCube tEnv; uniform float uEnvLod, uEnvGain, uWet, uGlint, uGlitter, uDrift; uniform vec2 uFront; uniform vec4 uScroll, uScroll2; uniform vec2 uBlur; uniform vec3 uSunCol, uSaltA, uSaltB, uBrine, uDriftCol;
uniform vec4 uBoxC[${NBOX}], uBoxH[${NBOX}], uCarA[${NCAR}], uCarB[${NCAR}]; // shadow boxes: centre, half size; cars: x, z centre, half width, half length | top, underside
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

void main() {
  vec3 ray = vPos - cameraPosition; float dist = length(ray); vec3 V = -ray / max(dist, 1e-4), L = uAtmo[2].xyz;

  // Pixel footprint on the ground plus the distance travelled while the shutter is open, as one ellipse. Handing its axes to the
  // anisotropic filter blurs the salt along the direction of travel for free.
  vec2 a = dFdx(vPos.xz), b = dFdy(vPos.xz); float xx = a.x * a.x + b.x * b.x, y0 = a.y * a.y + b.y * b.y, x0 = xx, yy = y0 + uBlur.y * uBlur.y, xy = a.x * a.y + b.x * b.y + uBlur.x * uBlur.y; xx += uBlur.x * uBlur.x; float h = 0.5 * (xx - yy), m = 0.5 * (xx + yy), r = sqrt(h * h + xy * xy) + 1e-12;
  vec2 e = h > 0.0 ? vec2(h + r, xy) : vec2(xy, r - h); e /= max(length(e), 1e-9); vec2 g1 = e * sqrt(m + r), g2 = vec2(-e.y, e.x) * sqrt(max(m - r, 1e-12)); float fine = sqrt(max(m - r, 1e-12)), px = sqrt(max(x0, y0));

  // Large-scale character of the flat.
  vec2 P = vPos.xz; vec4 wide = wideAt(P), mac = macroAt(P); vec2 warp = warpOf(wide, mac);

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
  if (abs(P.x) > 11.0 && abs(P.x) < 75.0) { float k = (P.y - uScroll.w) * ${f1(+((Math.PI * 2) / TILE.wide).toFixed(8))}, w = 0.03 + px * 0.6; vec4 x = vec4(19.0 + 5.0 * sin(k * 3.0) + 2.0 * sin(k * 7.0 + 1.0), -23.0 + 7.0 * sin(k * 2.0 + 2.0) + 2.5 * sin(k * 9.0), 47.0 + 14.0 * sin(k * 2.0 + 4.0), -52.0 + 11.0 * sin(k * 4.0 + 1.0)); vec4 d = abs(abs(P.x - x) - 0.98) - 0.17; vec4 m = smoothstep(vec4(w), vec4(-w), d); mark = max(max(m.x, m.y), max(m.z, m.w)) * smoothstep(0.25, 0.55, mac.a) * (1.0 - smoothstep(0.35, 1.0, px)); slope *= 1.0 - 0.6 * mark; hgt = mix(hgt, 0.12, mark * 0.7); }
  #endif

  // Brine: shallow basins where water stands between the ridges, with a damp rim.
  float basin = basinOf(wide, mac) * uWet, level = mix(-0.12, 0.34, basin), band = 0.018 + min(px * 0.5, 0.16);
  float water = smoothstep(level + band, level - band, hgt) * step(0.001, basin) * (1.0 - 0.35 * lane) * (1.0 - 0.8 * bed), damp = max(smoothstep(level + 0.22 + band, level - 0.02, hgt) * step(0.001, basin), lane * 0.42);

  // Colour.
  float age = clamp(mac.r * 0.55 + wide.r * 0.6 - 0.18, 0.0, 1.0); vec3 alb = mix(uSaltA, uSaltB, age * age * (3.0 - 2.0 * age)); alb *= 0.60 + 0.58 * cr.a + (gr.a - 0.5) * 0.30 * grainFade; alb *= (0.95 + 0.10 * mac.a) * pits;
  alb = mix(alb, alb * vec3(0.70, 0.675, 0.655), damp); alb = mix(alb, uBrine * (0.8 + 0.4 * mac.a), water * 0.86); alb *= 1.0 - lane * (0.16 + 0.24 * (1.0 - ruts)); alb *= 1.0 - bed * 0.10 * (0.5 + ruts); alb *= 1.0 - 0.17 * mark; alb = mix(alb, uSaltA * (0.86 + 0.2 * gr.a), heap * 0.7);
  vec3 N = normalize(vec3(slope.x, 1.0, slope.y) * vec3(1.0 - 0.85 * water, 1.0, 1.0 - 0.85 * water)); float NV = max(dot(N, V), 0.02);

  // Sunlight, with the convoy's shadow from the shadow map where it reaches and from boxes beyond it.
  float know = 0.0, sun = 1.0;
  #ifdef HP_SUN_SHADOW
  vec2 sm = hpSunShadow2(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, vDirectionalShadowCoord[0].xyz, vec3(0.0, 1.0, 0.0)); sun = sm.x; know = sm.y;
  #endif
  vec3 g = vec3(P.x, 0.0, P.y); float reach = 26.0 / max(L.y, 0.05) * length(L.xz) + 12.0;
  if (know < 0.999 && abs(P.x) < reach + 40.0) sun = mix(1.0 - convoyBlock(g, L, 0.012), sun, know);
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
    vec2 rip = (fetch(tGrain, vec2(P.x, P.y - uScroll.y) * 0.31 + warp, ${f1(TILE.grain)}, g1 * 0.31, g2 * 0.31).xy - 0.5) * 0.05 + (mac.ab - 0.5) * 0.012; vec3 nw = normalize(vec3(rip.x, 1.0, rip.y)), R = reflect(-V, nw); R.y = max(abs(R.y), 0.004); R = normalize(R);
    float F = 0.02 + 0.98 * pow(1.0 - max(dot(nw, V), 0.0), 5.0); vec3 refl = atmoSky(skyColor(R), R); float mu = max(dot(R, L), 0.0); refl += uSunCol * sun * uGlitter * (pow(mu, 1600.0) * 46.0 + pow(mu, 130.0) * 0.55);
    if (abs(P.x) < 70.0) { float hit = convoyBlock(g, normalize(R + vec3(rip.x, 0.0, rip.y) * 1.5), 0.05); refl = mix(refl, vec3(0.055, 0.056, 0.06) * (amb / 3.0 + 0.6), hit * (0.72 + 0.28 * mac.a)); }
    col = mix(col, col * (1.0 - F) + refl * F, water);
  }

  // Dust drifting low over the flat, fastest in a storm.
  if (uDrift > 0.01) { vec2 dp = vec2(P.x - uScroll2.z, P.y - uScroll2.w); float d1 = fetch(tMacro, dp.yx * vec2(0.55, 2.1), ${f1(TILE.drift)}, (g1 + g2).yx * 0.6, vec2(0.0)).a, d2 = texture2D(tMacro, dp.yx * vec2(0.16, 0.5) / ${f1(TILE.drift)} + 0.31).r; float dr = smoothstep(0.52, 0.95, d1 * 0.62 + d2 * 0.5) * uDrift; col = mix(col, uDriftCol * (uSunCol * sun * 0.30 + amb) * RECIPROCAL_PI, dr * 0.85); }
  gl_FragColor = vec4(atmoApply(col, ray), 1.0);
}`;

function disc(rings, seg) { // polar grid: fine near the camera, coarse far away
  const p = [0, 0, 0], ix = []; for (const r of rings) for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let i = 0; i < seg; i++) ix.push(0, 1 + ((i + 1) % seg), 1 + i); for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) { const a = 1 + k * seg + i, b = 1 + k * seg + ((i + 1) % seg), c = a + seg, d = b + seg; ix.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g;
}

/** The biggest things on each vehicle, as boxes, for shadows and reflections beyond the shadow map. Platform-local. */
export function shadowBoxes(vehicles, limit = NBOX) {
  const out = []; for (const v of vehicles) {
    const P = v.platform, hull = P.colliders.filter((c) => c.kind === 'hull'), [w, , l] = P.size; const y0 = Math.min(2.4, ...hull.map((c) => c.aabb.min.y)); out.push({ v, c: [0, (y0 + v.def.size[1]) / 2, 0], h: [w / 2, (v.def.size[1] - y0) / 2, l / 2], score: 1e6 });
    for (const c of P.colliders) { if (!/container|tank|house|stack|tower|cabin|wall|gantry|machinery/.test(c.kind)) continue; const s = c.half, top = c.center.y + s.y - v.def.size[1]; if (top < 2 || v.isCar === false) continue; const k = c.type === 'cyl' ? 0.9 : 1; out.push({ v, c: [c.center.x, c.center.y, c.center.z], h: [s.x * k, s.y, s.z * k], dyn: c.tags.includes('dynamic') ? c : null, score: s.y * Math.max(s.x, s.z) * (top + 1) }); }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

const INNER = 6; // rings of the disc that the raised mesh covers, up to 14 m
function reliefDisc() {
  const seg = 300, radii = []; let r = 0.06; while (r < 14) { radii.push(r); r += Math.max(0.012, r * 0.0215); } radii.push(14); const g = disc(radii, seg), n = g.attributes.position.count, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = g.attributes.position.getX(i), z = g.attributes.position.getZ(i); c[i] = Math.max(0.012, Math.hypot(x, z) * 0.0215); } g.setAttribute('cell', new BufferAttribute(c, 1)); return g;
}

export class Ground {
  constructor(ctx, sky) {
    this.ctx = ctx; const V4 = (n) => ({ value: Array.from({ length: n }, () => new Vector4(0, -1e4, 0, 0)) });
    const own = { tCrust: { value: null }, tGrain: { value: null }, tMacro: { value: null }, tEnv: { value: null }, uEnvLod: { value: 5 }, uEnvGain: { value: 1 }, uScroll: { value: new Vector4() }, uScroll2: { value: new Vector4() }, uBlur: { value: new Vector2(0, 0.22) }, uRelief: { value: 1 }, uWet: { value: 1 }, uGlint: { value: 1 }, uGlitter: { value: 1 }, uDrift: { value: 0.1 }, uFront: { value: new Vector2(-172, -112) }, uSunCol: { value: new Color() }, uSaltA: { value: new Color(0.84, 0.83, 0.805) }, uSaltB: { value: new Color(0.70, 0.665, 0.615) }, uBrine: { value: new Color(0.30, 0.285, 0.25) }, uDriftCol: { value: new Color(0.72, 0.68, 0.62) }, uBoxC: V4(NBOX), uBoxH: V4(NBOX), uCarA: V4(NCAR), uCarB: V4(NCAR) };
    const s = sky.u, shared = {}; for (const k of ['tLoA', 'tHiA', 'tLoB', 'tHiB', 'uSkyA', 'uSkyB', 'uSkyMix', 'uSkyAzA', 'uSkyAzB', 'uDetail']) shared[k] = s[k];
    this.u = { ...UniformsUtils.clone(UniformsLib.lights), ...own, ...shared, ...atmoUniforms, ...lightUniforms }; this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, defines: { Q: 2 }, lights: true, fog: false });
    this.mesh = new Mesh(disc([0.25, 0.7, 1.6, 3.4, 7, 14, 28, 56, 112, 230, 480, 1000, 2100, 4000, 5900], 64), this.mat); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.renderOrder = 900; this.mesh.name = 'salt'; this.drift = [0, 0];
    // Raised crust for cameras close to the ground: real silhouettes and parallax within 14 m. Replaces the inner rings of the disc.
    this.near = new Mesh(reliefDisc(), new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, defines: { RELIEF: 1, Q: 2 }, lights: true, fog: false })); this.near.receiveShadow = true; this.near.frustumCulled = false; this.near.renderOrder = 899; this.near.name = 'salt_near'; this.near.visible = false; this.prev = null; this.vel = new Vector2(); this.boxes = shadowBoxes([...ctx.convoy.vehicles.values()]);
  }
  async load() { const tl = new TextureLoader(), L = (n) => tl.loadAsync(`assets/textures/env/${n}.webp`).then((t) => { t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; t.anisotropy = n === 'salt_macro' || n === 'dust' ? 4 : 16; t.needsUpdate = true; return t; }); [this.u.tCrust.value, this.u.tGrain.value, this.u.tMacro.value, this.dust] = await Promise.all(['salt_crust', 'salt_grain', 'salt_macro', 'dust'].map(L)); }
  /** q 0: one crust layer, no ridge shadows or glints. 1: adds the second layer. 2: everything. */
  setQuality(q, aniso) { for (const k of ['tCrust', 'tGrain']) { const t = this.u[k].value; if (t && t.anisotropy !== aniso) { t.anisotropy = aniso; t.needsUpdate = true; } } for (const m of [this.mat, this.near.material]) if (m.defines.Q !== q) { m.defines.Q = q; m.needsUpdate = true; } }
  update(dt, dist, speed, wind) {
    const u = this.u, W = TILE.drift / 0.01, m = (x, p) => ((x % p) + p) % p; u.uScroll.value.set(m(dist, TILE.crust), m(dist, TILE.grain), m(dist, TILE.macro), m(dist, TILE.wide)); this.drift[0] = m(this.drift[0] + wind.x * dt, W); this.drift[1] = m(this.drift[1] + wind.z * 1.4 * dt, W); u.uScroll2.value.set(m(dist, TILE.crustB), m(dist, TILE.drift), this.drift[0], this.drift[1]); 
    // Shutter: half a frame at 60 Hz, using the ground's velocity relative to the camera. A camera left standing on the salt sees it sharp.
    const c = this.ctx.camera.position, rd = Math.max(dt, 1e-4); if (dt > 0) { const px = this.prev, dx = px ? c.x - px[0] : 0, dz = px ? c.z - px[1] : 0; if (Math.hypot(dx, dz) < 1.2 + 60 * rd) { const k = Math.min(1, dt * 20); this.vel.x += (dx / rd - this.vel.x) * k; this.vel.y += (dz / rd - this.vel.y) * k; } else this.cut = true; this.prev = [c.x, c.z]; if (this.cut) { this.cut = false; this.vel.set(0, 0); this.settle = 2; } else if (this.settle > 0) { this.settle--; this.vel.set(dx / rd, dz / rd); } }
    const ts = (this.ctx.time.scale / 120) * (this.ctx.settings.motionBlur === false ? 0.3 : 1); u.uBlur.value.set(-this.vel.x * ts, (speed - this.vel.y) * ts);
    this.mesh.position.set(c.x, 0, c.z); const low = c.y < 3.2; this.near.visible = low; this.near.position.copy(this.mesh.position); this.mesh.geometry.setDrawRange(low ? (64 + (INNER - 1) * 128) * 3 : 0, Infinity); u.uRelief.value = Math.min(1, Math.max(0, (3.2 - c.y) / 0.8));
    for (let i = 0; i < NBOX; i++) { const b = this.boxes[i], C = u.uBoxC.value[i], H = u.uBoxH.value[i]; if (!b || b.v.hidden) { C.set(0, -1e4, 0, 0); H.set(0, 0, 0, 0); continue; } const p = b.v.platform.position, q = b.dyn?.center; C.set((q ? q.x : b.c[0]) + p.x, (q ? q.y : b.c[1]) + p.y, (q ? q.z : b.c[2]) + p.z, 0); H.set(b.h[0], b.dyn && !b.dyn.enabled ? 0 : b.h[1], b.h[2], 0); }
    let i = 0; for (const v of this.ctx.convoy.vehicles.values()) { if (i >= NCAR) break; const p = v.platform.position, [w, h, l] = v.platform.size; u.uCarA.value[i].set(p.x, p.z, w / 2 - 0.4, l / 2); u.uCarB.value[i].set(v.hidden ? 0.001 : h + (v.isCar ? 1.5 : 1), 2, 0, 0); if (v.hidden) u.uCarA.value[i].y = 1e5; i++; }
    u.uFront.value.set(this.ctx.convoy.vehicle('engine').platform.position.z - 24, this.ctx.convoy.vehicle('gundeck').platform.position.z - 28);
  }
}
