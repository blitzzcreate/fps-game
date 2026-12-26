// Last pass, to the canvas: SMAA resolve (weights from postprocessing's SMAAEffect), light sharpening when upscaling, film grain and dither.
export const FINAL_FRAG = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap, tWeights; uniform vec2 uTexel, uOut, uSeed; uniform float uGrain, uSharp, uUp; // uUp: 1 when the picture is enlarged, less when it is shown pixel for pixel
vec3 px(vec2 uv) { return texture2D(tMap, uv).rgb; }
vec3 resolve(vec2 uv) {
  #ifdef SMAA
  vec4 a; a.x = texture2D(tWeights, uv + vec2(uTexel.x, 0.0)).a; a.y = texture2D(tWeights, uv + vec2(0.0, uTexel.y)).g; a.wz = texture2D(tWeights, uv).rb;
  if (dot(a, vec4(1.0)) < 1e-4) return px(uv);
  bool h = max(a.x, a.z) > max(a.y, a.w); vec4 o = h ? vec4(a.x, 0.0, a.z, 0.0) : vec4(0.0, a.y, 0.0, a.w); vec2 w = h ? a.xz : a.yw; w /= dot(w, vec2(1.0));
  vec4 c = o * vec4(uTexel, -uTexel) + uv.xyxy; return w.x * px(c.xy) + w.y * px(c.zw);
  #else
  return px(uv);
  #endif
}
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 c = resolve(vUv);
  vec3 n = px(vUv + vec2(0.0, uTexel.y)), s = px(vUv - vec2(0.0, uTexel.y)), e = px(vUv + vec2(uTexel.x, 0.0)), w = px(vUv - vec2(uTexel.x, 0.0));
  vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w))); vec3 amp = sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 1e-3), 0.0, 1.0)); // contrast-adaptive: leaves hard edges alone
  c = clamp(c + (c - (n + s + e + w) * 0.25) * amp * uSharp * uUp, 0.0, 1.0);
  vec2 g = floor(vUv * uOut); float a = h13(vec3(g, uSeed.x * 917.0)), b = h13(vec3(g + 57.0, uSeed.y * 611.0)); float t = a + b - 1.0, y = dot(c, vec3(0.299, 0.587, 0.114)); // triangular noise, strongest in the mid tones
  c += t * (uGrain * (0.25 + 0.75 * sqrt(max(y * (1.0 - y), 0.0)) * 2.0) + 1.0 / 255.0); gl_FragColor = vec4(c, 1.0);
}`;
