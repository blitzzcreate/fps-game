// Light shafts: a quarter-size picture of "how much sun glare is visible here" smeared away from the sun in two passes.
import { Vector2, Vector3 } from 'three'; import { Pass, colorTarget } from './fullscreen.js';
const MASK = /* glsl */`
varying vec2 vUv; uniform highp sampler2D tDepth; uniform vec2 uSun; uniform float uAspect; uniform vec2 uNearFar;
void main() { float d = texture2D(tDepth, vUv).r, z = uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); float open = smoothstep(60.0, 700.0, z); vec2 q = (vUv - uSun) * vec2(uAspect, 1.0); float g = exp(-dot(q, q) * 7.0); gl_FragColor = vec4(vec3(open * g), 1.0); }`;
const BLUR = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSun; uniform float uLen, uDecay, uJit;
void main() { vec2 d = (uSun - vUv) * uLen / float(TAPS); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uJit, vec2(0.06711056, 0.00583715)))), s = 0.0, w = 0.0, k = 1.0; vec2 p = vUv + d * j; for (int i = 0; i < TAPS; i++) { s += texture2D(tMap, p).r * k; w += k; k *= uDecay; p += d; } gl_FragColor = vec4(vec3(s / w), 1.0); }`;
const _s = new Vector3();
export class Shafts {
  constructor() {
    this.sun = new Vector2(); this.color = new Vector3(1, 0.8, 0.58); this.strength = 0.115; this.mask = new Pass(MASK, { tDepth: null, uSun: { value: this.sun }, uAspect: 1.78, uNearFar: { value: new Vector2() } });
    this.b1 = new Pass(BLUR, { tMap: null, uSun: { value: this.sun }, uLen: 0.34, uDecay: 0.97, uJit: 0 }, { defines: { TAPS: 12 } }); this.b2 = new Pass(BLUR, { tMap: null, uSun: { value: this.sun }, uLen: 0.95, uDecay: 0.93, uJit: 7 }, { defines: { TAPS: 16 } });
    this.tint = new Pass('varying vec2 vUv; uniform sampler2D tMap; uniform vec3 uCol; void main() { gl_FragColor = vec4(texture2D(tMap, vUv).r * uCol, 1.0); }', { tMap: null, uCol: { value: this.color } });
  }
  setSize(w, h) { this.a?.dispose(); this.b?.dispose(); this.w = w >> 2; this.h = h >> 2; this.a = colorTarget(this.w, this.h); this.b = colorTarget(this.w, this.h); }
  get texture() { return this.b.texture; }
  /** Returns the strength to composite with; 0 when the sun is behind the camera or hidden. */
  render(r, depth, camera, sunDir, k) {
    _s.copy(sunDir).transformDirection(camera.matrixWorldInverse); if (_s.z > -0.12 || k <= 0.01) return 0; const f = 1 / Math.tan((camera.fov * Math.PI) / 360); this.sun.set(((_s.x / -_s.z) * f) / camera.aspect, (_s.y / -_s.z) * f).multiplyScalar(0.5).addScalar(0.5);
    const off = Math.max(Math.abs(this.sun.x - 0.5), Math.abs(this.sun.y - 0.5)), fade = Math.min(1, Math.max(0, (1.05 - off) / 0.45)); if (fade <= 0) return 0; const m = this.mask.u; m.tDepth.value = depth; m.uAspect.value = camera.aspect; m.uNearFar.value.set(camera.near, camera.far);
    this.mask.render(r, this.a); this.b1.u.tMap.value = this.a.texture; this.b1.render(r, this.b); this.b2.u.tMap.value = this.b.texture; this.b2.render(r, this.a); this.tint.u.tMap.value = this.a.texture; this.tint.render(r, this.b); return fade * k * this.strength;
  }
}
