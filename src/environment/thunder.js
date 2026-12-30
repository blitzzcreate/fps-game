// The thunderhead over the flats (part ten): the cloud in the sky, how far it has come (`thunder(0..1)`), and the lightning out of it. THUNDER_GLSL lays it over any sky colour: the dome and the environment map with the picture of the tower (CB_TEX), the brine of the ground without it, because that shader has no texture unit left.
// Two things make it. The tower, a picture (tools/textures/env_cloud.py): it stands far off and grows as the cloud comes. The roof, worked out here: the underside that comes over from ahead with a ragged edge which the low sun lights, until at 1 there is no other sky. A bearing is atan2(x, z) in radians, as lightning() returns it and render.flash() takes it: (sin, 0, cos) is the way there.
import { Color, Vector3, Vector4 } from 'three';
import { clamp01, lerp, smoothstep } from '../core/math.js'; import { Tween } from './townlights.js';

/** Where the cloud stands: ahead over the works, a little to the right. The sun of these weathers is behind on the left. */ export const CLOUD_AZ = Math.atan2(0.30, -0.95);
/** The tower as `over` rises: half its width and its height, radians; until where it is seen before the roof has swallowed it. */ export const TOWER = { wide: [0.44, 1.22], high: [0.30, 0.86], full: 0.62, gone: [0.60, 0.84] };
/** Where the edge of the roof lies: metres ahead over metres up, on a flat ceiling; 0 overhead, less than 0 behind. */
export const edgeAt = (over) => (over < 0.5 ? 8 * (1 - 2 * over) ** 1.5 : -13 * (2 * over - 1) ** 2.1);
/** Elevation (rad) down to which the sky ahead is covered at `over`, and the lowest open sky behind: for tests and for whoever wants to know whether the sun still gets through. */
export const openBehind = (over) => { const s = edgeAt(over); return s >= 0 ? Math.PI / 2 : Math.atan2(1, -s); };

export const thunderU = { /** How far over, how much of it there is (0: no cloud, and no cost), the way there: x, z. */ uCb: { value: new Vector4(0, 0, Math.sin(CLOUD_AZ), Math.cos(CLOUD_AZ)) }, /** The tower on the screen: half width, height, how much of it, and the edge of the roof. */ uCbT: { value: new Vector4(0.5, 0.3, 1, 8) }, /** What the sun and the open sky lay on it, radiance. */ uCbSun: { value: new Color() }, uCbSky: { value: new Color() }, uCbDrift: { value: 0 }, tCloud: { value: null } };
/** Needs ATMO_GLSL before it and CB_NOISE, the name of a sampler with salt_macro.webp. */
export const THUNDER_GLSL = /* glsl */`
uniform vec4 uCb, uCbT; uniform vec3 uCbSun, uCbSky; uniform float uCbDrift;
#ifdef CB_TEX
uniform sampler2D tCloud;
#endif
vec3 thunderhead(vec3 c, vec3 d) {
  if (uCb.y <= 0.0) return c; float y = max(d.y, 0.0); vec2 f = uCb.zw, h = vec2(dot(d.xz, f), d.z * f.x - d.x * f.y); // ahead of it, to the right of it
  float lit = 0.30 + 1.9 * pow(0.5 + 0.5 * dot(d, uAtmo[5].xyz), 14.0); vec3 fl = uAtmo[7].rgb * lit; // lightning lights it from inside, round where it struck
  // The air under it: slate that gets darker towards it, before anything of the cloud is seen.
  float ahead = 0.5 + 0.5 * h.x / max(length(d.xz), 1e-3); c *= mix(vec3(1.0), vec3(0.30, 0.33, 0.38), uCb.y * smoothstep(0.10, 0.95, ahead) * smoothstep(0.02, 0.40, uCb.x) * exp(-1.1 * y));
  // The roof.
  vec2 q = h / (y + 0.085); float r2 = abs(q.y); vec2 p = vec2(q.x - uCbDrift * 0.0060, q.y) * 0.085; vec4 n1 = textureLod(CB_NOISE, p, 0.0), n2 = textureLod(CB_NOISE, p.yx * 2.7 + 0.31, 0.0); float s = q.x - uCbT.w - (1.0 - uCb.x) * 0.16 * r2 * sqrt(r2), n = n1.r * 0.62 + n2.r * 0.38, w = 0.35 + 0.10 * abs(s);
  float cover = smoothstep(-w, w, s + (n - 0.5) * (2.6 + 0.22 * abs(uCbT.w))) * smoothstep(0.0, 0.10, uCb.x); if (cover > 0.001) {
  float m1 = textureLod(CB_NOISE, p + vec2(0.020, 0.0), 1.0).r * 0.62 + textureLod(CB_NOISE, (p + vec2(0.020, 0.0)).yx * 2.7 + 0.31, 1.0).r * 0.38, relief = clamp((n - m1) * 4.5, -1.0, 1.0), pouch = n1.a * 0.6 + n2.a * 0.4; // relief towards the sun, which stands behind the edge
  float deep = smoothstep(0.0, 6.0, s) * (0.75 + 0.25 * uCb.x), rim = exp(-max(s, 0.0) * 0.75) * smoothstep(1.02, 0.30, uCb.x);
  float shut = smoothstep(0.62, 0.95, uCb.x); // with no other sky left it is the light there is
  vec3 k = uCbSky * (mix(0.30, 0.86, shut) + 0.12 * relief + 0.20 * (pouch - 0.5) + 0.16 * (n - 0.5)) * mix(1.0, mix(0.42, 0.92, shut), deep) + uCbSun * rim * (0.030 + 0.34 * smoothstep(0.75, 0.15, cover) + 0.13 * max(relief, 0.0)) + fl * (0.35 + 0.9 * pouch);
  c = mix(c, max(k, vec3(0.0)), cover * uCb.y); }
  float az = atan(h.y, h.x), el = asin(min(y, 1.0)); vec2 t = vec2(az / uCbT.x, el / uCbT.y); // the tower stands under the edge of it, and goes up into it
  if (uCbT.z > 0.0 && abs(t.x) < 1.0 && t.y < 1.0) {
    #ifdef CB_TEX
    vec4 k = textureLod(tCloud, vec2(0.5 + 0.5 * t.x, t.y), 0.0); k.r = k.r * k.r * 1.25;
    #else
    float top = 0.24 + 0.52 * exp(-pow((t.x - 0.08) / 0.24, 2.0)) + 0.20 * exp(-pow((t.x + 0.32) / 0.13, 2.0)) + 0.22 * exp(-pow((t.x - 0.40) / 0.12, 2.0)) + (textureLod(CB_NOISE, vec2(az * 0.42, t.y * 0.15), 0.0).r - 0.5) * 0.16;
    vec4 k = vec4(0.52 * smoothstep(0.20, 0.42, t.y), 0.20 + 0.45 * smoothstep(0.15, 0.6, t.y), 0.5, smoothstep(0.02, -0.02, t.y - top) * smoothstep(1.0, 0.86, abs(t.x)) * mix(0.75, 1.0, smoothstep(0.12, 0.22, t.y)));
    #endif
    c = mix(c, uCbSun * k.r + uCbSky * k.g + fl * (0.10 + 1.25 * k.b), k.a * uCbT.z * uCb.y * mix(1.0, smoothstep(1.02, 0.55, t.y), cover)); }
  return c;
}`;

/** How much of a low sun the roof takes, 0..1. dir: towards the sun. */
export const hides = (over, dir) => { const s = (dir.x * Math.sin(CLOUD_AZ) + dir.z * Math.cos(CLOUD_AZ)) / (Math.max(dir.y, 0) + 0.085) - edgeAt(over); return over > 0.05 ? smoothstep(-1.4, 1.2, s) : 0; };
/** How often it speaks by itself: seconds between two strikes, on average, and how far off they are (m). */
export const every = (over) => lerp(34, 6.5, smoothstep(0.05, 1, over)), reach = (over) => [lerp(3400, 260, smoothstep(0.1, 1, over)), lerp(5200, 1300, smoothstep(0.1, 1, over))];
/** State for the real module and the headless one. */
export class Thunder {
  constructor() { /** How far over once somebody has said so; until then it goes with the weather. */ this.line = new Tween(0); this.told = false; this.over = 0; /** What the shader was last told. */ this.shown = -1; this.next = 9; }
  reset() { this.line.snap(); this.told = false; this.over = 0; this.shown = -1; this.next = 9; }
  api(o, now) { o.thunder = (v = 0.5, seconds = 0) => { if (!Number.isFinite(+v)) return; if (!this.told) this.line.snap(now().over); this.told = true; this.line.to(clamp01(+v), seconds); if (!(seconds > 0)) this.over = clamp01(+v); }; Object.defineProperty(o, 'over', { get: () => this.over, configurable: true }); }
  /** c: the numbers of the weather. True if the picture has to follow. */
  update(dt, c) { this.line.update(dt); this.over = this.told ? this.line.v : c.over; return Math.abs(this.over - this.shown) > 1e-5; }
  /** Seconds go by; true when it wants to strike. */
  speaks(dt, amount) { if (amount < 0.5 || dt <= 0) return false; this.next = Math.min(this.next, every(this.over) * 1.6); if ((this.next -= dt) > 0) return false; this.next = every(this.over) * (0.45 + 1.1 * Math.random()); return true; }
  /** Where it strikes by itself: a bearing round the cloud, wider the further it is over, and metres. */
  aim(rnd = Math.random) { const [a, b] = reach(this.over), w = lerp(0.42, Math.PI, smoothstep(0.55, 1, this.over)); return { bearing: CLOUD_AZ + (rnd() * 2 - 1) * w, far: lerp(a, b, rnd()) }; }
  /** The numbers of the shader. sun: radiance of sunlight, sky: irradiance of the sky (Colours). */
  show(c, sun, sky) {
    const o = (this.shown = this.over), u = thunderU, k = smoothstep(0, TOWER.full, o); u.uCb.value.x = o; u.uCb.value.y = c.cloud; u.uCbT.value.set(lerp(TOWER.wide[0], TOWER.wide[1], k), lerp(TOWER.high[0], TOWER.high[1], k), 1 - smoothstep(TOWER.gone[0], TOWER.gone[1], o), edgeAt(o)); u.uCbSun.value.copy(sun).multiplyScalar(0.30); u.uCbSky.value.copy(sky).multiplyScalar(1 / Math.PI);
  }
}
/** The way a bearing points. */ export const along = (bearing, out = new Vector3()) => out.set(Math.sin(bearing), 0, Math.cos(bearing));
