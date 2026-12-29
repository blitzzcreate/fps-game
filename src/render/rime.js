// Rime (part nine, section 21 of docs/ARCHITECTURE.md): frost that has grown on things. Blue-white, sparkling, in feathers on whatever looks up or into the wind and along every worn edge. It is not the salt cake: that is matt, bone-white and lies in the hollows, and it stays as it is underneath.
//   - wearGlobals.uFrost (materials.js) says how much of it there is, 0..1. Every WearMaterial has it; `frost` among its parameters scales it (0: never), and whatever glows has none.
//   - withRime(material, k) puts it on any other lit material whose geometry has a uv in metres. RIME_PARS and hpRime() are there for shaders that do their own thing.
//   - Rime (at the end) is what the renderer runs: the works stand in rime from the moment they come on stage, and lose it when the stop valve is shut.
// frostTexture() is the one texture for this and for the ice (ice.js): r distance to the nearest crack, g clouds (every value equally common), b bubbles, a feathers. Worked out once, when the first shader asks for it; no file.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, RepeatWrapping, Vector3 } from 'three';
import { clamp01, smoothstep } from '../core/math.js';

const S = 512; /** Pixels from a crack at which r is down to 0. */ export const CRACK_PX = 10;
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** The four channels, tiling, 0..255. */
export function frostPixels() {
  const N = S * S, out = new Uint8Array(N * 4), W = S - 1, R = rng(90417);
  /** Visit the pixels within r of a point; f(index, distance). */ const dab = (x, y, r, f) => { const x0 = Math.floor(x - r), x1 = Math.ceil(x + r), y0 = Math.floor(y - r), y1 = Math.ceil(y + r); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot(i - x, j - y); if (d < r) f(((j & W) * S + (i & W)) * 4, d); } };
  const keep = (k, v) => { v = Math.round(v * 255); if (v > out[k]) out[k] = v; };
  // Cracks: long, nearly straight, with a kink here and there, and shorter ones that leave them.
  const crack = (x, y, a, len, sub) => { let turn = 0; for (let i = 0; i < len; i += 1.1) { dab(x, y, CRACK_PX, (k, d) => keep(k, 1 - d / CRACK_PX)); if (R() < 0.012) a += (R() - 0.5) * 0.9; turn = turn * 0.97 + (R() - 0.5) * 0.0022; a += turn; x += Math.cos(a) * 1.1; y += Math.sin(a) * 1.1; if (sub && R() < 0.006) crack(x, y, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.8), 40 + R() * 170, sub - 1); } };
  for (let i = 0; i < 7; i++) crack(R() * S, R() * S, i * 1.9 + R() * 0.8, 300 + R() * 380, 2);
  // Clouds: four octaves, then spread out so that every value covers the same share.
  const cloud = new Float32Array(N); { let amp = 1; for (let o = 0, f = 4; o < 5; o++, f *= 2, amp *= 0.55) { const g = Float32Array.from({ length: f * f }, R); for (let y = 0; y < S; y++) { const v = (y / S) * f, j = Math.floor(v), t = v - j, ty = t * t * (3 - 2 * t), a = (j % f) * f, b = ((j + 1) % f) * f; for (let x = 0; x < S; x++) { const u = (x / S) * f, i = Math.floor(u), s = u - i, tx = s * s * (3 - 2 * s), i0 = i % f, i1 = (i + 1) % f; cloud[y * S + x] += amp * ((g[a + i0] * (1 - tx) + g[a + i1] * tx) * (1 - ty) + (g[b + i0] * (1 - tx) + g[b + i1] * tx) * ty); } } } }
  { let lo = 9, hi = -9; for (const v of cloud) { if (v < lo) lo = v; if (v > hi) hi = v; } const B = 2048, bins = new Uint32Array(B), at = (v) => Math.min(B - 1, Math.floor(((v - lo) / (hi - lo)) * B)); for (const v of cloud) bins[at(v)]++; let sum = 0; const rank = Float32Array.from(bins, (n) => (sum += n) / N); for (let i = 0; i < N; i++) out[i * 4 + 1] = Math.round(rank[at(cloud[i])] * 255); }
  // Bubbles, risen in strings and flattened under the next skin of ice.
  for (let i = 0; i < 75; i++) { let x = R() * S, y = R() * S; const a = R() * 6.283, n = 3 + R() * 14; for (let j = 0; j < n; j++) { const r = 1.5 + R() * R() * 7; dab(x, y, r, (k, d) => keep(k + 2, smoothstep(r, r - 1.6, d) * (0.45 + 0.55 * (d / r) ** 3))); x += Math.cos(a) * (r + 3 + R() * 9) + (R() - 0.5) * 6; y += Math.sin(a) * (r + 3 + R() * 9) + (R() - 0.5) * 6; } }
  // Feathers: a spine with barbs at sixty degrees, highest along the spine and at the root.
  const needle = (x, y, a, len, w, h) => { for (let i = 0; i < len; i += 0.8) { const t = 1 - i / len, r = 0.9 + w * t; dab(x + Math.cos(a) * i, y + Math.sin(a) * i, r, (k, d) => keep(k + 3, h * (0.35 + 0.65 * t) * (1 - (d / r) ** 2))); } };
  for (let i = 0; i < 520; i++) { const x = R() * S, y = R() * S, a = R() * 6.283, len = 18 + R() * 46, h = 0.55 + 0.45 * R(); needle(x, y, a, len, 1.7, h); for (let j = 3; j < len; j += 3.2) { const l = (len - j) * (0.30 + 0.12 * R()); for (const s of [-1, 1]) needle(x + Math.cos(a) * j, y + Math.sin(a) * j, a + s * 1.02, l, 0.7, h * 0.8 * (1 - 0.6 * (j / len))); } }
  return out;
}
let made = null;
export function frostTexture() {
  if (made) return made; const real = typeof document !== 'undefined'; made = new DataTexture(real ? frostPixels() : new Uint8Array([0, 128, 0, 0]), real ? S : 1, real ? S : 1, RGBAFormat); made.name = 'frost'; made.wrapS = made.wrapT = RepeatWrapping; made.magFilter = LinearFilter; made.minFilter = LinearMipmapLinearFilter; made.generateMipmaps = real; made.colorSpace = NoColorSpace; made.anisotropy = 8; made.needsUpdate = true; return made;
}

/** Where rime grows towards, world: the wind it grew in came over the harbour, from the right and a little from behind, so whoever walks out along the mole sees the furred sides. */
export const RIME_WIND = new Vector3(0.80, 0.10, 0.59).normalize();
/** Linear albedo: under the salt's 0.80, and blue where that is yellow. */ export const RIME_COLOR = [0.66, 0.735, 0.82];
/** Uniforms, shared; materials.js spreads them into wearGlobals. */
export const rimeUniforms = { /** How much rime there is, 0..1. */ uFrost: { value: 0 }, uRimeWind: { value: RIME_WIND }, tFrost: { get value() { return frostTexture(); } } };

export const RIME_PARS = /* glsl */`
#ifndef HP_RIME
#define HP_RIME
uniform float uFrost; uniform vec3 uRimeWind; uniform sampler2D tFrost;
vec2 hpRimeHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
/** Crystals that catch the light: xy how a facet is tilted, z 1 where there is one. p in metres; the grains grow with the distance, so that they neither boil nor vanish, and are gone at about forty metres. */
vec3 hpSparkle(vec2 p) { vec2 g = p * 260.0; float l = max(ceil(log2(max(sqrt(length(dFdx(g)) * length(dFdy(g))), 1e-4) * 0.8)), 0.0); vec2 id = floor(g * exp2(-l)) + l * 17.0, r = hpRimeHash(id), s = hpRimeHash(id + 41.7); return vec3((s - 0.5) * 1.1, step(0.978, r.x) * smoothstep(5.6, 2.0, l)); }
/**
 * Rime on a surface: how much of it is covered, 0..1. n: world normal, uv: metres, open: 1 in the open .. 0 in a corner, edge: 1 on a worn edge, k: how much this thing takes.
 * bump: slope of the feathers in uv, to be added to the normal; rough: of the rime itself.
 */
float hpRime(vec3 n, vec2 uv, float open, float edge, float k, out vec2 bump, out float rough) {
  bump = vec2(0.0); rough = 0.86; float up = smoothstep(0.10, 0.85, n.y), wind = clamp(dot(n, uRimeWind) * 1.2, 0.0, 1.0), lee = smoothstep(0.1, 0.9, -dot(n, uRimeWind)) * (1.0 - up);
  float a = uFrost * k * mix(0.42, 1.0, open) * clamp(0.17 + 0.42 * up + 0.52 * wind * (1.0 - 0.5 * up) + 0.50 * edge - 0.13 * lee - 0.17 * smoothstep(-0.3, -0.9, n.y), 0.0, 0.90); if (a <= 0.004) return 0.0;
  vec2 q = uv * 1.3; float h = texture2D(tFrost, q).a, hx = texture2D(tFrost, q + vec2(0.0024, 0.0)).a, hy = texture2D(tFrost, q + vec2(0.0, 0.0024)).a, far = texture2D(tFrost, uv * 0.083 + 0.31).g, mid = texture2D(tFrost, uv * 0.39 + 0.17).g, fine = texture2D(tFrost, uv * 1.7 + 0.43).g;
  // Thick where it has grown, a grey breath of it all round that: a hard edge between white and tar is a dazzle pattern, not frost.
  float m = clamp((far * 0.40 + mid * 0.36 + fine * 0.22 + h * 0.30 - 0.54) * 1.42 + 0.5, 0.0, 1.0), c = smoothstep(1.0 - a - 0.10, 1.0 - a + 0.17, m); c = max(c, 0.46 * smoothstep(1.0 - a - 0.62, 1.0 - a + 0.05, m) * (0.64 + 0.13 * h + 0.24 * texture2D(tFrost, uv * 4.3 + 0.19).a + 0.40 * (fine - 0.5))); /* the veil: small crystals close together, or single needles lie on bare stone like scratches */ vec3 s = hpSparkle(uv); bump = vec2(h - hx, h - hy) * 1.5; bump = mix(bump, s.xy, s.z); rough = mix(rough, 0.24, s.z); return c;
}
/** Its colour: thin where it ends, whiter on the backs of the feathers. */
vec3 hpRimeColor(vec2 uv) { return vec3(${RIME_COLOR.map((v) => v.toFixed(3)).join(', ')}) * (0.88 + 0.16 * texture2D(tFrost, uv * 1.3).a); }
#endif
`;

/** Rime for a lit material that is not a WearMaterial (plaster, scanned props, lettering): k scales it. The geometry needs a uv in metres; `metres` stretches one that is not. Call it once, before the material is first drawn; not on anything that glows. */
export function withRime(m, k = 1, metres = 1) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), n = (v) => Number(v).toFixed(3); m.onBeforeCompile = function (s, r) {
    before?.call(this, s, r); Object.assign(s.uniforms, rimeUniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRimeUv;').replace('#include <project_vertex>', `#include <project_vertex>\nvRimeUv = uv * ${n(metres)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vRimeUv; float hpFrosted = 0.0, hpFrostRough = 0.9;\n${RIME_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n#ifndef FLAT_SHADED\nif (uFrost > 0.0) { vec2 b; hpFrosted = hpRime(inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix), vRimeUv, 1.0, 0.0, ${n(k)}, b, hpFrostRough); diffuseColor.rgb = mix(diffuseColor.rgb, hpRimeColor(vRimeUv), hpFrosted * 0.94); }\n#endif`)
      .replace('#include <lights_physical_fragment>', 'roughnessFactor = mix(roughnessFactor, hpFrostRough, hpFrosted); metalnessFactor *= 1.0 - hpFrosted;\n#include <lights_physical_fragment>');
  }; m.customProgramCacheKey = () => `${key()}Rime${n(k)}/${n(metres)}`; return m;
}

/** Seconds the rime takes to go once the plant is shut down, and what is left of it at noon. */ export const THAW = { seconds: 26, left: 0.10 };
/** ctx.render.rime. It writes wearGlobals.uFrost only while it has something to say: at a change of trains, after a reset, and while a set() is under way. In between anybody else may (Basin Nine under rime, convoyArt.frost). */
export class Rime {
  constructor(ctx) { this.v = this.from = this.to = 0; this.t = 1; this.dur = 0; this.ctx = ctx; ctx.events.on('convoy:train', () => this.reset()); ctx.events.on('stopvalve:turn', () => this.set(THAW.left, THAW.seconds)); }
  /** v 0..1, over so many seconds. */
  set(v, seconds = 0) { this.from = rimeUniforms.uFrost.value; this.to = clamp01(v); this.dur = seconds; this.t = seconds > 0 ? 0 : 1; if (this.t === 1) rimeUniforms.uFrost.value = this.to; }
  reset() { this.set(this.ctx.convoy?.train === 9 ? 1 : 0); }
  update(dt) { if (this.t >= 1) return; this.t = Math.min(1, this.t + dt / this.dur); rimeUniforms.uFrost.value = this.from + (this.to - this.from) * smoothstep(0, 1, this.t); }
}
