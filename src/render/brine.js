// The floor of the pans (part ten, section 22 of docs/ARCHITECTURE.md): ctx.render.brine. One shared shader. Dry: matt clay in plates, cracked, with a bloom of salt. Wet: a still mirror two fingers deep with the cloud in it. About to go live: it shivers. Live: vitriol blue in branching lines that run in from the bar.
// Geometry, all but `position` may be missing: `normal`, and `brine` (vec4, written by whoever draws the pans):
//   x  0 dry .. 1 wet. In between the brine stands in the low places, the plates are still dark from it, and it leaves a white rim: flooding (vertex by vertex, from the standpipe) and drying are the same thing.
//   y  0..1 live. How far the current has got: at 0.25 it stands 2 m round the bar, at 0.5 7 m, from 0.75 on everywhere. Run it up in about 0.2 s; running it down takes the light back to the bar. x may go to 0 meanwhile.
//   z  0..1 about to go live (it shivers, with a thread of blue in it).
//   w  metres to the nearest bar in this pan / 8 (may be more than 1). Along the bar it bends, so a pan wants vertices about a metre apart; four corners will do for a pan that is never live.
//   Without `brine` a pan is dry.
//   - A standard material with a surface of its own, so sun, shadows, sky, lamps, flashes and haze are everybody's. The mirror is the environment map: cloud and sky, no walls and no robots. The pattern lies in world metres; the pans are level.
//   - Rings: rain (wearGlobals.uRain) all over it, and one for every foot: ring(pos, power). The renderer calls that for steps on the surface `brine` by itself.
//   - Under the roof of the cell house the lamps nearest to the camera stand in it.
import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NoColorSpace, RGBAFormat, RepeatWrapping, Vector4 } from 'three';
import { CELLHOUSE, inHouse, lampsOf } from './canal.js'; import { CRUST_PARS, VITRIOL, crustUniforms, vec3of } from './crust.js'; import { rimeUniforms } from './rime.js'; import { CUT_LAMP } from './water.js';

const S = 512, rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Lamps in the brine at once. */ export const BRINE_LAMPS = 6; /** Rings of feet at once. */ export const RINGS = 6;
/** Metres of one tile: plates of clay, branches of current. */ const PLATE = 3.4, FORK = 5.2; /** Pixels from a line at which r and b are down to 0. */ const CRACK = 9, WIRE = 14;
/** The one texture of its own, tiling, 0..255: r nearness of a crack between two plates, g the plate itself (a level a plate), b nearness of a branch of the current, a small swell for the water. */
export function panPixels() {
  const out = new Uint8Array(S * S * 4), W = S - 1, R = rng(51077), C = 11, cell = S / C, pts = Array.from({ length: C * C }, (_, i) => [((i % C) + 0.12 + 0.76 * R()) * cell, (Math.floor(i / C) + 0.12 + 0.76 * R()) * cell, R()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { // plates: how far to the line half-way between the two nearest points
    const ci = Math.floor(x / cell), cj = Math.floor(y / cell), near = []; let best = 1e9, bx = 0, by = 0, tone = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = ci + i, b = cj + j, p = pts[((b + C) % C) * C + ((a + C) % C)], px = p[0] + Math.floor(a / C) * S - x, py = p[1] + Math.floor(b / C) * S - y, d = px * px + py * py; near.push([px, py]); if (d < best) { best = d; bx = px; by = py; tone = p[2]; } }
    let edge = 1e9; for (const [px, py] of near) { const dx = px - bx, dy = py - by, l = Math.hypot(dx, dy); if (l > 1e-6) edge = Math.min(edge, ((px + bx) * dx + (py + by) * dy) / (2 * l)); } const k = (y * S + x) * 4; out[k] = Math.round(255 * Math.max(0, 1 - edge / CRACK)); out[k + 1] = Math.round(255 * tone);
  }
  // Branches: a jagged trunk that throws off thinner ones, and those again, always onwards, never back.
  const dab = (x, y, h) => { for (let j = Math.floor(y - WIRE); j <= y + WIRE; j++) for (let i = Math.floor(x - WIRE); i <= x + WIRE; i++) { const d = Math.hypot(i - x, j - y), v = Math.round(255 * h * (1 - d / WIRE)), k = ((j & W) * S + (i & W)) * 4 + 2; if (v > out[k]) out[k] = v; } };
  const branch = (x, y, a, len, h, sub) => { let bend = 0; for (let i = 0; i < len; i += 1.6) { dab(x, y, h); if (R() < 0.16) bend = (R() - 0.5) * 1.5; x += Math.cos(a + bend) * 1.6; y += Math.sin(a + bend) * 1.6; if (sub && R() < 0.045) branch(x, y, a + (R() < 0.5 ? -1 : 1) * (0.4 + 0.6 * R()), len * (0.25 + 0.3 * R()), h * 0.86, sub - 1); } };
  for (let i = 0; i < 7; i++) branch(R() * S, R() * S, i * 0.9 + R() * 0.5, 230 + R() * 170, 1, 2);
  // Swell: three octaves of smooth noise.
  const sum = new Float32Array(S * S); { let amp = 1; for (let o = 0, f = 8; o < 3; o++, f *= 2, amp *= 0.5) { const g = Float32Array.from({ length: f * f }, R), at = (i, j) => g[(j % f) * f + (i % f)], e = (t) => t * t * t * (t * (t * 6 - 15) + 10); for (let y = 0; y < S; y++) { const v = (y / S) * f, j = Math.floor(v), t = e(v - j); for (let x = 0; x < S; x++) { const u = (x / S) * f, i = Math.floor(u), s = e(u - i); sum[y * S + x] += amp * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t); } } } }
  for (let i = 0; i < S * S; i++) out[i * 4 + 3] = Math.round((255 * sum[i]) / 1.75); return out;
}
let made = null;
export function panTexture() { if (made) return made; const real = typeof document !== 'undefined'; made = new DataTexture(real ? panPixels() : new Uint8Array([0, 128, 0, 128]), real ? S : 1, real ? S : 1, RGBAFormat); made.name = 'pan'; made.wrapS = made.wrapT = RepeatWrapping; made.magFilter = LinearFilter; made.minFilter = LinearMipmapLinearFilter; made.generateMipmaps = real; made.colorSpace = NoColorSpace; made.anisotropy = 8; made.needsUpdate = true; return made; }

const PARS = /* glsl */`
varying vec4 vBrine; varying vec3 vBrineW;
uniform sampler2D tPan; uniform float uBrineTime; uniform vec4 uRing[${RINGS}], uBrineLamp[${BRINE_LAMPS}]; uniform int uRings, uBrineLamps;
float bRough = 0.95, bWet = 0.0, bLive = 0.0; vec2 bTilt = vec2(0.0); vec3 bGlow = vec3(0.0);
${CRUST_PARS}
/** Branches of the current at p, w metres wide; px: metres a pixel. Thinner than a pixel they get fainter, not thinner. */
float bWire(vec2 p, float w, float px) { float d = (1.0 - texture2D(tPan, p / ${FORK.toFixed(1)}).b) * ${((WIRE / S) * FORK).toFixed(4)}, e = max(w, px * 0.7); return smoothstep(e + px * 0.6, e * 0.2, d) * min(1.0, w / (px * 0.7)); }
/** Rings of raindrops: slope of the water. */
vec2 bDrops(vec2 p, float cell, float t) { vec2 q = p / cell, id = floor(q), r = hpRimeHash(id); float s = t * (0.8 + 0.5 * r.x) + r.y * 7.0, k = fract(s); vec2 c = 0.3 + 0.4 * hpRimeHash(id + floor(s) * 3.7), d = (fract(q) - c) * cell; float l = length(d), e = (l - k * cell * 0.30) / (cell * 0.035); return d / max(l, 1e-3) * e * exp(-e * e) * (1.0 - k) * (1.0 - k); }
vec3 bLamps(vec3 n, vec3 p, float rough) { vec3 V = normalize(cameraPosition - p), sum = vec3(0.0); float a = max(rough * rough, 0.008), a2 = a * a;
  for (int i = 0; i < ${BRINE_LAMPS}; i++) { if (i >= uBrineLamps) break; vec3 d = uBrineLamp[i].xyz - p; float q = dot(d, d); d *= inversesqrt(q); float nl = dot(n, d); if (nl <= 0.0) continue; vec3 H = normalize(d + V); float nh = max(dot(n, H), 0.0), t = nh * nh * (a2 - 1.0) + 1.0, f = 0.03 + 0.97 * pow(1.0 - max(dot(V, H), 0.0), 5.0); sum += ${vec3of(CUT_LAMP)} * (uBrineLamp[i].w * nl * f * a2 / (4.0 * PI * t * t * max(q, 0.6)) / max(0.25, max(dot(n, V), nl))); }
  return min(sum, vec3(5.0)); }
`;
const SURFACE = /* glsl */`
{
  vec2 P = vBrineW.xz, fx = dFdx(P), fy = dFdy(P); float pl = max(length(fx), length(fy)), px = mix(min(length(fx), length(fy)), pl, 0.35), near = 1.0 - smoothstep(0.012, 0.05, pl);
  vec3 tint = diffuseColor.rgb, V = normalize(cameraPosition - vBrineW); float c0 = texture2D(tFrost, P / 8.7).g, c1 = texture2D(tFrost, P / 2.3 + 0.31).g, c2 = texture2D(tFrost, P / 0.61 + 0.17).g; vec2 L = P / ${PLATE.toFixed(1)} + (vec2(c1, c0) - 0.5) * 0.055, pan = texture2D(tPan, L).rg; // the plates lie a little crooked, or they would be paving
  float live = clamp(vBrine.y, 0.0, 1.0), soon = clamp(vBrine.z, 0.0, 1.0), bar = max(vBrine.w, 0.0) * 8.0, high = c0 * 0.45 + c1 * 0.30 + 0.25 * pan.g, x = clamp(vBrine.x, 0.0, 1.0);
  float level = x * 1.24 - 0.12, w = smoothstep(high - 0.045, high + 0.045, level), damp = smoothstep(high - 0.55, high, level) * step(0.002, x), rim = smoothstep(high - 0.16, high - 0.02, level) * (1.0 - w) * step(0.002, x);
  // Dry: plates of clay, each a little different, dark cracks between them, salt where the last of the brine stood: along the cracks and in patches.
  float crack = smoothstep(0.52, 0.92, pan.r + (c2 - 0.5) * 0.30) * smoothstep(0.12, 0.45, c1 + 0.25 * pan.g), lip = smoothstep(0.0, 0.55, pan.r) * (1.0 - crack), bloom = clamp(smoothstep(0.46, 0.90, c0 * 0.55 + c1 * 0.30 + c2 * 0.15) * 0.80 + lip * 0.26 * smoothstep(0.3, 0.8, c1) + 0.10 * c2, 0.0, 0.92);
  vec3 clay = tint * (0.74 + 0.20 * pan.g + 0.22 * (c1 - 0.5) + 0.26 * (c2 - 0.5)), col = mix(clay, vec3(0.70, 0.675, 0.635) * (0.88 + 0.2 * c2), bloom); col *= 1.0 - 0.72 * crack * mix(0.55, 1.0, near); bRough = 0.95;
  if (near > 0.0 && w < 1.0) { const float E = 0.012; float a = texture2D(tPan, L + vec2(E / ${PLATE.toFixed(1)}, 0.0)).r, b = texture2D(tPan, L + vec2(0.0, E / ${PLATE.toFixed(1)})).r; bTilt = vec2(a - pan.r, b - pan.r) * 1.5 * near + (vec2(c2) - 0.5) * 0.10 * near; }
  col = mix(col, col * 0.46, damp * 0.8); bRough = mix(bRough, 0.55, damp * 0.8); col = mix(col, vec3(0.76, 0.765, 0.76), rim * (0.45 + 0.4 * c2)); // the white rim it leaves as it goes
  if (w > 0.0) {
    // Two fingers of water: the floor under it, dark, a little shifted, and over it a true level that hardly moves.
    vec2 into = -(V.xz) / max(V.y, 0.25) * 0.03; float under = texture2D(tPan, L + into / ${PLATE.toFixed(1)}).r; vec3 bed = tint * vec3(0.105, 0.135, 0.150) * (0.80 + 0.4 * c1) * (1.0 - 0.30 * near * smoothstep(0.4, 0.86, under)); bed = mix(bed, vec3(0.20, 0.23, 0.24), 0.12 * bloom);
    vec2 q = P / 2.9 + uBrineTime * vec2(0.011, -0.007); const float H = 0.02; float s0 = texture2D(tPan, q).a; vec2 slope = vec2(texture2D(tPan, q + vec2(H, 0.0)).a - s0, texture2D(tPan, q + vec2(0.0, H)).a - s0) * 0.05;
    if (soon + live > 0.0) { float k = max(soon, live * 0.8); vec2 a = P * 58.0 + c2 * 9.0, b = P * 12.0 + vec2(c1, c0) * 11.0; /* bent, or it is corrugated iron */ slope += k * (near * 0.085 * vec2(sin(a.x + a.y * 0.31 + uBrineTime * 41.0) * cos(a.y * 0.7), sin(a.y - a.x * 0.27 - uBrineTime * 37.0) * cos(a.x * 0.7)) + 0.022 * vec2(sin(b.x + b.y * 0.4 + uBrineTime * 19.0), sin(b.y - b.x * 0.3 - uBrineTime * 23.0))); }
    float drops = 0.0; vec2 still_ = slope; if (uRain > 0.0) { drops = uRain * mix(1.0, 0.0, smoothstep(0.02, 0.09, pl)); if (drops > 0.0) slope += drops * 0.80 * (bDrops(P, 0.34, uBrineTime * 1.6) + bDrops(P.yx + 5.3, 0.23, uBrineTime * 1.9)); }
    for (int i = 0; i < ${RINGS}; i++) { if (i >= uRings) break; vec4 r = uRing[i]; vec2 d = P - r.xy; float l = length(d), e = (l - r.z * 1.5) / (0.045 + r.z * 0.06); slope += d / max(l, 1e-3) * (e * exp(-e * e) + 0.5 * (e + 2.4) * exp(-(e + 2.4) * (e + 2.4))) * r.w * 0.5; }
    bed += vec3(0.16, 0.18, 0.18) * min(length(slope - still_) * 2.2, 1.0); // a crest is a little white, or under an even sky nobody would see it
    float smooth_ = mix(0.03, 0.17, max(uRain * smoothstep(0.02, 0.09, pl), max(soon, live) * (1.0 - near) * 0.6)); col = mix(col, bed, w); bRough = mix(bRough, smooth_, w); bTilt = mix(bTilt, slope, w);
  }
  bWet = w;
  // Current. It comes out of the bar and gets as far as "live" says; it is in the brine, and in what is still damp of it.
  if (live + soon > 0.004) {
    float t = uBrineTime, ragged = (c1 - 0.5) * 2.2, got = 34.0 * live * live, on = smoothstep(got, got - 2.4, bar + ragged) * smoothstep(0.0, 0.22, live), front = on * (1.0 - smoothstep(got - 5.0, got - 1.5, bar + ragged)) * step(live, 0.85);
    // Two sets of branches, each redrawn somewhere else while the other one stands, so that it crawls and never blinks.
    float wires = 0.0, thin = 0.0; for (int i = 0; i < 2; i++) { float s = t * 2.6 + 0.5 * float(i), k = fract(s), f = sin(k * PI); vec2 o = hpRimeHash(vec2(floor(s), float(i) * 7.0 + 1.0)) * 9.0, q = P + o + (c1 - 0.5) * 0.22 * k; if (i == 1) q = q.yx * vec2(1.0, -1.0); wires += f * bWire(q, 0.030, px); thin += f * bWire(q * 2.1 + 3.3, 0.022, px * 2.1); }
    float run = 0.5 + 0.5 * sin(bar * 1.9 - t * 15.0 + ragged), beat = 0.45 + 0.85 * run * run * run; // it runs outwards, always away from the bar
    vec3 blue = ${vec3of(VITRIOL)}, core = vec3(0.050, 0.185, 1.0); bLive = on;
    bGlow = on * (blue * (0.50 + 0.34 * run + 0.9 * front) + blue * 1.5 * thin * beat + core * 2.6 * wires * beat); bGlow *= mix(0.55, 1.0, max(w, damp)) * (uBrineLamps > 0 ? 0.45 : 1.0); /* the eye is open under the roof */ bGlow += soon * (1.0 - on) * max(w, 0.35) * blue * (0.03 + 0.38 * thin * step(0.35, fract(t * 1.3 + c0 * 3.0)));
  }
  diffuseColor.rgb = col;
}
`;
const SUM = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
const swap = (src, a, b) => { if (!src.includes(a)) console.warn('[brine] shader has changed:', a); return src.replace(a, b); };

/** material({tint}): one shared material per tint of the dry clay. ring(world position, power 0..1): a foot. update(camera position, seconds): the renderer calls it once a frame, the stand-in too (without arguments). */
export function createBrine() {
  const made = new Map(), lamps = lampsOf(CELLHOUSE), rings = []; let now = 0;
  const u = { ...rimeUniforms, ...crustUniforms, tPan: { get value() { return panTexture(); } }, uBrineTime: { value: 0 }, uRing: { value: Array.from({ length: RINGS }, () => new Vector4()) }, uRings: { value: 0 }, uBrineLamp: { value: Array.from({ length: BRINE_LAMPS }, () => new Vector4()) }, uBrineLamps: { value: 0 } };
  const compile = function (s) {
    Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 brine; varying vec4 vBrine; varying vec3 vBrineW;'), '#include <project_vertex>', `#include <project_vertex>
      { vBrine = brine; vec4 q = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      q = instanceMatrix * q;
      #endif
      vBrineW = (modelMatrix * q).xyz; }`);
    let f = s.fragmentShader; f = swap(f, '#include <common>', `#include <common>\n${PARS}`); f = swap(f, '#include <map_fragment>', SURFACE); f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = bRough;');
    f = swap(f, '#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(bTilt.x, 0.0, bTilt.y, 0.0)).xyz);'); f = swap(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance = bGlow;');
    // Live brine gives up most of its mirror, or at a flat angle the sky in it would wash the blue out. A low sun in it may glitter, not burn a hole in the picture.
    f = swap(f, SUM, `
      totalSpecular = min(reflectedLight.directSpecular, vec3(9.0)) + reflectedLight.indirectSpecular * mix(1.0, 1.7, bWet);
      // Under the roof the look-up only knows how bright it is up there, not that the lamps are points in the dark: less of the one, more of the other.
      if (uBrineLamps > 0 && bWet > 0.0) totalSpecular = mix(totalSpecular, totalSpecular * 0.42, bWet * smoothstep(0.8, 0.4, hpShelterHere)) + bWet * 2.2 * bLamps(inverseTransformDirection(normal, viewMatrix), vBrineW, material.roughness);
      totalSpecular *= 1.0 - 0.78 * bLive; totalDiffuse *= 1.0 - 0.55 * bLive;\n${SUM}`); s.fragmentShader = f;
  };
  return {
    /** Uniforms all of them share. */ u,
    material({ tint = null } = {}) {
      const c = new Color(tint ?? 0x8a8478), key = c.getHexString(); let m = made.get(key); if (m) return m;
      m = new MeshStandardMaterial({ name: 'M_brine', color: c, roughness: 0.4, metalness: 0, side: DoubleSide }); m.defaultAttributeValues = { brine: [0, 0, 0, 0.5], normal: [0, 1, 0] }; m.onBeforeCompile = compile; m.customProgramCacheKey = () => 'brine'; made.set(key, m); return m;
    },
    ring(pos, power = 0.5) { if (!made.size) return; if (rings.length >= RINGS) rings.shift(); rings.push({ x: pos.x, z: pos.z, t: now, p: Math.min(1, power) }); },
    update(eye = null, time = 0) {
      now = time; u.uBrineTime.value = time % 600; for (let i = rings.length - 1; i >= 0; i--) if (time - rings[i].t > 1.3 || time < rings[i].t) rings.splice(i, 1);
      u.uRings.value = rings.length; rings.forEach((r, i) => { const a = time - r.t; u.uRing.value[i].set(r.x, r.z, a, r.p * (1 - a / 1.3) ** 2); });
      const n = eye && made.size && inHouse(eye, 24) ? Math.min(BRINE_LAMPS, lamps.length) : 0; u.uBrineLamps.value = n; if (!n) return; for (const l of lamps) l.d_ = l.distanceTo(eye); lamps.sort((a, b) => a.d_ - b.d_); const far = lamps[n]?.d_ ?? 1e9;
      for (let i = 0; i < n; i++) { const l = lamps[i]; u.uBrineLamp.value[i].set(l.x, l.y, l.z, 8 * l.power * Math.min(1, Math.max(0, (far - l.d_) / (far * 0.12)))); }
    },
    reset() { rings.length = 0; },
  };
}
