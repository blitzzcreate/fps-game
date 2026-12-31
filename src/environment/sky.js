// Sky dome and image-based light. Four skies (day, blood-orange sunset, moonlit night, early morning) cross-fade, and noon takes the place of the day when it is wanted; the sun or moon and the stars are drawn here, not in the pictures,
// so it always agrees with the light. The same shader, minus the sun and with salt below the horizon, feeds the environment map.
import { BackSide, ClampToEdgeWrapping, Color, CubeCamera, HalfFloatType, LinearFilter, Matrix3, Mesh, NoColorSpace, PMREMGenerator, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, TextureLoader, Vector3, Vector4, WebGLCubeRenderTarget } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { THUNDER_GLSL, thunderU } from './thunder.js';

const VERT = /* glsl */`varying vec3 vDir; void main() { vDir = (modelMatrix * vec4(position, 0.0)).xyz; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vDir, 1.0); gl_Position = p.xyww; }`;
export const SKY_GLSL = /* glsl */`
uniform sampler2D tLoA, tHiA, tLoB, tHiB, tLoC, tHiC, tLoD, tHiD; uniform vec4 uSkyA, uSkyB, uSkyC, uSkyD; uniform float uSkyMix, uNight, uEarly, uSkyAzA, uSkyAzB, uSkyAzC, uSkyAzD, uDetail, uSkyCap; // uSkyCap: > 0 takes the hot core out of the sunset picture, where the sun is still down
vec3 skyLayer(sampler2D lo, sampler2D hi, float az, vec3 d) { // rows: zenith at the top of the image, horizon at the bottom
  float u = fract((atan(d.z, d.x) - az) * 0.15915494 + 0.5), v = asin(clamp(d.y, 0.0, 1.0)) * 0.63661977;
  vec3 c = textureLod(lo, vec2(u, v), 0.0).rgb; if (uDetail > 0.0) c *= exp2((textureLod(hi, vec2(u, v), 0.0).rgb - 0.5) * 4.0 * uDetail); return c;
}
vec3 skyColor(vec3 d) {
  vec3 c = vec3(0.0); if (uSkyMix < 0.999) c += (1.0 - uSkyMix) * uSkyA.rgb * uSkyA.a * skyLayer(tLoA, tHiA, uSkyAzA, d); if (uSkyMix > 0.001) { vec3 b = skyLayer(tLoB, tHiB, uSkyAzB, d); if (uSkyCap > 0.0) { float m = max(b.r, max(b.g, b.b)); b *= uSkyCap / (uSkyCap + m); } c += uSkyMix * uSkyB.rgb * uSkyB.a * b; }
  if (uEarly > 0.999) c = uSkyD.rgb * uSkyD.a * skyLayer(tLoD, tHiD, uSkyAzD, d); else if (uEarly > 0.001) c = c * (1.0 - uEarly) + uEarly * uSkyD.rgb * uSkyD.a * skyLayer(tLoD, tHiD, uSkyAzD, d);
  if (uNight > 0.001) c = c * (1.0 - uNight) + uNight * uSkyC.rgb * uSkyC.a * skyLayer(tLoC, tHiC, uSkyAzC, d); return c;
}`;
const DOME = /* glsl */`
varying vec3 vDir; ${ATMO_GLSL} ${SKY_GLSL}
uniform vec3 uSunCol; uniform float uDisc, uTear, uTime, uDrift, uAnti; uniform vec3 uGroundEnv; uniform vec4 uVeil; uniform sampler2D tNoise; uniform float uStars, uMoon; uniform mat3 uMoonFrame; uniform float uMoonR, uDogs; uniform vec3 uUnder; uniform mat3 uRoll; // uRoll: from the world to a sky that rolls (the Lodestar)
#define CB_TEX
#define CB_NOISE tNoise
${THUNDER_GLSL}
/** 1 straight across the sky from the sun, 0 towards it (by compass). */
float across(vec3 d) { float o = 0.5 - 0.5 * dot(d.xz, normalize(uAtmo[2].xz)) / max(length(d.xz), 1e-3); return o * o; }
/** A low sun shines straight at the clouds on the far side of the sky: their bright parts catch the light, the rest cools to slate. */
vec3 afterglow(vec3 c, vec3 d) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)) / 0.094; return c * (1.0 + uAnti * across(d) * (vec3(-0.12, 0.02, 0.50) + vec3(0.40, 0.22, 0.10) * min(l * l, 4.0))); }
/** Dust clouds overhead, racing with the wind. When a storm ends they tear open, first around the sun. */
vec3 veil(vec3 c, vec3 d) {
  vec2 q = d.xz / (max(d.y, 0.0) + 0.24); vec2 a = q * 0.052 + vec2(uDrift * 0.0022, uDrift * 0.0075), b = q * 0.13 + vec2(uDrift * 0.004, uDrift * 0.016); float big = textureLod(tNoise, a, 0.0).r, mid = textureLod(tNoise, b, 0.0).r, fine = textureLod(tNoise, b * 3.1 + 0.4, 0.0).a, n = big * 0.50 + mid * 0.32 + fine * 0.18;
  float near = max(dot(d, uAtmo[2].xyz), 0.0), low = 1.0 - smoothstep(0.0, 0.55, d.y), cover = uTear <= 0.0 ? 1.0 : smoothstep(uTear - 0.30, uTear + 0.26, n + 0.22 * low - 0.45 * near * near * near);
  vec3 k = atmoInscatter(d) * uVeil.rgb * (0.40 + 1.15 * n); k += uSunCol * (1.0 - cover) * pow(near, 7.0) * 0.8 * step(0.001, uTear); // thin edges near the sun glow
  if (uAnti > 0.0) { // the same for the storm's own clouds, with relief from the noise
    vec2 s = normalize(uAtmo[2].xz); float h = big * 0.62 + mid * 0.38, m = textureLod(tNoise, a + s * 0.030, 1.5).r * 0.62 + textureLod(tNoise, b + s * 0.060, 1.5).r * 0.38;
    k += uSunCol * uAnti * across(d) * (0.050 + 0.24 * smoothstep(-0.16, 0.24, h - m) * smoothstep(0.08, 0.62, h) * (0.8 + 0.4 * fine)) * exp(-1.3 * max(d.y, 0.0)); }
  return mix(c, k, cover * uVeil.a);
}
#ifndef ENV
vec3 hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
/** Stars, always about a pixel wide: one per cell on the faces of a cube, most of them faint. */
vec3 stars(vec3 d) {
  vec3 a = abs(d); float m = max(a.x, max(a.y, a.z)); vec2 q = m == a.y ? d.xz / d.y : m == a.x ? d.yz / d.x : d.xy / d.z; float face = m == a.y ? 1.0 : m == a.x ? 3.0 + sign(d.x) : 7.0 + sign(d.z); vec3 s = vec3(0.0);
  float px = clamp(length(fwidth(d)) * 0.62, 2e-4, 6e-3);
  for (int i = 0; i < 2; i++) { float K = i == 0 ? 26.0 : 70.0; vec2 c = floor(q * K), f = fract(q * K); vec3 h = hash3(vec3(c + 211.0, face * 17.0 + float(i) * 5.0)), g = hash3(vec3(c.yx + 87.0, face * 31.0 + float(i))); vec2 o = (f - 0.14 - 0.72 * h.xy) / K * m; float r = length(o) / px, mag = pow(h.z, i == 0 ? 7.0 : 5.0) * (i == 0 ? 1.0 : 0.30);
    float tw = 0.82 + 0.18 * sin(uTime * (2.0 + 5.0 * g.x) + g.y * 40.0); s += mix(vec3(1.0, 0.80, 0.62), vec3(0.66, 0.80, 1.0), g.z) * mag * tw * exp(-r * r * 1.7); }
  return s;
}
/** The moon, about four times life size: a lit sphere with dark seas, a thin bright limb and a halo in the high haze. */
vec3 moon(vec3 d, float mu) {
  float R = uMoonR; vec3 p = d * uMoonFrame; vec2 q = p.xy / R; float r = length(q); vec3 c = uSunCol * (0.055 * exp(-(r - 1.0) * 0.42) + 0.035 * exp(-(r - 1.0) * 0.10)) * step(1.0, r + 0.02); if (p.z < 0.0) return vec3(0.0);
  if (r < 1.05) { vec2 s = q * (1.0 + 0.22 * r * r); float sea = textureLod(tNoise, s * 0.075 + vec2(0.21, 0.63), 1.0).r * 0.65 + textureLod(tNoise, s * 0.17 + vec2(0.7, 0.13), 0.5).g * 0.35, spot = textureLod(tNoise, s * 0.42 + 0.2, 0.0).a; float ray = smoothstep(0.32, 0.0, length(q - vec2(0.22, -0.55))) * 0.20;
    float l = mix(0.50, 1.0, smoothstep(0.34, 0.60, sea)) * (0.88 + 0.24 * spot) + ray; l *= 0.90 + 0.18 * smoothstep(0.55, 1.0, r); l *= smoothstep(-0.06, 0.42, dot(vec3(q, sqrt(max(1.0 - r * r, 0.0))), normalize(vec3(0.62, 0.30, 0.82)))); c = mix(vec3(0.92, 0.96, 1.0) * 1.35 * l, c, smoothstep(0.985, 1.02, r)); }
  return c;
}
/** Ice in the air: a ring at 22 degrees, red inside, a mock sun on it to either side, and a pillar over and under the sun. a: angle from the sun. */
vec3 sundogs(vec3 d, float a) {
  if (a > 0.75) return vec3(0.0); vec3 L = uAtmo[2].xyz; float x = a - 0.384, ring = smoothstep(-0.016, 0.006, x) * exp(-max(x, 0.0) * 13.0), el = asin(clamp(d.y, -1.0, 1.0)) - asin(clamp(L.y, -1.0, 1.0)), flat_ = max(length(d.xz) * length(L.xz), 1e-4), az = acos(clamp(dot(d.xz, L.xz) / flat_, -1.0, 1.0)) * length(L.xz), y = az - 0.392;
  float dog = exp(-el * el * 1900.0) * smoothstep(-0.020, 0.008, y) * exp(-max(y, 0.0) * 17.0), pillar = exp(-az * az * 2600.0) * exp(-abs(el) * 7.0); vec3 hue = mix(vec3(1.25, 0.72, 0.42), vec3(0.86, 0.97, 1.08), smoothstep(-0.012, 0.045, x)), hueD = mix(vec3(1.5, 0.66, 0.30), vec3(0.92, 0.99, 1.06), smoothstep(-0.012, 0.05, y));
  return uSunCol * uDogs * (hue * ring * (0.10 + 0.05 * smoothstep(0.0, 0.3, el)) + hueD * dog * 0.42 + pillar * 0.05) * smoothstep(-0.01, 0.03, d.y);
}
#endif
void main() {
  vec3 d = normalize(vDir), c;
  #ifdef ENV
  c = skyColor(d); if (uAnti > 0.0) c = afterglow(c, d);
  if (uVeil.a > 0.003 && d.y > 0.0) c = veil(c, d); if (d.y > -0.05) c = thunderhead(c, d); c = atmoSky(c, vec3(d.x, max(d.y, 0.002), d.z)); { float s = 0.5 + 0.5 * dot(d.xz, normalize(uAtmo[2].xz)); c = mix(uGroundEnv + uUnder * s * s * s * smoothstep(-1.0, -0.1, d.y), c, smoothstep(-0.03, 0.03, d.y)); }
  #else
  d = uRoll * d; c = skyColor(d); if (uAnti > 0.0) c = afterglow(c, d); float mu = dot(d, uAtmo[2].xyz), a = acos(clamp(mu, -1.0, 1.0)); // disc a little larger than life, with a soft limb and a tight aureole
  vec3 sun = uSunCol * uDisc * (smoothstep(0.0108, 0.0082, a) * 130.0 + 1.5 * exp(-a * 60.0) + 0.30 * exp(-a * 11.0)); if (uMoon > 0.5) sun = moon(d, mu) * uDisc; c += sun; if (uDogs > 0.0) c += sundogs(d, a); if (uStars > 0.01 && d.y > 0.0) c += stars(d) * uStars * 0.9 * smoothstep(0.02, 0.30, d.y) * (1.0 - uMoon * smoothstep(0.10, 0.03, a)) * exp(-dot(c, vec3(4.0))); if (uVeil.a > 0.003) c = veil(c, d); c = thunderhead(c, d); c = atmoSky(c, d) * (1.0 - uAtmo[5].w);
  #endif
  gl_FragColor = vec4(min(c, vec3(400.0)), 1.0);
}`;

const _x = new Vector3(), _y = new Vector3();
export class Sky {
  constructor(ctx) {
    this.ctx = ctx; this.u = { ...atmoUniforms, ...thunderU, tLoA: { value: null }, tHiA: { value: null }, tLoB: { value: null }, tHiB: { value: null }, tLoC: { value: null }, tHiC: { value: null }, uSkyC: { value: new Vector4(1, 1, 1, 0.03) }, uNight: { value: 0 }, uSkyAzC: { value: 0 }, tLoD: { value: null }, tHiD: { value: null }, uSkyD: { value: new Vector4(1, 1, 1, 0.2) }, uEarly: { value: 0 }, uSkyAzD: { value: 0 }, /** Seconds of wind the clouds of dust have had. */ uDrift: { value: 0 }, uStars: { value: 0 }, uMoon: { value: 0 }, uMoonFrame: { value: new Matrix3() }, /** The sky of the Lodestar rolls (render/sea.js); anywhere else this is 1. */ uRoll: { value: new Matrix3() }, /** Its radius, rad. */ uMoonR: { value: 0.036 }, /** Ring and mock suns, 0..1. */ uDogs: { value: 0 }, /** What the environment map shows below the horizon. */ uGroundEnv: { value: new Color(0.7, 0.68, 0.64) }, /** Seen from the airship: more of it from the side of the sun, along the ground. */ uUnder: { value: new Color(0, 0, 0) }, uSkyA: { value: new Vector4(1, 1, 1, 0.3) }, uSkyB: { value: new Vector4(1, 1, 1, 0.3) }, uSkyMix: { value: 0 }, uSkyCap: { value: 0 }, uSkyAzA: { value: 0 }, uSkyAzB: { value: 0 }, uDetail: { value: 1 }, uSunCol: { value: new Color(1, 0.84, 0.66) }, uDisc: { value: 1 }, uVeil: { value: new Vector4(1, 1, 1, 0) }, uTear: { value: 0 }, uAnti: { value: 0 }, uTime: { value: 0 }, tNoise: { value: null }, /** Light a white salt floor would send up; effects recover the sky's light from it, whatever the real ground is. */ uGround: { value: new Color(0.7, 0.68, 0.64) } };
    this.mesh = new Mesh(new SphereGeometry(10, 48, 24), new ShaderMaterial({ vertexShader: VERT, fragmentShader: DOME, uniforms: this.u, side: BackSide, depthWrite: false, fog: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1000; this.mesh.name = 'sky';
    this.envMat = new ShaderMaterial({ vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: DOME, uniforms: { ...this.u, uDetail: { value: 0 } }, defines: { ENV: 1 }, side: BackSide, depthWrite: false, depthTest: false, fog: false }); this.envScene = new Scene(); this.envScene.add(new Mesh(new SphereGeometry(5, 32, 16), this.envMat));
    this.dirty = true; this.key = '';
  }
  async load() {
    const hdr = new HDRLoader(), tl = new TextureLoader(), prep = (t, srgb) => { t.wrapS = RepeatWrapping; t.wrapT = ClampToEdgeWrapping; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = NoColorSpace; return t; };
    const L = (n) => hdr.loadAsync(`assets/hdri/${n}_lo.hdr`).then(prep), D = (n) => tl.loadAsync(`assets/hdri/${n}_hi.webp`).then(prep); const [a, b, c, d, e, f, g, h] = await Promise.all([L('sky_day'), D('sky_day'), L('sky_sunset'), D('sky_sunset'), L('sky_night'), D('sky_night'), L('sky_morning'), D('sky_morning')]); this.u.tLoD.value = g; this.u.tHiD.value = h; this.u.tLoC.value = e; this.u.tHiC.value = f; Object.assign(this.u.tLoA, { value: a }); this.u.tHiA.value = b; this.u.tLoB.value = c; this.u.tHiB.value = d;
  }
  /** Noon is a fifth picture without a slot of its own (the ground shader has no texture unit left): it stands in for the day's. It loads by itself after the start. */
  loadNoon() { if (this.noon) return; this.noon = 'loading'; const prep = (t) => { t.wrapS = RepeatWrapping; t.wrapT = ClampToEdgeWrapping; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = NoColorSpace; return t; }; this.day = [this.u.tLoA.value, this.u.tHiA.value]; Promise.all([new HDRLoader().loadAsync('assets/hdri/sky_noon_lo.hdr'), new TextureLoader().loadAsync('assets/hdri/sky_noon_hi.webp')]).then((t) => { this.noon = t.map(prep); this._slot(); this.key = ''; }).catch((e) => { this.noon = null; console.error('[environment] noon sky', e); }); }
  /** Which picture is in the day's slot: call only while it cannot be seen, or at a cut. */
  useNoon(on) { if (this.isNoon === on) return; this.isNoon = on; if (on) this.loadNoon(); this._slot(); }
  _slot() { if (!this.day) return; const p = this.isNoon && Array.isArray(this.noon) ? this.noon : this.day; this.u.tLoA.value = p[0]; this.u.tHiA.value = p[1]; }
  /** rate: how fast clouds of dust race overhead, 1 as seen from a train at full speed. */
  update(t, dt = 0, rate = 1) { this.u.uTime.value = t % 36000; this.u.uDrift.value = (this.u.uDrift.value + dt * rate) % 36000; }
  /** Turn the pictures so their sun or moon (at u = 0.5) sits over the light. sunAz: bearing of the sun for the day and sunset pictures, moonAz: of the moon for the night one, dayAz: of the sun for the morning one; dir: the key light itself. */
  aim(dir, sunAz = Math.atan2(dir.z, dir.x), moonAz = sunAz, dayAz = sunAz) { this.u.uSkyAzD.value = dayAz; this.u.uSkyAzA.value = this.u.uSkyAzB.value = sunAz; this.u.uSkyAzC.value = moonAz; _x.set(-dir.z, 0, dir.x).normalize(); _y.crossVectors(dir, _x); this.u.uMoonFrame.value.set(_x.x, _y.x, dir.x, _x.y, _y.y, dir.y, _x.z, _y.z, dir.z); }
  /** Rebuild the environment map if the look changed enough to matter. Called while drawing, never during simulation-only steps. */
  updateEnvironment(r, key) {
    if (key === this.key) return false; this.key = key; this.pmrem ??= new PMREMGenerator(r); if (!this.cube) { this.cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: false }); this.cubeCam = new CubeCamera(0.1, 20, this.cube); }
    const rt = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; this.cubeCam.update(r, this.envScene); this.rt = this.pmrem.fromCubemap(this.cube.texture, this.rt ?? null); r.autoClear = ac; r.setRenderTarget(rt); this.ctx.scene.environment = this.rt.texture; return true;
  }
  lost() { this.key = ''; }
}
