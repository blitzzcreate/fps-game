// Eye adaptation, all on the GPU: a small log-luminance picture, averaged into one texel that follows slowly. The grade reads it.
// It is deliberately partial and bounded: walking into shade opens the picture by up to half a stop, staring at the salt closes it a little.
import { NearestFilter } from 'three'; import { Pass, colorTarget } from './fullscreen.js';
const SHRINK = /* glsl */`varying vec2 vUv; uniform sampler2D tMap; void main() {
  float s = 0.0; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec3 c = texture2D(tMap, vUv + (vec2(x, y) - 1.5) / vec2(4.0 * 32.0, 4.0 * 18.0)).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); s += log2(clamp(l == l ? l : 0.2, 0.012, 2.5)); }
  vec2 q = vUv - vec2(0.5, 0.47); float w = 0.25 + exp(-dot(q, q) * 7.0); gl_FragColor = vec4(s / 16.0 * w, w, 0.0, 1.0); }`;
const FOLLOW = /* glsl */`uniform sampler2D tMap, tPrev; uniform vec2 uK; void main() { vec2 s = vec2(0.0); for (int y = 0; y < 18; y++) for (int x = 0; x < 32; x++) s += texelFetch(tMap, ivec2(x, y), 0).rg; float l = s.x / s.y, p = texelFetch(tPrev, ivec2(0), 0).r; gl_FragColor = vec4(mix(p, l, l > p ? uK.x : uK.y), l, 0.0, 1.0); }`;
export class Exposure {
  constructor() { this.small = colorTarget(32, 18); const one = () => colorTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter }); this.a = one(); this.b = one(); this.shrink = new Pass(SHRINK, { tMap: null }); this.follow = new Pass(FOLLOW, { tMap: null, tPrev: null, uK: { value: [1, 1] } }); this.fresh = true; }
  get texture() { return this.a.texture; }
  /** dt: seconds since the last call, however many; the eye is assumed to have looked at this picture all that time. */
  render(r, hdr, dt) {
    this.shrink.u.tMap.value = hdr; this.shrink.render(r, this.small); const f = this.follow.u, now = this.fresh; f.tMap.value = this.small.texture; f.tPrev.value = this.a.texture; f.uK.value[0] = now ? 1 : 1 - Math.exp(-dt * 2.6); f.uK.value[1] = now ? 1 : 1 - Math.exp(-dt * 1.3); this.follow.render(r, this.b); [this.a, this.b] = [this.b, this.a]; this.fresh = false; // eyes close faster than they open
  }
  /** Development aid: [adapted, current] mean log2 luminance. */
  read(r) { const b = new Float32Array(4), h = new Uint16Array(4); try { r.readRenderTargetPixels(this.a, 0, 0, 1, 1, h); const f = (x) => { const s = x & 0x8000 ? -1 : 1, e = (x >> 10) & 31, m = x & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); }; b[0] = f(h[0]); b[1] = f(h[1]); } catch { /* not readable here */ } return [b[0], b[1]]; }
}
