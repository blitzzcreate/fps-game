// Sunbeams indoors: dust in the air of a hall, lit wherever the sun map says the sun gets to. A picture of half the size is marched through the hall with a pattern of 4 x 4 offsets, the pattern is
// averaged away along surfaces of the same depth, and the result is added to the world before the hands and the bloom. Runs only while the camera is in a hall of Head Office and `strength` is above 0,
// or in a `house` (part ten: the cell house under its sawtooth roof, see index.js).
import { Color, CustomBlending, AddEquation, Matrix4, OneFactor, Vector2, Vector3 } from 'three';
import { Pass, colorTarget } from './fullscreen.js'; import { PCF, lightUniforms } from './lighting.js'; import { hallAt } from './interior.js';

const DEPTH = /* glsl */`uniform vec2 uNearFar; float viewZ(float d) { return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }`;
const MARCH = /* glsl */`
varying vec2 vUv; uniform highp sampler2D tDepth; uniform highp sampler2DShadow tSun; uniform sampler2D tNoise; uniform mat4 uSunMat; uniform vec3 uEye, uRight, uUp, uFwd, uLo, uHi, uSunDir; uniform float uTime, uSmoke; uniform vec2 uMap; ${DEPTH} ${PCF}
float lit(vec3 p) { // one tap of whichever tile knows the point
  vec3 c = (uSunMat * vec4(p, 1.0)).xyz; vec2 e = abs(c.xy - 0.5); if (max(e.x, e.y) < 0.47) return texture(tSun, vec3(c.x * 0.5, c.y, c.z - uHpLight[3].w));
  c = vec3(c.xy * uHpLight[0].x + uHpLight[0].yz, c.z * uHpLight[1].x + uHpLight[1].y); e = abs(c.xy - 0.5); return max(e.x, e.y) < 0.495 ? texture(tSun, vec3((c.x + 1.0) * 0.5, c.y, c.z - uHpLight[3].w * 2.6)) : 0.0;
}
void main() {
  vec2 q = vUv * 2.0 - 1.0; vec3 ray = uFwd + uRight * q.x + uUp * q.y; float len = length(ray), z = viewZ(texture2D(tDepth, vUv).r); vec3 d = ray / len, inv = 1.0 / (d + vec3(1e-5)), a = (uLo - uEye) * inv, b = (uHi - uEye) * inv, m = max(a, b); float end = min(z * len, min(m.x, min(m.y, m.z)));
  ivec2 c = ivec2(gl_FragCoord.xy) & 3; int k = c.x + c.y * 4, B[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); float j = (float(B[k]) + 0.5) / 16.0, s = 0.0, t0 = 0.0;
  for (int i = 0; i < STEPS; i++) { float u = (float(i) + 1.0) / float(STEPS), t1 = end * u * mix(u, 1.0, 0.45), t = mix(t0, t1, j); vec3 p = uEye + d * t; // shorter steps near the eye
    float on = lit(p); if (on > 0.0) { float n = texture2D(tNoise, vec2(p.x + p.y * 0.7, p.z - p.y * 0.5) * 0.031 + uTime * vec2(0.0035, -0.0022)).r * 0.6 + texture2D(tNoise, vec2(p.z + p.x * 0.4, p.y * 1.3) * 0.085 - uTime * vec2(0.004, 0.0065)).b * 0.4; int h = hpHall(p); s += on * mix(1.0, mix(0.31, hpBlinds(p, h), 0.4), hpShutIn(h)) * (t1 - t0) * mix(1.0, smoothstep(0.22, 0.78, n) * 1.9, uSmoke) * exp(-t * 0.012); } t0 = t1; }
  float mu = dot(d, uSunDir), g = 0.52, hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5); gl_FragColor = vec4(s * (0.55 + 0.45 * min(hg, 4.0)), z, 0.0, 1.0);
}`;
const SMOOTH = /* glsl */`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; void main() { vec2 c = texture2D(tMap, vUv).rg; float s = 0.0, w = 0.0; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 v = texture2D(tMap, vUv + (vec2(x, y) + 0.5) * uTexel).rg; float k = exp(-abs(v.y - c.y) * 5.0 / max(c.y, 0.5)) + 1e-4; s += v.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }`;
const ADD = /* glsl */`varying vec2 vUv; uniform sampler2D tMap; uniform highp sampler2D tDepth; uniform vec2 uTexel, uSize; uniform vec3 uCol; ${DEPTH}
void main() { float z = viewZ(texture2D(tDepth, vUv).r), s = 0.0, w = 0.0; vec2 p = vUv * uSize - 0.5, f = fract(p), o = (floor(p) + 0.5) * uTexel; for (int i = 0; i < 4; i++) { vec2 e = vec2(i & 1, i >> 1), b = mix(1.0 - f, f, e); vec2 v = texture2D(tMap, o + e * uTexel).rg; float k = b.x * b.y * (exp(-abs(v.y - z) * 6.0 / max(z, 0.5)) + 1e-3); s += v.x * k; w += k; } gl_FragColor = vec4(uCol * s / max(w, 1e-6), 0.0); }`;
const _m = new Matrix4();
export class Beams {
  constructor() {
    /** Light scattered per metre of sunlit air, 0 = off; colour of the sun times its strength; how uneven the dust hangs, 0..1; a tiling noise picture. Set by the environment. */
    this.strength = 0; this.color = new Color(1, 1, 1); this.smoke = 0.6; this.noise = null; /** Another room than a hall: {half, floor, top, z0, z1, strength, color}, or null. */ this.house = null; const V = () => ({ value: new Vector3() }); this.texel = new Vector2(); this.size = new Vector2(); this.nf = new Vector2();
    this.march = new Pass(MARCH, { ...lightUniforms, tDepth: null, tSun: null, tNoise: null, uSunMat: { value: _m.clone() }, uEye: V(), uRight: V(), uUp: V(), uFwd: V(), uLo: V(), uHi: V(), uSunDir: V(), uTime: 0, uSmoke: 0, uMap: { value: new Vector2() }, uNearFar: { value: this.nf } }, { defines: { STEPS: 18 } });
    this.smooth = new Pass(SMOOTH, { tMap: null, uTexel: { value: this.texel } }); this.add = new Pass(ADD, { tMap: null, tDepth: null, uTexel: { value: this.texel }, uSize: { value: this.size }, uCol: { value: new Vector3() }, uNearFar: { value: this.nf } }, { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
  }
  get passes() { return [this.march, this.smooth, this.add]; }
  /** steps through the hall; shift: 1 half size, 2 a quarter. */
  setSize(w, h, { steps = 18, shift = 1 } = {}) { this.a?.dispose(); this.b?.dispose(); this.a = this.b = null; this.w = w >> shift; this.h = h >> shift; this.march.define('STEPS', steps); this.texel.set(1 / this.w, 1 / this.h); this.size.set(this.w, this.h); }
  /** Adds the beams to `out`. Returns false when there is nothing to add. */
  render(r, depth, camera, sun, sunDir, time, out) {
    const own = this.house, h = (own ? own.strength : this.strength) > 0 && this.noise && sun?.shadow?.isSunShadow && sun.shadow.map ? own ?? hallAt(camera.position) : null; if (!h) return false; this.a ??= colorTarget(this.w, this.h); this.b ??= colorTarget(this.w, this.h);
    const u = this.march.u, e = camera.matrixWorld.elements, f = Math.tan((camera.fov * Math.PI) / 360); this.nf.set(camera.near, camera.far); u.tDepth.value = depth; u.tSun.value = sun.shadow.map.depthTexture; u.tNoise.value = this.noise; u.uSunMat.value.copy(sun.shadow.matrix); u.uEye.value.copy(camera.position); u.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(f * camera.aspect); u.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uFwd.value.set(-e[8], -e[9], -e[10]);
    u.uLo.value.set(-h.half + 0.1, h.floor, h.z0); u.uHi.value.set(h.half - 0.1, h.top, h.z1); u.uSunDir.value.copy(sunDir); u.uTime.value = time % 3600; u.uSmoke.value = this.smoke; this.march.render(r, this.a); this.smooth.u.tMap.value = this.a.texture; this.smooth.render(r, this.b);
    const a = this.add.u, c = own ? own.color : this.color; a.tMap.value = this.b.texture; a.tDepth.value = depth; a.uCol.value.set(c.r, c.g, c.b).multiplyScalar(own ? own.strength : this.strength); this.add.render(r, out); return true;
  }
}
