// Bloom: energy from the whole image spread over a mip chain (13-tap downsample, tent upsample). A faint veil comes from
// everything, a stronger glow from things brighter than sunlit salt (sun, sparks, eyes, muzzle flashes).
import { AddEquation, CustomBlending, OneFactor, Vector2 } from 'three'; import { Pass, colorTarget } from './fullscreen.js';
const DOWN = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform vec4 uKnee; // threshold, softness, veil, glow
vec3 S(vec2 o) { vec3 c = texture2D(tMap, vUv + o * uTexel).rgb; return any(isnan(c)) || any(isinf(c)) ? vec3(0.0) : clamp(c, vec3(0.0), vec3(300.0)); } // one bad pixel must not spread over the screen
float karis(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b))); }
void main() {
  vec3 a = S(vec2(-2, 2)), b = S(vec2(0, 2)), c = S(vec2(2, 2)), d = S(vec2(-2, 0)), e = S(vec2(0, 0)), f = S(vec2(2, 0)), g = S(vec2(-2, -2)), h = S(vec2(0, -2)), i = S(vec2(2, -2)), j = S(vec2(-1, 1)), k = S(vec2(1, 1)), l = S(vec2(-1, -1)), m = S(vec2(1, -1));
  #ifdef FIRST
  vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25, g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
  float w0 = 0.5 * karis(g0), w1 = 0.125 * karis(g1), w2 = 0.125 * karis(g2), w3 = 0.125 * karis(g3), w4 = 0.125 * karis(g4); // no fireflies
  vec3 o = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  float br = max(o.r, max(o.g, o.b)), x = clamp((br - uKnee.x) / uKnee.y, 0.0, 1.0); o *= uKnee.z + uKnee.w * x * x * (3.0 - 2.0 * x);
  #else
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  #endif
  gl_FragColor = vec4(o, 1.0);
}`;
const UP = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uGain;
void main() {
  vec4 d = uTexel.xyxy * vec4(1.0, 1.0, -1.0, 0.0); vec3 s = texture2D(tMap, vUv - d.xy).rgb + 2.0 * texture2D(tMap, vUv - d.wy).rgb + texture2D(tMap, vUv - d.zy).rgb;
  s += 2.0 * texture2D(tMap, vUv + d.zw).rgb + 4.0 * texture2D(tMap, vUv).rgb + 2.0 * texture2D(tMap, vUv + d.xw).rgb + texture2D(tMap, vUv + d.zy).rgb + 2.0 * texture2D(tMap, vUv + d.wy).rgb + texture2D(tMap, vUv + d.xy).rgb;
  gl_FragColor = vec4(s * uGain / 16.0, 1.0);
}`;
export class Bloom {
  constructor() {
    this.levels = 6; this.mips = []; const mk = (first) => new Pass(DOWN, { tMap: null, uTexel: { value: new Vector2() }, uKnee: { value: [2.2, 5, 0.007, 0.5] } }, first ? { defines: { FIRST: 1 } } : {}); this.first = mk(true); this.down = mk(false); this.knee = this.first.u.uKnee.value;
    this.up = new Pass(UP, { tMap: null, uTexel: { value: new Vector2() }, uGain: 1 }, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
    /** How much each wider level adds while going back up; >1 spreads further. */ this.spread = 0.86;
  }
  setSize(w, h, levels = 6) { this.dispose(); let x = w >> 1, y = h >> 1; for (let i = 0; i < levels && Math.min(x, y) >= 4; i++) { this.mips.push(colorTarget(x, y)); x >>= 1; y >>= 1; } }
  get texture() { return this.mips[0]?.texture ?? null; }
  /** Smallest level: a cheap average of the picture. */ get smallest() { return this.mips[this.mips.length - 1]; }
  render(r, src, w, h) {
    let tex = src, tw = w, th = h; for (let i = 0; i < this.mips.length; i++) { const p = i ? this.down : this.first; p.u.tMap.value = tex; p.u.uTexel.value.set(1 / tw, 1 / th); p.render(r, this.mips[i]); tex = this.mips[i].texture; tw = this.mips[i].width; th = this.mips[i].height; }
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; this.up.u.tMap.value = m.texture; this.up.u.uTexel.value.set(1 / m.width, 1 / m.height); this.up.u.uGain.value = this.spread; this.up.render(r, this.mips[i - 1]); }
  }
  dispose() { for (const m of this.mips) m.dispose(); this.mips.length = 0; }
}
