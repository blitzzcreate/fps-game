// Sky dome and image-based light. Two skies (day, blood-orange sunset) cross-fade; the sun disc is drawn here, not in the pictures,
// so it always agrees with the light. The same shader, minus the sun and with salt below the horizon, feeds the environment map.
import { BackSide, ClampToEdgeWrapping, Color, CubeCamera, HalfFloatType, LinearFilter, Mesh, NoColorSpace, PMREMGenerator, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, TextureLoader, Vector3, Vector4, WebGLCubeRenderTarget } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js';

const VERT = /* glsl */`varying vec3 vDir; void main() { vDir = (modelMatrix * vec4(position, 0.0)).xyz; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vDir, 1.0); gl_Position = p.xyww; }`;
export const SKY_GLSL = /* glsl */`
uniform sampler2D tLoA, tHiA, tLoB, tHiB; uniform vec4 uSkyA, uSkyB; uniform float uSkyMix, uSkyAzA, uSkyAzB, uDetail;
vec3 skyLayer(sampler2D lo, sampler2D hi, float az, vec3 d) { // rows: zenith at the top of the image, horizon at the bottom
  float u = fract((atan(d.z, d.x) - az) * 0.15915494 + 0.5), v = asin(clamp(d.y, 0.0, 1.0)) * 0.63661977;
  vec3 c = textureLod(lo, vec2(u, v), 0.0).rgb; if (uDetail > 0.0) c *= exp2((textureLod(hi, vec2(u, v), 0.0).rgb - 0.5) * 4.0 * uDetail); return c;
}
vec3 skyColor(vec3 d) {
  vec3 c = vec3(0.0); if (uSkyMix < 0.999) c += (1.0 - uSkyMix) * uSkyA.rgb * uSkyA.a * skyLayer(tLoA, tHiA, uSkyAzA, d); if (uSkyMix > 0.001) c += uSkyMix * uSkyB.rgb * uSkyB.a * skyLayer(tLoB, tHiB, uSkyAzB, d); return c;
}`;
const DOME = /* glsl */`
varying vec3 vDir; ${ATMO_GLSL} ${SKY_GLSL}
uniform vec3 uSunCol; uniform float uDisc, uTear, uTime, uAnti; uniform vec3 uGround; uniform vec4 uVeil; uniform sampler2D tNoise;
/** 1 straight across the sky from the sun, 0 towards it (by compass). */
float across(vec3 d) { float o = 0.5 - 0.5 * dot(d.xz, normalize(uAtmo[2].xz)) / max(length(d.xz), 1e-3); return o * o; }
/** A low sun shines straight at the clouds on the far side of the sky: their bright parts catch the light, the rest cools to slate. */
vec3 afterglow(vec3 c, vec3 d) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)) / 0.094; return c * (1.0 + uAnti * across(d) * (vec3(-0.12, 0.02, 0.50) + vec3(0.40, 0.22, 0.10) * min(l * l, 4.0))); }
/** Dust clouds overhead, racing with the wind. When a storm ends they tear open, first around the sun. */
vec3 veil(vec3 c, vec3 d) {
  vec2 q = d.xz / (max(d.y, 0.0) + 0.24); vec2 a = q * 0.052 + vec2(uTime * 0.0022, uTime * 0.0075), b = q * 0.13 + vec2(uTime * 0.004, uTime * 0.016); float big = textureLod(tNoise, a, 0.0).r, mid = textureLod(tNoise, b, 0.0).r, fine = textureLod(tNoise, b * 3.1 + 0.4, 0.0).a, n = big * 0.50 + mid * 0.32 + fine * 0.18;
  float near = max(dot(d, uAtmo[2].xyz), 0.0), low = 1.0 - smoothstep(0.0, 0.55, d.y), cover = uTear <= 0.0 ? 1.0 : smoothstep(uTear - 0.30, uTear + 0.26, n + 0.22 * low - 0.45 * near * near * near);
  vec3 k = atmoInscatter(d) * uVeil.rgb * (0.40 + 1.15 * n); k += uSunCol * (1.0 - cover) * pow(near, 7.0) * 0.8 * step(0.001, uTear); // thin edges near the sun glow
  if (uAnti > 0.0) { // the same for the storm's own clouds, with relief from the noise
    vec2 s = normalize(uAtmo[2].xz); float h = big * 0.62 + mid * 0.38, m = textureLod(tNoise, a + s * 0.030, 1.5).r * 0.62 + textureLod(tNoise, b + s * 0.060, 1.5).r * 0.38;
    k += uSunCol * uAnti * across(d) * (0.050 + 0.24 * smoothstep(-0.16, 0.24, h - m) * smoothstep(0.08, 0.62, h) * (0.8 + 0.4 * fine)) * exp(-1.3 * max(d.y, 0.0)); }
  return mix(c, k, cover * uVeil.a);
}
void main() {
  vec3 d = normalize(vDir), c = skyColor(d); if (uAnti > 0.0) c = afterglow(c, d);
  #ifdef ENV
  if (uVeil.a > 0.003 && d.y > 0.0) c = veil(c, d); c = atmoSky(c, vec3(d.x, max(d.y, 0.002), d.z)); c = mix(uGround, c, smoothstep(-0.03, 0.03, d.y));
  #else
  float mu = dot(d, uAtmo[2].xyz), a = acos(clamp(mu, -1.0, 1.0)); // disc a little larger than life, with a soft limb and a tight aureole
  vec3 sun = uSunCol * uDisc * (smoothstep(0.0108, 0.0082, a) * 130.0 + 1.5 * exp(-a * 60.0) + 0.30 * exp(-a * 11.0)); c += sun; if (uVeil.a > 0.003) c = veil(c, d); c = atmoSky(c, d);
  #endif
  gl_FragColor = vec4(min(c, vec3(400.0)), 1.0);
}`;

export class Sky {
  constructor(ctx) {
    this.ctx = ctx; this.u = { ...atmoUniforms, tLoA: { value: null }, tHiA: { value: null }, tLoB: { value: null }, tHiB: { value: null }, uSkyA: { value: new Vector4(1, 1, 1, 0.3) }, uSkyB: { value: new Vector4(1, 1, 1, 0.3) }, uSkyMix: { value: 0 }, uSkyAzA: { value: 0 }, uSkyAzB: { value: 0 }, uDetail: { value: 1 }, uSunCol: { value: new Color(1, 0.84, 0.66) }, uDisc: { value: 1 }, uVeil: { value: new Vector4(1, 1, 1, 0) }, uTear: { value: 0 }, uAnti: { value: 0 }, uTime: { value: 0 }, tNoise: { value: null }, uGround: { value: new Color(0.7, 0.68, 0.64) } };
    this.mesh = new Mesh(new SphereGeometry(10, 48, 24), new ShaderMaterial({ vertexShader: VERT, fragmentShader: DOME, uniforms: this.u, side: BackSide, depthWrite: false, fog: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1000; this.mesh.name = 'sky';
    this.envMat = new ShaderMaterial({ vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: DOME, uniforms: { ...this.u, uDetail: { value: 0 } }, defines: { ENV: 1 }, side: BackSide, depthWrite: false, depthTest: false, fog: false }); this.envScene = new Scene(); this.envScene.add(new Mesh(new SphereGeometry(5, 32, 16), this.envMat));
    this.dirty = true; this.key = '';
  }
  async load() {
    const hdr = new HDRLoader(), tl = new TextureLoader(), prep = (t, srgb) => { t.wrapS = RepeatWrapping; t.wrapT = ClampToEdgeWrapping; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = NoColorSpace; return t; };
    const L = (n) => hdr.loadAsync(`assets/hdri/${n}_lo.hdr`).then(prep), D = (n) => tl.loadAsync(`assets/hdri/${n}_hi.webp`).then(prep); const [a, b, c, d] = await Promise.all([L('sky_day'), D('sky_day'), L('sky_sunset'), D('sky_sunset')]); Object.assign(this.u.tLoA, { value: a }); this.u.tHiA.value = b; this.u.tLoB.value = c; this.u.tHiB.value = d;
  }
  update(t) { this.u.uTime.value = t % 36000; }
  /** Turn the pictures so their sun (at u = 0.5) sits over the light. */
  aim(dir) { const az = Math.atan2(dir.z, dir.x); this.u.uSkyAzA.value = this.u.uSkyAzB.value = az; }
  /** Rebuild the environment map if the look changed enough to matter. Called while drawing, never during simulation-only steps. */
  updateEnvironment(r, key) {
    if (key === this.key) return false; this.key = key; this.pmrem ??= new PMREMGenerator(r); if (!this.cube) { this.cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: false }); this.cubeCam = new CubeCamera(0.1, 20, this.cube); }
    const rt = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; this.cubeCam.update(r, this.envScene); this.rt = this.pmrem.fromCubemap(this.cube.texture, this.rt ?? null); r.autoClear = ac; r.setRenderTarget(rt); this.ctx.scene.environment = this.rt.texture; return true;
  }
  lost() { this.key = ''; }
}
