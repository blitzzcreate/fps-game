// Every number that makes a weather. Colours are linear radiance; skies are multiples of the picture's median. Weathers cross-fade number by number.
// 'gale' is the storm before its front arrives: gloom, wind and an orange cast, but you can still see. setWeather('storm', long) goes there first.
const W = (o) => ({
  grade: 'day', storm: 0,
  sun: 5.2, sunColor: [1.0, 0.84, 0.66], sunEl: 26.1, disc: 1,
  sky: 0.23, skyTint: [1.0, 0.98, 0.95], skyB: 0.3, skyTintB: [1.7, 0.72, 0.34], skyMix: 0, /* irradiance of the sky on flat ground */ skyE: [0.86, 0.98, 1.36], env: 1,
  haze: [0.44, 0.52, 0.62], glow: [1.15, 0.90, 0.64], density: 1 / 7000, falloff: 1 / 300, g: 0.76, dust: [0.6, 0.55, 0.48], dustDensity: 1 / 9000, dustFalloff: 1 / 7, clear: 0, hardness: 0, skyVeil: 0,
  veil: 0, tear: 0, veilCol: [1, 1, 1], anti: 0, // clouds of dust overhead: amount, how torn open they are, colour relative to the haze, how much a low sun lights them from across the sky
  air: 0, low: 0, airTint: [1, 1, 1], // dust sheets in the air, and close to the ground
  wind: [2, 0, 14], dustBoost: 0, drift: 0.12, driftCol: [0.72, 0.68, 0.62], wet: 1, glint: 1, shafts: 1, ...o });
const STORM = { grade: 'storm', sunColor: [1.0, 0.58, 0.29], skyTint: [1.0, 0.66, 0.40], g: 0.62, driftCol: [0.60, 0.43, 0.27], glint: 0, veilCol: [1.0, 0.94, 0.9], airTint: [1.0, 0.96, 0.92] };
export const WEATHER = {
  clear: W({}),
  haze: W({ grade: 'haze', sun: 4.6, sunColor: [1.0, 0.79, 0.56], disc: 0.8, haze: [0.55, 0.52, 0.48], glow: [1.5, 1.08, 0.68], density: 1 / 2300, falloff: 1 / 150, dustDensity: 1 / 3200, skyVeil: 0.07, wind: [4, 0, 18], dustBoost: 0.15, drift: 0.3, air: 0.0018, low: 0.008, airTint: [1.05, 1.0, 0.94], glint: 0.7 }),
  gale: W({ ...STORM, storm: 0.4, sun: 3.4, sunColor: [1.0, 0.72, 0.44], sunEl: 24, disc: 0.6, sky: 0.15, skyTint: [1.0, 0.86, 0.70], skyE: [0.62, 0.58, 0.60], haze: [0.36, 0.31, 0.25], glow: [1.25, 0.80, 0.42], density: 1 / 2400, falloff: 1 / 150, dustDensity: 1 / 900, dustFalloff: 1 / 6, skyVeil: 0.10, veil: 0.45, tear: 0.45, veilCol: [0.80, 0.74, 0.70], air: 0.0025, low: 0.020, wind: [12, 0, 22], dustBoost: 0.55, drift: 0.8, shafts: 0.8 }),
  storm: W({ ...STORM, storm: 1, env: 1.9, sun: 1.05, sunEl: 17, disc: 0, sky: 0.10, skyE: [0.40, 0.26, 0.15], haze: [0.160, 0.086, 0.036], glow: [0.56, 0.252, 0.078], density: 1 / 38, falloff: 1 / 110, dustDensity: 1 / 260, dustFalloff: 1 / 5, clear: 5, hardness: 0.8, skyVeil: 1.5, veil: 1, tear: 0, air: 0.030, low: 0.055, wind: [16, 0, 26], dustBoost: 1, drift: 1, shafts: 0 }),
  sunset: W({ grade: 'sunset', sun: 6.5, sunColor: [1.0, 0.50, 0.18], sunEl: 9.5, disc: 1.5, skyMix: 1, skyB: 0.30, skyTintB: [1.5, 0.68, 0.34], skyE: [0.27, 0.22, 0.31], haze: [0.098, 0.074, 0.098], glow: [1.75, 0.67, 0.14], density: 1 / 4200, falloff: 1 / 170, g: 0.78, dust: [0.22, 0.14, 0.12], dustDensity: 1 / 3200, veil: 0.7, tear: 0.66, veilCol: [0.60, 0.58, 0.74], anti: 1.9, air: 0.002, low: 0.010, airTint: [1.3, 1.1, 1.0], wind: [5, 0, 16], dustBoost: 0.45, drift: 0.35, driftCol: [0.66, 0.56, 0.48], glint: 0.8, shafts: 1.5 }),
};
const lerp = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : k < 0.5 ? a : b);
export const mixWeather = (a, b, k) => { const o = {}; for (const key in b) o[key] = lerp(a[key], b[key], k); return o; };
