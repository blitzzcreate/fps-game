// The open sea (part twelve, section 24 of docs/ARCHITECTURE.md): ctx.render.sea. A long slow swell under a light morning breeze, the sun broken up on it, foam along the hull and a wake astern. The environment lays the sheet (environment/sea.js), this moves and shades it. No second look at the world:
//   - the sky is a look-up in the environment map; the ship stands in the water, and throws her shadow on it, as a handful of boxes a ray is cast at (HULL). On `low` she only throws the shadow;
//   - the sun is worked out from how steep the water is: what is finer than a pixel comes back as single flashes, so there is glitter at every distance;
//   - what the wind does to it lies in one small picture, worked out at the first use, no file.
// The sea has a frame of its own that rolls about the keel (`roll`), and with it the sky, the coast and the glitter: the deck stands still. In that frame x and z are the world's less PIVOT, and y 0 is the calm surface. The hull is asked about in the world's.
// Geometry: a level sheet round the eye (attribute `position` only); the vertex shader lifts it.
import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Quaternion, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { CARS12, LODESTAR } from '../world/layout.js'; import { RNG } from '../core/math.js'; import { ATMO_GLSL, atmoUniforms } from './atmosphere.js';

/** The swell: [towards x, z, length, half its height], metres. It comes in over the port bow. */
export const SWELL = [[0.50, 0.87, 131, 0.40], [0.22, 0.98, 83, 0.24], [0.79, 0.61, 52, 0.13], [-0.18, 0.98, 31, 0.065], [0.62, 0.78, 17, 0.035]].map(([x, z, l, a]) => { const n = Math.hypot(x, z), k = (2 * Math.PI) / l; return { x: (x / n) * k, z: (z / n) * k, w: Math.sqrt(9.81 * k), a }; });
/** How far the horizon rolls, degrees: to either side, and up and down ahead; and the seconds each takes. */ export const ROLL = { roll: 1.5, pitch: 0.32, every: 11.3, second: 7.1 };
/** What turns about the keel: the sea frame's own zero in the world. */ export const PIVOT = new Vector3(LODESTAR.x, LODESTAR.sea, -2420);
/** The tide runs past her, m/s towards the stern. */ export const TIDE = 2.1;
/** The ship as the water knows her: [x0, z0, x1, z1, top], world metres, stern first. The last one is the deckhouse aft, which the wall in front of it does not cover. */
export const HULL = [...CARS12.map((c) => [c.at[0] + c.sides[0], c.at[2] - c.size[2] / 2, c.at[0] + c.sides[1], c.at[2] + c.size[2] / 2, { afterdeck: 1.75, wreckhold: 5.8, cabletier: 16.7, magnethouse: 1.75 }[c.id] ?? 1.75]), [-17.6, -2352, 17.6, -2346, 5]];
export const STERN = Math.max(...HULL.map((b) => b[3])), BOW = Math.min(...HULL.map((b) => b[1]));
/** Metres to the hull, less than 0 inside. */ export const toHull = (x, z) => { let d = Infinity; for (const [x0, z0, x1, z1] of HULL) { const a = Math.max(x0 - x, x - x1), b = Math.max(z0 - z, z - z1); d = Math.min(d, a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b)); } return d; };

/** The wind on the water, one tile: slope x, z (0.5 is level, 0..1 is four times the usual either way), height, bubbles. */
let chop = null; const N = 256;
export function chopTexture() {
  if (chop) return chop; const r = new RNG(1207), T = new Float32Array(N), sx = new Float32Array(N * N), sz = new Float32Array(N * N), h = new Float32Array(N * N), px = new Uint8Array(N * N * 4); for (let i = 0; i < N; i++) T[i] = Math.sin((i / N) * Math.PI * 2);
  for (let n = 0; n < 72; n++) { const k = 4 * (1 + n / 72) ** 4.3, a = r.range(-1.15, 1.15) + r.range(-0.5, 0.5), kx = Math.round(Math.sin(a) * k), kz = Math.round(Math.cos(a) * k) || 1, q = Math.hypot(kx, kz), amp = q ** -1.22, f = Math.floor(r.next() * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = kx * i + kz * j + f, c = T[(p + 64) & 255] * amp, o = j * N + i; h[o] += T[p & 255] * amp; sx[o] += c * kx; sz[o] += c * kz; } }
  const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length), s = Math.sqrt((rms(sx) ** 2 + rms(sz) ** 2) / 2), hh = rms(h), cells = (n) => Array.from({ length: n * n }, () => [r.next(), r.next()]), A = cells(12), B = cells(34);
  /* bubbles: the walls between cells, at two sizes */ const wall = (C, n, u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = C[((j + q + n) % n) * n + ((i + p + n) % n)], d = Math.hypot(i + p + c[0] - x, j + q + c[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.max(0, 1 - (b - a) * 2.3); };
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255))); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, u = i / N, v = j / N; px[o * 4] = byte(0.5 + sx[o] / s / 8); px[o * 4 + 1] = byte(0.5 + sz[o] / s / 8); px[o * 4 + 2] = byte(0.5 + h[o] / hh / 7); px[o * 4 + 3] = byte(0.62 * wall(A, 12, u, v) + 0.38 * wall(B, 34, u, v)); }
  chop = new DataTexture(px, N, N, RGBAFormat); chop.wrapS = chop.wrapT = RepeatWrapping; chop.minFilter = LinearMipmapLinearFilter; chop.magFilter = LinearFilter; chop.generateMipmaps = true; chop.anisotropy = 4; chop.name = 'sea_chop'; chop.needsUpdate = true; return chop;
}

const f = (v) => { const s = String(+v.toFixed(6)); return /[.e]/.test(s) ? s : `${s}.0`; };
/** float seaLift(vec2 p): height of the swell over the calm surface; vec2 seaSlope(p, px): its slope, less of what is finer than a pixel. p in the frame of the sea. Needs uSTime. */
export const SWELL_GLSL = /* glsl */`
float seaLift(vec2 p) { return ${SWELL.map((s) => `${f(s.a)} * sin(dot(p, vec2(${f(s.x)}, ${f(s.z)})) - ${f(s.w)} * uSTime)`).join(' + ')}; }
vec2 seaSlope(vec2 p, float px) { vec2 s = vec2(0.0); ${SWELL.map((s) => `s += vec2(${f(s.x)}, ${f(s.z)}) * (${f(s.a)} * cos(dot(p, vec2(${f(s.x)}, ${f(s.z)})) - ${f(s.w)} * uSTime) * (1.0 - smoothstep(0.7, 2.2, px * ${f(Math.hypot(s.x, s.z))})));`).join(' ')} return s; }`;

const VERT = /* glsl */`
uniform float uSTime; uniform vec2 uAt; varying vec3 vPos, vS; ${SWELL_GLSL}
void main() { vec3 p = position; vec2 q = p.xz + uAt; p.y += seaLift(q) * (1.0 - smoothstep(900.0, 2600.0, length(position.xz))); vS = vec3(q.x, p.y, q.y); vec4 w = modelMatrix * vec4(p, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */`
#include <common>
${ATMO_GLSL}
varying vec3 vPos, vS; uniform samplerCube tEnv; uniform sampler2D tChop; uniform float uSTime, uEnvGain, uFine, uDisc; uniform vec3 uEye, uSunCol, uSkyE; uniform mat3 uSeaRot; uniform vec2 uMoor; uniform vec4 uBox[${HULL.length}]; uniform float uTop[${HULL.length}]; ${SWELL_GLSL}
float hash1(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
vec2 chopAt(vec2 uv) { return (texture2D(tChop, uv).rg - 0.5) * 8.0; }
/** A ray against the ship. x: how much of it she stops (soft at her edges), y: height it meets her at, z: how far off, w: which way that side faces: 1 to x, 2 to z, 0 up. */
vec4 meets(vec3 p, vec3 d, float soft) {
  vec4 best = vec4(0.0, 0.0, 1e6, 0.0); vec3 i = 1.0 / (abs(d) + 1e-4) * mix(vec3(-1.0), vec3(1.0), step(0.0, d));
  for (int k = 0; k < ${HULL.length}; k++) { vec4 b = uBox[k]; vec3 a = (vec3(b.x, -9.0, b.y) - p) * i, c = (vec3(b.z, uTop[k], b.w) - p) * i, lo = min(a, c), hi = max(a, c); float n = max(max(lo.x, lo.z), max(lo.y, 0.0)), e = min(min(hi.x, hi.z), hi.y), s = smoothstep(0.0, soft + n * 0.012, e - n); if (s <= 0.0) continue; best.x = max(best.x, s); if (n < best.z) best.yzw = vec3(p.y + d.y * n, n, lo.x > lo.z ? 1.0 : 2.0); }
  return best;
}
/** Metres to her side. */
float toHull(vec2 p) { float d = 1e6; for (int k = 0; k < ${HULL.length - 1}; k++) { vec4 b = uBox[k]; vec2 q = max(b.xy - p, p - b.zw); d = min(d, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)); } return d; }
void main() {
  vec2 W = vPos.xz, P = vS.xz; float side = toHull(W); if (side < -0.6) discard; // nobody floods the hold
  vec3 ray = vS - uEye; float dist = length(ray); vec3 V = -ray / max(dist, 1e-4); V.y = max(abs(V.y), 0.0015); vec2 fx = dFdx(P), fy = dFdy(P); float pa = length(fx), pb = length(fy), px = max(pa, pb), pn = min(pa, pb), pm = sqrt(px * pn);
  vec3 L = uAtmo[2].xyz; vec2 drift = vec2(0.0, ${f(TIDE)}) * uSTime;

  // What she does to the water: a band of foam along her, a lane astern where it is flat and white, and small waves that spread from bow and stern.
  float aft = W.y - ${f(STERN)}, x = abs(W.x), foam = 0.0, lane = 0.0; vec2 more = vec2(0.0);
  vec2 q = (P - drift); float cloud = texture2D(tChop, q / vec2(34.0, 61.0)).b, streak = texture2D(tChop, q / vec2(7.0, 41.0) + 0.37).b;
  if (aft > 0.0) { float w = 17.0 + aft * 0.055 + (cloud - 0.5) * (9.0 + aft * 0.05), in_ = smoothstep(w, w - 5.0 - aft * 0.03, x); lane = in_ * exp(-aft / 1500.0); float rim = smoothstep(7.0 + aft * 0.02, 0.0, abs(x - w + 4.0)); foam = (in_ * 0.60 * exp(-aft / 48.0) + rim * 0.46 * exp(-aft / 120.0)) * smoothstep(0.34, 0.68, streak * 0.55 + cloud * 0.45 + 0.16 * exp(-aft / 40.0)); }
  float along = clamp((W.y - ${f(BOW)}) / 90.0, 0.0, 1.0), lap = 0.35 + 0.30 * sin(uSTime * 0.9 + W.y * 0.13) + (cloud - 0.5) * 4.0 + (streak - 0.5) * 3.0, wide = mix(1.6, 4.6, along) * (W.y < ${f(BOW)} ? 1.7 : 1.0);
  foam = max(foam, smoothstep(wide + lap, 0.0, side) * 0.86); foam = max(foam, 0.40 * smoothstep(9.0 + 3.0 * lap, 2.0, side) * smoothstep(0.52, 0.70, streak) * along);
  if (uFine > 0.5 && dist < 420.0) for (int i = 0; i < 2; i++) { float z = W.y - (i == 0 ? ${f(BOW)} : ${f(STERN)}), arm = x - ${i0(26, 18)} - z * 0.30; if (z < 0.0) continue; float a = exp(-arm * arm / (10.0 + z * 0.9)) / (1.0 + z * 0.018), ph = (x * 0.80 - z * 0.60) * 2.1, on = 1.0 - smoothstep(0.5, 1.6, px * 2.1); more += vec2(0.80 * sign(W.x), -0.60) * cos(ph) * a * 0.17 * on; foam = max(foam, a * 0.34 * smoothstep(0.55, 0.95, sin(ph + 0.8)) * smoothstep(0.5, 0.62, cloud) * exp(-z / 70.0) * on); }

  { vec2 k = P - uMoor; float w = 0.7 + max(k.y, 0.0) * 0.10; foam = max(foam, 0.7 * smoothstep(w + 0.6, w - 0.3, abs(k.x)) * smoothstep(-1.4, -0.4, k.y) * exp(-max(k.y, 0.0) / 9.0) * smoothstep(0.35, 0.6, streak + 0.25 * exp(-k.y * k.y))); } // the tide round what is left of the mooring

  // The surface. Three sizes of ripple on the swell; what a pixel cannot hold goes into lost, the square of the slope that is not seen as such.
  float calm = (0.62 + 0.72 * smoothstep(0.30, 0.72, texture2D(tChop, P / vec2(610.0, 340.0) + uSTime * 0.0006).b)) * (1.0 - 0.62 * lane); vec2 s = seaSlope(P, px) + more; float lost = 0.0;
  { const vec3 A = vec3(0.036, 0.062, 0.070); vec3 on = 1.0 - smoothstep(vec3(0.05), vec3(0.36), pm / vec3(2.2, 0.80, 0.26)); lost = dot(A * A * (1.0 - on * on), vec3(1.0)) * calm * calm * 2.0;
    s += calm * (A.x * on.x * (chopAt(P / 43.0 - uSTime * vec2(0.010, 0.030)) + chopAt(mat2(0.83, 0.56, -0.56, 0.83) * P / 31.0 - uSTime * vec2(-0.012, 0.036))) * 0.72 + A.y * on.y * chopAt(mat2(0.94, -0.34, 0.34, 0.94) * P / 12.1 - uSTime * vec2(0.03, 0.078))); if (uFine > 0.5) { s += calm * A.z * on.z * chopAt(mat2(0.6, 0.8, -0.8, 0.6) * P / 3.7 - uSTime * vec2(-0.06, 0.15)); float k = 1.0 - smoothstep(0.004, 0.022, pm); if (k > 0.0) s += calm * 0.06 * k * chopAt(mat2(0.28, -0.96, 0.96, 0.28) * P / 1.13 - uSTime * vec2(0.11, 0.29)); } else lost += A.z * A.z * calm * calm; }
  vec3 N = normalize(vec3(-s.x, 1.0, -s.y)); float rough = sqrt(lost), NV = max(dot(N, V), 0.02);
  // A rough sea seen flat shows its near slopes: it mirrors less, and higher up, than a level one.
  float F = 0.02 + 0.98 * pow(1.0 - NV, 5.0 * exp(-2.69 * rough)) / (1.0 + 22.7 * pow(rough, 1.5)); vec3 R = reflect(-V, N); R.y = max(R.y, 0.012) + rough * 0.55; R = normalize(R);

  // Sun and shade.
  bool near_ = side < 150.0; vec3 Lw = L * uSeaRot; float sun = near_ ? 1.0 - meets(vPos + vec3(0.0, 0.05, 0.0), Lw, 0.6).x : 1.0;
  vec3 sky = textureLod(tEnv, R, 0.35 + 5.0 * rough).rgb * uEnvGain;
  if (near_ && uFine > 0.5) { vec3 Rw = R * uSeaRot; vec4 m = meets(vPos, Rw, 0.3 + 6.0 * rough); if (m.x > 0.0) { vec3 paint = m.y < -2.3 ? vec3(0.030, 0.028, 0.027) : m.y < 1.9 ? vec3(0.150, 0.040, 0.024) : vec3(0.42, 0.37, 0.27); float face = m.w > 1.5 ? -sign(Rw.z) * Lw.z : -sign(Rw.x) * Lw.x; sky = mix(sky, paint * 0.3183 * (uSunCol * max(face, 0.0) + uSkyE * 0.62), m.x * (1.0 - smoothstep(60.0, 150.0, m.z))); } }
  vec3 spec = sky * F;
  { vec3 H = normalize(L + V); vec2 h = H.xz / max(H.y, 0.03) + s; float VH = max(dot(V, H), 0.0), left = 0.00035 + lost * 0.13;
    // Flashes: slopes drawn anew for every few pixels and every moment, as steep as the ones that were lost.
    float lod = log2(max(pn, 0.0015) * 70.0), l0 = floor(lod); vec2 g = mix(chopAt(P / exp2(l0) + uSTime * vec2(0.23, 0.31)), chopAt(P / exp2(l0 + 1.0) + uSTime * vec2(0.23, 0.31)), lod - l0); h += g * sqrt(lost * 0.70);
    float D = exp(-dot(h, h) / left) / (3.1416 * left * pow(max(H.y, 0.1), 4.0) * 4.0 * max(V.y, 0.045)), Fs = 0.02 + 0.98 * pow(1.0 - VH, 5.0); spec += uSunCol * uDisc * sun * min(D * Fs * max(L.y, 0.12) * 0.55, 13.0) * smoothstep(0.0, 0.02, L.y); }

  // The body: black-green from above, green where the light comes through the back of a wave.
  float up = max(L.y, 0.0), lift = clamp(vS.y / 0.9 * 0.5 + 0.5, 0.0, 1.0); vec3 lit = (uSunCol * up * sun + uSkyE) * 0.3183; vec3 body = vec3(0.012, 0.034, 0.040) * lit * 1.5;
  body += vec3(0.012, 0.060, 0.052) * uSunCol * sun * 0.3183 * pow(max(dot(-V.xz, L.xz) / max(length(L.xz), 1e-3), 0.0), 3.0) * lift * smoothstep(0.02, 0.35, V.y + s.y * 0.4) * 0.55; body = mix(body, vec3(0.05, 0.13, 0.125) * lit, clamp(foam * 1.4 + lane * 0.12, 0.0, 0.8)); // air in the water
  vec3 col = body * (1.0 - F) + spec;

  // White: a few crests, and what she leaves.
  { float crest = texture2D(tChop, (P - uSTime * vec2(1.4, 2.6)) / 57.0).b * 0.62 + texture2D(tChop, P / 143.0 + uSTime * 0.002).b * 0.38 + vS.y * 0.05; foam = max(foam, smoothstep(0.735, 0.80, crest) * 0.62 * (1.0 - lane)); }
  if (foam > 0.003) { vec2 r = P - drift, e = chopAt(r / 6.1 + 0.2) * 0.16; float b0 = texture2D(tChop, (r + e) / 6.7).a, b1 = texture2D(tChop, (r.yx - e * 0.6) / 2.3 + 0.3).a * (0.55 + 0.9 * texture2D(tChop, r / 3.1).b), fine = 1.0 - smoothstep(0.05, 0.5, pm), n = mix(0.52, b0 * 0.42 + b1 * 0.58, fine), c = mix(0.86, 0.12, foam), k = mix(foam * 0.72, smoothstep(c - 0.10, c + 0.24, n), fine) * smoothstep(0.0, 0.10, foam); col = mix(col, vec3(0.74, 0.77, 0.76) * lit * (0.86 + 0.3 * n), clamp(k, 0.0, 1.0) * 0.94); }
  gl_FragColor = vec4(min(atmoApply(col, ray), vec3(60.0)), 1.0);
}`;
/** Half the beam at the bow and at the stern, for the loop above. */ function i0(a, b) { return `(i == 0 ? ${f(a)} : ${f(b)})`; }

const _q = new Quaternion(), _e = new Vector3(), _x = new Vector3(1, 0, 0), _z = new Vector3(0, 0, 1), _t = new Quaternion(), _m = new Matrix4(), DEG = Math.PI / 180;
export function createSea() {
  let m = null, now = 0; const turn = new Quaternion(), back = new Quaternion();
  const u = { ...atmoUniforms, tEnv: { value: null }, uEnvGain: { value: 1 }, tChop: { value: null }, uSTime: { value: 0 }, uAt: { value: new Vector2() }, uEye: { value: new Vector3() }, uSeaRot: { value: new Matrix3() }, uSunCol: { value: new Color(6, 4, 2.4) }, uSkyE: { value: new Color(0.4, 0.5, 0.7) }, uDisc: { value: 1 }, uFine: { value: 1 }, uMoor: { value: new Vector2(-54, STERN + 118 - PIVOT.z) }, uBox: { value: HULL.map((b) => new Vector4(b[0], b[1], b[2], b[3])) }, uTop: { value: HULL.map((b) => b[4]) } };
  const api = {
    u, /** World y of the calm surface. */ level: LODESTAR.sea, /** How much of the roll there is, 0..1: 0 for a camera that is itself at sea in something that rolls. */ sway: 1,
    /** From the frame of the sea to the world, and its inverse. Kept up by tick(). */ turn, back,
    material() { return (m ??= (u.tChop.value = chopTexture(), new ShaderMaterial({ name: 'M_sea', vertexShader: VERT, fragmentShader: FRAG, uniforms: u, side: DoubleSide, fog: false }))); },
    /** Where the roll is at a time: before the sky and the coast are put in their places. */
    tick(time = 0) { now = time; const k = api.sway * DEG, a = Math.sin((time / ROLL.every) * Math.PI * 2) * 0.86 + Math.sin((time / (ROLL.every * 1.63)) * Math.PI * 2 + 1.1) * 0.14, b = Math.sin((time / ROLL.second) * Math.PI * 2 + 0.6); turn.setFromAxisAngle(_z, ROLL.roll * a * k).multiply(_t.setFromAxisAngle(_x, ROLL.pitch * b * k)); back.copy(turn).invert(); u.uSeaRot.value.setFromMatrix4(_m.makeRotationFromQuaternion(back)); u.uSTime.value = time % 7200; },
    /** World y of the water over a place (world x, z), swell and roll and all, now. */
    heightAt(x, z) { const p = _e.set(x - PIVOT.x, 0, z - PIVOT.z), t = now % 7200; let h = 0; for (const s of SWELL) h += s.a * Math.sin(p.x * s.x + p.z * s.z - s.w * t); p.y = h; return p.applyQuaternion(turn).y + PIVOT.y; },
    /** Before a frame: the eye, the time, the sky to be mirrored. fine: false on low. */
    update(eye, time = now, env = null, gain = 1, fine = true) { u.tEnv.value = env; u.uEnvGain.value = gain; u.uFine.value = fine ? 1 : 0; if (eye) u.uEye.value.copy(eye).sub(PIVOT).applyQuaternion(back); },
    reset() { api.sway = 1; api.tick(now); },
  }; api.tick(0); return api;
}
