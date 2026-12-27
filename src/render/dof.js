// Depth of field for cutscenes. Half-size gather with a ring kernel, weighted so sharp foregrounds do not bleed into the background.
import { Vector2 } from 'three'; import { Pass, colorTarget } from './fullscreen.js';
const COC = /* glsl */`uniform highp sampler2D tDepth; uniform vec2 uNearFar; uniform vec3 uFocus; // distance, aperture, max radius (px)
float viewZ(vec2 uv) { float d = texture2D(tDepth, uv).r; return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
float coc(float z) { return clamp((1.0 - uFocus.x / max(z, 0.02)) * uFocus.y * 22.0, -1.0, 1.0); }`;
const DOWN = /* glsl */`varying vec2 vUv; uniform sampler2D tMap; ${COC} void main() { vec3 c = min(texture2D(tMap, vUv).rgb, vec3(40.0)); gl_FragColor = vec4(c, coc(viewZ(vUv))); }`;
const GATHER = /* glsl */`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uRadius;
void main() {
  vec4 c0 = texture2D(tMap, vUv); vec3 sum = c0.rgb; float w = 1.0, a = abs(c0.a), jit = 6.2831 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 1; i <= 42; i++) { float fi = float(i), rr = sqrt(fi / 42.0), th = fi * 2.399963 + jit; vec2 o = vec2(cos(th), sin(th)) * rr * uRadius; vec4 s = texture2D(tMap, vUv + o * uTexel); float reach = s.a > c0.a ? min(abs(s.a), a + 0.02) : abs(s.a); float k = smoothstep(rr - 0.12, rr + 0.02, reach); sum += s.rgb * k * (1.0 + 0.25 * dot(s.rgb, vec3(0.33))); w += k * (1.0 + 0.25 * dot(s.rgb, vec3(0.33))); }
  gl_FragColor = vec4(sum / w, max(a, smoothstep(0.0, 14.0, w - 1.0) * a));
}`;
const MIX = /* glsl */`varying vec2 vUv; uniform sampler2D tMap, tBlur; uniform vec2 uTexel; ${COC} void main() {
  vec4 b = vec4(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) b += texture2D(tBlur, vUv + vec2(x, y) * uTexel); b /= 9.0; // the gather turns its ring from pixel to pixel; averaged, or a still picture shows the weave
  float k = smoothstep(0.03, 0.22, max(abs(coc(viewZ(vUv))), 0.0)); gl_FragColor = vec4(mix(texture2D(tMap, vUv).rgb, b.rgb, k), 1.0); }`;
export class Dof {
  constructor() { const s = { tDepth: { value: null }, uNearFar: { value: new Vector2() }, uFocus: { value: [10, 0, 1] } }; this.shared = s; this.d = new Pass(DOWN, { tMap: { value: null }, ...s }); this.g = new Pass(GATHER, { tMap: { value: null }, uTexel: { value: new Vector2() }, uRadius: { value: 12 } }); this.m = new Pass(MIX, { tMap: { value: null }, tBlur: { value: null }, uTexel: this.g.u.uTexel, ...s }); this.focus = 10; this.ap = 0; }
  /** Applied as given, with no smoothing: the caller animates focus pulls, and a cut must not drag blur into the next shot. */
  set(o) { this.ap = Math.max(0, o?.aperture ?? 0); if (o?.focus > 0) this.focus = o.focus; }
  get active() { return this.ap > 0.004; }
  setSize(w, h) { this.w = w; this.h = h; this.free(); }
  free() { this.a?.dispose(); this.b?.dispose(); this.o?.dispose(); this.a = this.b = this.o = null; }
  /** Returns the target holding the result. */
  render(r, tex, depth, camera) {
    if (!this.a) { this.a = colorTarget(this.w >> 1, this.h >> 1); this.b = colorTarget(this.w >> 1, this.h >> 1); this.o = colorTarget(this.w, this.h); }
    const s = this.shared; s.tDepth.value = depth; s.uNearFar.value.set(camera.near, camera.far); s.uFocus.value[0] = this.focus; s.uFocus.value[1] = this.ap * 0.045; this.d.u.tMap.value = tex; this.d.render(r, this.a); this.g.u.tMap.value = this.a.texture; this.g.u.uTexel.value.set(2 / this.w, 2 / this.h); this.g.u.uRadius.value = this.h * 0.011; this.g.render(r, this.b);
    this.m.u.tMap.value = tex; this.m.u.tBlur.value = this.b.texture; this.m.render(r, this.o); return this.o;
  }
}
