// The last HDR step: glare, exposure, filmic grade, tone mapping. Output is display-referred sRGB.
// Grades are plain numbers and cross-fade. The curve is AgX (keeps bright salt from burning out) with a look applied in its log space.
import { Vector2, Vector3 } from 'three'; import { Pass } from './fullscreen.js'; import { STORM } from './crystal.js';

/**
 * exposure: stops. wb: white balance gains. slope/offset/power: CDL per channel in AgX log space. sat: saturation.
 * shadow: colour added to deep shadows, high: highlight tint, bloom: glare strength, vig: vignette, chroma: lens fringing, grain.
 * key: mean log2 luminance the exposure was tuned for; eye adaptation leans against the difference.
 */
const G = (o) => ({ exposure: 0, key: -2.6, wb: [1, 1, 1], slope: [1, 1, 1], offset: [0, 0, 0], power: [1.12, 1.12, 1.12], sat: 1.14, shadow: [0, 0, 0], high: [1, 1, 1], bloom: 1, vig: 0.18, chroma: 0.16, grain: 0.5, ...o });
export const GRADES = {
  // Sunlit salt lands near 88% of white with its texture intact; deck shade stays around 30%.
  day: G({ exposure: 0.8, slope: [1.1, 1.1, 1.1], offset: [-0.01, -0.01, -0.01], power: [1.42, 1.42, 1.42], sat: 1.22, shadow: [-0.002, 0.001, 0.005], high: [1.01, 1.0, 0.98], vig: 0.18, chroma: 0.16 }),
  haze: G({ exposure: 0.74, key: -2.3, wb: [1.02, 1.0, 0.94], slope: [1.09, 1.08, 1.06], offset: [-0.01, -0.01, -0.01], power: [1.44, 1.45, 1.46], sat: 1.2, shadow: [0.0, 0.0, 0.003], high: [1.02, 1.0, 0.95], bloom: 1.15, vig: 0.2, chroma: 0.17 }),
  storm: G({ exposure: 0.52, key: -3.0, slope: [1.06, 1.05, 1.03], power: [1.48, 1.5, 1.51], sat: 1.1, high: [1.03, 1.0, 0.94], bloom: 1.25, vig: 0.17, chroma: 0.17, grain: 0.75 }),
  sunset: G({ exposure: 0.52, key: -3.0, slope: [1.07, 1.045, 1.03], power: [1.47, 1.48, 1.5], sat: 1.22, shadow: [-0.001, 0.0, 0.003], high: [1.02, 1.0, 0.94], bloom: 1.25, vig: 0.24, chroma: 0.18 }),
  cine: G({ exposure: 0.68, key: -2.4, wb: [1.01, 1.0, 0.985], slope: [1.1, 1.1, 1.1], offset: [-0.014, -0.014, -0.012], power: [1.48, 1.48, 1.46], sat: 1.18, shadow: [-0.003, 0.001, 0.008], high: [1.015, 1.0, 0.97], bloom: 1.2, vig: 0.28, chroma: 0.17, grain: 0.7 }),
  // Night: opened up about a stop against the day, gentle contrast, shadows lifted towards blue so edges stay readable without a torch. Bloom is held back
  // because lamps and slag keep their daytime radiance.
  night: G({ exposure: 1.5, key: -4.0, wb: [0.97, 1.0, 1.05], slope: [1.08, 1.08, 1.08], power: [1.32, 1.31, 1.28], sat: 1.10, shadow: [0.0020, 0.0038, 0.0072], high: [1.02, 1.0, 0.97], bloom: 0.6, vig: 0.18, chroma: 0.16, grain: 0.6 }),
  ember: G({ exposure: 1.45, key: -3.8, wb: [1.02, 1.0, 0.99], slope: [1.08, 1.07, 1.07], power: [1.25, 1.27, 1.26], sat: 1.12, shadow: [0.0040, 0.0044, 0.0066], high: [1.03, 1.0, 0.93], bloom: 0.65, vig: 0.18, chroma: 0.17, grain: 0.65 }),
  dawn: G({ exposure: 0.72, key: -3.3, slope: [1.08, 1.06, 1.05], power: [1.38, 1.39, 1.38], sat: 1.2, shadow: [0.0, 0.0008, 0.004], high: [1.02, 1.0, 0.95], bloom: 1.15, vig: 0.22, chroma: 0.17 }),
  // Part three: the crispest look in the game. Full daylight contrast, clean blue shade that never closes up, little glare, no grain to speak of.
  morning: G({ exposure: 1.12, key: -2.6, wb: [1.01, 1.0, 1.0], slope: [1.11, 1.10, 1.09], offset: [-0.012, -0.011, -0.009], power: [1.40, 1.40, 1.38], sat: 1.24, shadow: [-0.001, 0.0015, 0.0060], high: [1.02, 1.0, 0.96], bloom: 0.8, vig: 0.14, chroma: 0.10, grain: 0.35 }),
  smoke: G({ exposure: 1.2, key: -2.9, wb: [1.0, 1.0, 1.01], slope: [1.10, 1.08, 1.07], offset: [-0.008, -0.008, -0.007], power: [1.44, 1.45, 1.44], sat: 1.16, shadow: [0.0, 0.0012, 0.0050], high: [1.03, 1.0, 0.94], bloom: 0.9, vig: 0.17, chroma: 0.14, grain: 0.5 }),
  // Part four: white houses in full sun. Closed down a stop against the morning so that lime keeps its grain (clean roofs land at 93% of white, tests/render.test.js), with shade opened from below.
  noon: G({ exposure: 0.12, key: -0.7, wb: [1.0, 1.0, 1.0], slope: [1.105, 1.105, 1.10], offset: [-0.012, -0.012, -0.010], power: [1.50, 1.50, 1.48], sat: 1.26, shadow: [0.0010, 0.0028, 0.0070], high: [1.01, 1.0, 0.98], bloom: 0.7, vig: 0.12, chroma: 0.10, grain: 0.3 }),
  steam: G({ exposure: 0.24, key: -0.8, wb: [1.0, 1.0, 1.0], slope: [1.08, 1.08, 1.075], offset: [-0.010, -0.010, -0.009], power: [1.42, 1.42, 1.42], sat: 1.16, shadow: [0.0010, 0.0024, 0.0055], high: [1.01, 1.0, 0.985], bloom: 0.8, vig: 0.15, chroma: 0.12, grain: 0.4 }),
  // Part five: indoors. Tuned for the hall and not for the windows: a wall in the shade shows at about 40% of white, a floor in the sun at 85%, and what is outside stays below white.
  office: G({ exposure: 0.98, key: -3.1, wb: [0.975, 1.0, 1.04], slope: [1.10, 1.09, 1.08], offset: [-0.008, -0.008, -0.007], power: [1.40, 1.40, 1.40], sat: 1.10, shadow: [0.0016, 0.0020, 0.0032], high: [1.02, 1.0, 0.96], bloom: 0.7, vig: 0.15, chroma: 0.10, grain: 0.35 }),
  blackout: G({ exposure: 1.06, key: -3.4, wb: [1.0, 1.0, 1.0], slope: [1.08, 1.08, 1.09], offset: [-0.004, -0.004, -0.004], power: [1.34, 1.34, 1.31], sat: 1.16, shadow: [0.0016, 0.0026, 0.0062], high: [1.03, 1.0, 0.95], bloom: 0.65, vig: 0.18, chroma: 0.12, grain: 0.45 }),
  // Part six. The pit: black shadows that still hold shape, warm lamplight with a long shoulder. Tuned for a salt wall ten metres off in the cap lamp; with every lamp out the eye opens further by itself (PIT_LOOK.open).
  pit: G({ exposure: 1.35, key: -4.9, wb: [1.0, 1.0, 1.01], slope: [1.09, 1.08, 1.08], offset: [-0.006, -0.006, -0.005], power: [1.34, 1.34, 1.32], sat: 1.10, shadow: [0.0008, 0.0008, 0.0010], high: [1.02, 1.0, 0.96], bloom: 0.75, vig: 0.24, chroma: 0.14, grain: 0.6 }),
  // Twenty-four hours after the drop: the same red sun as over the Meridian, but still air and pale walls to catch it.
  evening: G({ exposure: 0.62, key: -2.7, wb: [1.0, 1.0, 1.01], slope: [1.08, 1.06, 1.05], offset: [-0.004, -0.004, -0.003], power: [1.42, 1.42, 1.42], sat: 1.14, shadow: [0.0004, 0.0010, 0.0045], high: [1.02, 1.0, 0.95], bloom: 1.05, vig: 0.2, chroma: 0.14, grain: 0.4 }),
  // Part seven, on the airship. Dusk: copper on silver against slate; the shade side stays open, because half of the chapter is played on it. Nightfall: as open as the night over the Char, a little bluer, and crimson has to stay
  // apart from the red-orange of the eyes, so the reds are not pushed (tests/render.air.test.js). Lamplight: blue air, and windows that keep their colour instead of burning out.
  dusk: G({ exposure: 0.86, key: -3.0, wb: [1.0, 1.0, 1.01], slope: [1.08, 1.06, 1.055], offset: [-0.004, -0.004, -0.003], power: [1.38, 1.38, 1.36], sat: 1.14, shadow: [0.0006, 0.0014, 0.0052], high: [1.02, 1.0, 0.95], bloom: 0.95, vig: 0.18, chroma: 0.13, grain: 0.45 }),
  nightfall: G({ exposure: 1.48, key: -4.0, wb: [0.98, 1.0, 1.04], slope: [1.08, 1.08, 1.08], power: [1.31, 1.30, 1.27], sat: 1.10, shadow: [0.0018, 0.0034, 0.0066], high: [1.02, 1.0, 0.97], bloom: 0.6, vig: 0.17, chroma: 0.13, grain: 0.5 }),
  lamplight: G({ exposure: 1.42, key: -3.9, wb: [1.0, 1.0, 1.02], slope: [1.08, 1.075, 1.07], power: [1.33, 1.33, 1.30], sat: 1.14, shadow: [0.0012, 0.0026, 0.0066], high: [1.02, 1.0, 0.96], bloom: 0.75, vig: 0.2, chroma: 0.13, grain: 0.5 }),
  // Part eight, on the Cut. Midnight: a small high moon, blue stone, lamps that keep their warmth. The small hours: the eye wide open and nothing but lamps; greens are not pushed, so that the starboard green of the Receiver stays blue against
  // the cross of a med kit (tests/render.cut.test.js). First light: grey-blue, with the pink only where the sky has it.
  midnight: G({ exposure: 1.3, key: -4.4, wb: [0.98, 1.0, 1.03], slope: [1.085, 1.085, 1.085], power: [1.31, 1.30, 1.27], sat: 1.12, shadow: [0.0022, 0.0042, 0.0078], high: [1.02, 1.0, 0.97], bloom: 0.6, vig: 0.2, chroma: 0.12, grain: 0.5 }),
  smallhours: G({ exposure: 1.85, key: -4.9, wb: [1.0, 1.0, 1.02], slope: [1.085, 1.08, 1.08], power: [1.30, 1.29, 1.27], sat: 1.12, shadow: [0.0010, 0.0020, 0.0038], high: [1.02, 1.0, 0.96], bloom: 0.7, vig: 0.22, chroma: 0.12, grain: 0.6 }),
  /** The street and the table at the very end: the same light, for somebody who has been up all night and is sitting down. */ breakfast: G({ exposure: 1.9, key: -3.2, wb: [1.06, 1.0, 0.94], slope: [1.075, 1.065, 1.06], offset: [-0.003, -0.003, -0.002], power: [1.30, 1.31, 1.31], sat: 1.14, shadow: [0.0006, 0.0012, 0.0030], high: [1.03, 1.0, 0.95], bloom: 0.95, vig: 0.18, chroma: 0.12, grain: 0.4 }),
  firstlight: G({ exposure: 1.0, key: -3.2, wb: [1.0, 1.0, 1.01], slope: [1.075, 1.065, 1.06], offset: [-0.003, -0.003, -0.002], power: [1.34, 1.35, 1.34], sat: 1.14, shadow: [0.0004, 0.0012, 0.0040], high: [1.02, 1.0, 0.97], bloom: 0.95, vig: 0.2, chroma: 0.12, grain: 0.4 }),
  // Part nine, the ice works. Frost: white on white in a low hard sun. Closed down until rime that faces the sun stops just under white, with a long shoulder so that a floor in the sun keeps its feathers, and shade that is blue and open: robots are dark
  // against it, never lost in it (tests/render.works.test.js). The cold store: the eye wide open, blue-black where no lamp reaches, lamps that stay warm. Thaw: noon, the whites gone wet and grey, more contrast, warmer.
  frost: G({ exposure: 0.34, key: -0.9, wb: [1.0, 1.0, 1.015], slope: [1.095, 1.10, 1.105], offset: [-0.012, -0.011, -0.009], power: [1.48, 1.46, 1.42], sat: 1.10, shadow: [0.0006, 0.0024, 0.0080], high: [1.0, 1.0, 1.0], bloom: 0.62, vig: 0.12, chroma: 0.08, grain: 0.25 }),
  coldroom: G({ exposure: 1.45, key: -4.0, wb: [0.99, 1.0, 1.02], slope: [1.085, 1.085, 1.085], offset: [-0.004, -0.004, -0.003], power: [1.32, 1.31, 1.28], sat: 1.16, shadow: [0.0010, 0.0026, 0.0060], high: [1.02, 1.0, 0.97], bloom: 0.75, vig: 0.2, chroma: 0.11, grain: 0.45 }),
  thaw: G({ exposure: 0.14, key: -0.9, wb: [1.01, 1.0, 0.99], slope: [1.105, 1.10, 1.095], offset: [-0.013, -0.012, -0.010], power: [1.52, 1.51, 1.49], sat: 1.28, shadow: [0.0008, 0.0024, 0.0060], high: [1.01, 1.0, 0.975], bloom: 0.75, vig: 0.13, chroma: 0.09, grain: 0.3 }),
  // Part ten, the electric works. Sultry: white heat, a yellow sun and slate in the shade. Thunderhead: lit ground under a dark sky, so the most contrast of all in the low half: what is two stops under the ground falls away to slate, and the ground stays bright. Downpour: hardly any
  // contrast, grey-green, wet. Cellroom: the eye open, brown and copper. Vitriol blue (#2a5cff) has to stay blue in all four up to a radiance of 3 and is never pushed towards violet, which is Dispatch's: so blue is lifted in the shade only and nowhere tinted red (tests/render.station.test.js).
  sultry: G({ exposure: 0.16, key: -0.9, wb: [1.02, 1.0, 0.955], slope: [1.105, 1.10, 1.085], offset: [-0.012, -0.012, -0.010], power: [1.49, 1.50, 1.48], sat: 1.20, shadow: [0.0006, 0.0022, 0.0062], high: [1.02, 1.0, 0.94], bloom: 0.85, vig: 0.15, chroma: 0.10, grain: 0.3 }),
  thunderhead: G({ exposure: 0.29, key: -1.5, wb: [1.0, 1.0, 0.98], slope: [1.11, 1.11, 1.10], offset: [-0.018, -0.017, -0.014], power: [1.54, 1.53, 1.49], sat: 1.18, shadow: [0.0004, 0.0020, 0.0060], high: [1.025, 1.0, 0.93], bloom: 0.8, vig: 0.18, chroma: 0.11, grain: 0.35 }),
  cellroom: G({ exposure: 1.42, key: -3.2, wb: [1.0, 1.0, 1.0], slope: [1.085, 1.085, 1.085], offset: [-0.003, -0.003, -0.002], power: [1.30, 1.30, 1.28], sat: 1.14, shadow: [0.0034, 0.0044, 0.0070], high: [1.025, 1.0, 0.95], bloom: 0.75, vig: 0.19, chroma: 0.11, grain: 0.4 }),
  downpour: G({ exposure: 1.08, key: -2.7, wb: [0.975, 1.005, 0.99], slope: [1.07, 1.075, 1.07], offset: [-0.004, -0.003, -0.003], power: [1.34, 1.33, 1.32], sat: 1.04, shadow: [0.0010, 0.0024, 0.0034], high: [0.99, 1.0, 0.985], bloom: 1.0, vig: 0.19, chroma: 0.11, grain: 0.45 }),
  // Part eleven. Vesperal: slate and gold, the shade open because it is all wet and white. Minster: indoors, white stone that holds its grain beside a lamp, cold light from the holes and warm from the candles, neither pushed; sovereign gold (#ffb400) has to stay yellower than plate amber (tests/render.test.js).
  // Mirror: the last picture. Clear, long shoulder, little contrast, colour in the blue half as much as in the red, no grain to speak of: nothing between whoever looks and the sky.
  vesperal: G({ exposure: 1.02, key: -2.9, wb: [1.0, 1.0, 1.0], slope: [1.085, 1.08, 1.075], offset: [-0.006, -0.006, -0.004], power: [1.38, 1.38, 1.35], sat: 1.14, shadow: [0.0006, 0.0018, 0.0042], high: [1.025, 1.0, 0.95], bloom: 0.95, vig: 0.2, chroma: 0.11, grain: 0.4 }),
  minster: G({ exposure: 1.30, key: -3.5, wb: [0.995, 1.0, 1.0], slope: [1.085, 1.085, 1.085], offset: [-0.005, -0.005, -0.004], power: [1.34, 1.34, 1.32], sat: 1.12, shadow: [0.0010, 0.0020, 0.0038], high: [1.02, 1.0, 0.965], bloom: 0.8, vig: 0.19, chroma: 0.10, grain: 0.4 }),
  mirror: G({ exposure: 0.46, key: -2.6, wb: [1.0, 1.0, 1.01], slope: [1.08, 1.07, 1.075], offset: [-0.008, -0.008, -0.006], power: [1.45, 1.45, 1.42], sat: 1.24, shadow: [0.0004, 0.0010, 0.0036], high: [1.015, 1.0, 0.97], bloom: 1.0, vig: 0.14, chroma: 0.07, grain: 0.18 }),
  // Part twelve. Lodestar: a gold sun ten degrees up and cold steel in the shade; the sea keeps its black. Tween: under the deck, the eye open, sodium lamps that stay orange, daylight through the hatch that stays short of white. Lodestone (#7a5cff) has to stay violet in both, away from Dispatch's and from vitriol blue (tests/render.lodestar.test.js).
  lodestar: G({ exposure: 0.66, key: -2.9, wb: [1.01, 1.0, 1.0], slope: [1.10, 1.09, 1.085], offset: [-0.012, -0.011, -0.008], power: [1.43, 1.43, 1.39], sat: 1.18, shadow: [-0.0004, 0.0012, 0.0058], high: [1.03, 1.0, 0.94], bloom: 0.9, vig: 0.17, chroma: 0.10, grain: 0.35 }),
  tween: G({ exposure: 1.22, key: -3.7, wb: [1.0, 1.0, 1.0], slope: [1.085, 1.08, 1.08], offset: [-0.005, -0.005, -0.004], power: [1.35, 1.35, 1.32], sat: 1.16, shadow: [0.0010, 0.0018, 0.0044], high: [1.02, 1.0, 0.96], bloom: 0.75, vig: 0.2, chroma: 0.11, grain: 0.45 }),
};
/** What a live coil close by does to any grade: violet in the deep shade, a little more colour. */ export const COIL_TINT = { shadow: [0.0030, 0.0012, 0.0105], sat: 0.05 };
const KEYS = Object.keys(GRADES.day), flat = (g) => KEYS.flatMap((k) => g[k]), OFF = {}; { let o = 0; for (const k of KEYS) { OFF[k] = o; o += Array.isArray(GRADES.day[k]) ? 3 : 1; } }

const FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tHDR, tBloom, tShafts; uniform vec2 uTexel;
uniform float uExposure, uBloom, uVig, uChroma, uAspect, uSat, uShafts, uDesat, uBlur, uFlash, uFade; uniform vec3 uWB, uSlope, uOffset, uPower, uShadow, uHigh, uFlashCol, uVigCol; uniform vec2 uLens; uniform sampler2D tEye; uniform vec4 uEye; // key, strength, most down, most up (stops)
#include <common>
vec3 agxCurve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 tonemap(vec3 c) {
  const mat3 IN = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
  const mat3 OUT = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
  const mat3 TO2020 = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956), FROM2020 = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
  c = IN * (TO2020 * max(c, 0.0)); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.499999, 0.0, 1.0); c = agxCurve(c);
  c = pow(max(c * uSlope + uOffset, 0.0), uPower); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + (c - l) * uSat;
  c = OUT * c; c = pow(max(c, 0.0), vec3(2.2)); return clamp(FROM2020 * c, 0.0, 1.0);
}
void main() {
  vec2 d = vUv - uLens; float r2 = dot(vUv - 0.5, vUv - 0.5); vec2 ca = (vUv - 0.5) * r2 * uChroma; vec3 col;
  if (uBlur > 0.002) { // short radial smear for hits and dashes
    vec3 s = vec3(0.0); float w = 0.0; float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 8; i++) { float t = (float(i) + jit) / 8.0, k = 1.0 - t * 0.6; vec2 o = -d * uBlur * t * smoothstep(0.02, 0.35, length(d)); s += k * vec3(texture2D(tHDR, vUv + o + ca).r, texture2D(tHDR, vUv + o).g, texture2D(tHDR, vUv + o - ca).b); w += k; } col = s / w;
  } else col = vec3(texture2D(tHDR, vUv + ca).r, texture2D(tHDR, vUv).g, texture2D(tHDR, vUv - ca).b);
  col += texture2D(tBloom, vUv).rgb * uBloom;
  if (uShafts > 0.0) col += texture2D(tShafts, vUv).rgb * uShafts;
  col = mix(col, uFlashCol, uFlash);
  vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAspect, 0.35), 1.0); float vig = 1.0 / (1.0 + uVig * 3.6 * dot(q, q)); vig *= vig;
  float eye = exp2(clamp((uEye.x - texelFetch(tEye, ivec2(0), 0).r) * uEye.y, uEye.z, uEye.w));
  col *= uExposure * eye * uWB * mix(uVigCol, vec3(1.0), clamp(vig, 0.0, 1.0));
  float y = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = max(col + uShadow * exp(-y * 7.0), 0.0); col *= mix(vec3(1.0), uHigh, smoothstep(0.25, 1.6, y));
  col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), uDesat);
  col = tonemap(col) * uFade; gl_FragColor = vec4(mix(col * 12.92, 1.055 * pow(max(col, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col)), dot(col, vec3(0.299, 0.587, 0.114)));
}`;

export class Grade {
  constructor() {
    this.pass = new Pass(FRAG, { tEye: null, uEye: { value: [-2.6, 0.3, -0.28, 0.5] }, tHDR: null, tBloom: null, tShafts: null, uTexel: { value: new Vector2() }, uLens: { value: new Vector2(0.5, 0.5) }, uExposure: 1, uBloom: 1, uVig: 0, uChroma: 0, uAspect: 1.78, uSat: 1, uShafts: 1, uDesat: 0, uBlur: 0, uFlash: 0, uFade: 1, uWB: { value: new Vector3(1, 1, 1) }, uSlope: { value: new Vector3(1, 1, 1) }, uOffset: { value: new Vector3() }, uPower: { value: new Vector3(1, 1, 1) }, uShadow: { value: new Vector3() }, uHigh: { value: new Vector3(1, 1, 1) }, uFlashCol: { value: new Vector3(1.6, 1.45, 1.2) }, uVigCol: { value: new Vector3(0.05, 0.03, 0.03) } });
    this.name = 'day'; this.cur = flat(GRADES.day); this.from = this.cur.slice(); this.to = this.cur.slice(); this.t = 1; this.dur = 0; /** Extra stops, set by photo mode. */ this.bias = 0; /** Stops the eye has opened in the dark of the pit; the renderer sets it. */ this.night = 0; /** How dark the thunderhead makes it, 0..1 (crystal.js), and stops the lightning opens the picture; the renderer sets both. */ this.storm = 0; this.kick = 0; /** How near a live coil is, 0..1 (field.js); the renderer sets it. */ this.coil = 0;
  }
  get(k, i = 0) { return this.cur[OFF[k] + i]; }
  set(name, seconds = 1) { const g = GRADES[name]; if (!g) return console.warn('[render] unknown grade', name); if (name === this.name && this.t >= 1) return; this.name = name; this.from = this.cur.slice(); this.to = flat(g); this.t = seconds > 0 ? 0 : 1; this.dur = seconds; if (this.t === 1) this.cur = this.to.slice(); }
  /** Everything set() and update() change, mid-fade included, so that someone can borrow the grade and put it back. */
  save() { return { name: this.name, cur: this.cur.slice(), from: this.from.slice(), to: this.to.slice(), t: this.t, dur: this.dur }; }
  load(s) { this.name = s.name; this.cur = s.cur.slice(); this.from = s.from.slice(); this.to = s.to.slice(); this.t = s.t; this.dur = s.dur; }
  update(dt) { if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.dur); const k = this.t * this.t * (3 - 2 * this.t); for (let i = 0; i < this.cur.length; i++) this.cur[i] = this.from[i] + (this.to[i] - this.from[i]) * k; } }
  /** pulse: {chroma, vignette, desat, blur, flash} current values. */
  apply(p) {
    const u = this.pass.u, v = (n, k) => u[n].value.set(this.get(k), this.get(k, 1), this.get(k, 2)); v('uWB', 'wb'); v('uSlope', 'slope'); v('uOffset', 'offset'); v('uPower', 'power'); v('uShadow', 'shadow'); v('uHigh', 'high');
    const S = this.storm; if (S > 0) { const w = u.uWB.value; w.set(w.x * (1 + (STORM.wb[0] - 1) * S), w.y * (1 + (STORM.wb[1] - 1) * S), w.z * (1 + (STORM.wb[2] - 1) * S)); } const C = this.coil; if (C > 0) { const w = u.uShadow.value, t = COIL_TINT.shadow; w.set(w.x + t[0] * C, w.y + t[1] * C, w.z + t[2] * C); }
    u.uExposure.value = 2 ** (this.get('exposure') + this.bias + this.night + this.kick + STORM.stops * S); u.uEye.value[0] = this.get('key'); u.uBloom.value = this.get('bloom'); u.uVig.value = this.get('vig') + p.vignette + STORM.vig * S; u.uChroma.value = (this.get('chroma') + p.chroma * 6) * 0.02; u.uSat.value = this.get('sat') + STORM.sat * S + COIL_TINT.sat * C; u.uDesat.value = p.desat; u.uBlur.value = p.blur * 0.35; u.uFlash.value = p.flash;
  }
}
