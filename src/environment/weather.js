// Every number that makes a weather. Colours are linear radiance; skies are multiples of the picture's median. Weathers cross-fade number by number.
// 'gale' is the storm before its front arrives: gloom, wind and an orange cast, but you can still see. setWeather('storm', long) goes there first.
// Night weathers ('night', 'ashfall') use the same slots: sun* is then the moon, which stands behind-right of the convoy.
import { CONFIG } from '../core/config.js';
/** Compass angle of a direction, as atan2(z, x). */
const bearing = (x, z) => Math.atan2(z, x), SUN = bearing(CONFIG.sunDir.x, CONFIG.sunDir.z), MOON = bearing(0.70, 0.71), DAWN = bearing(-0.40, -0.92), MORNING = bearing(-0.50, 0.866);
const W = (o) => ({
  grade: 'day', storm: 0,
  sun: 5.2, sunColor: [1.0, 0.84, 0.66], sunEl: 26.1, disc: 1,
  sky: 0.23, skyTint: [1.0, 0.98, 0.95], skyB: 0.3, skyTintB: [1.7, 0.72, 0.34], skyMix: 0, /* irradiance of the sky on flat ground */ skyE: [0.86, 0.98, 1.36], env: 1,
  haze: [0.44, 0.52, 0.62], glow: [1.15, 0.90, 0.64], density: 1 / 7000, falloff: 1 / 300, g: 0.76, dust: [0.6, 0.55, 0.48], dustDensity: 1 / 9000, dustFalloff: 1 / 7, clear: 0, hardness: 0, skyVeil: 0,
  veil: 0, tear: 0, veilCol: [1, 1, 1], anti: 0, // clouds of dust overhead: amount, how torn open they are, colour relative to the haze, how much a low sun lights them from across the sky
  air: 0, low: 0, airTint: [1, 1, 1], // dust sheets in the air, and close to the ground
  wind: [2, 0, 14], // as felt on a train at full speed; most of z is the train's own (see AIRSTREAM)
  dustBoost: 0, drift: 0.12, driftCol: [0.72, 0.68, 0.62], wet: 1, glint: 1, shafts: 1,
  az: SUN, // where the key light stands; when two weathers disagree the first light sets before the second rises (mixWeather)
  night: 0, skyC: 0.03, skyTintC: [1, 1, 1], stars: 0, moon: 0, // night sky: share, brightness, tint; stars; 1 = the disc is a moon
  early: 0, skyD: 0.2, skyTintD: [1, 1, 1], // the morning sky: share, brightness, tint
  rim: [0, 0, 0], rimFall: 9, // light of far fires in the haze along the horizon, and how fast it fades upwards
  fire: 0.6, // glow of the Char's cracks and fissures, 1 = at night
  ash: 0, embers: 0, bolts: 0, wrecks: 0, // falling ash, sparks on the wind (0..1), strikes by themselves (1 = as often as in the storm); smoke from burning wrecks round the yard
  ...o });
const STORM = { grade: 'storm', sunColor: [1.0, 0.58, 0.29], skyTint: [1.0, 0.66, 0.40], g: 0.62, driftCol: [0.60, 0.43, 0.27], glint: 0, veilCol: [1.0, 0.94, 0.9], airTint: [1.0, 0.96, 0.92] };
export const WEATHER = {
  clear: W({}),
  haze: W({ grade: 'haze', sun: 4.6, sunColor: [1.0, 0.79, 0.56], disc: 0.8, haze: [0.55, 0.52, 0.48], glow: [1.5, 1.08, 0.68], density: 1 / 2300, falloff: 1 / 150, dustDensity: 1 / 3200, skyVeil: 0.07, wind: [4, 0, 18], dustBoost: 0.15, drift: 0.3, air: 0.0018, low: 0.008, airTint: [1.05, 1.0, 0.94], glint: 0.7 }),
  gale: W({ ...STORM, storm: 0.4, sun: 3.4, sunColor: [1.0, 0.72, 0.44], sunEl: 24, disc: 0.6, sky: 0.15, skyTint: [1.0, 0.86, 0.70], skyE: [0.62, 0.58, 0.60], haze: [0.36, 0.31, 0.25], glow: [1.25, 0.80, 0.42], density: 1 / 2400, falloff: 1 / 150, dustDensity: 1 / 900, dustFalloff: 1 / 6, skyVeil: 0.10, veil: 0.45, tear: 0.45, veilCol: [0.80, 0.74, 0.70], air: 0.0025, low: 0.020, wind: [12, 0, 22], dustBoost: 0.55, drift: 0.8, shafts: 0.8 }),
  storm: W({ ...STORM, storm: 1, env: 1.9, sun: 1.05, sunEl: 17, disc: 0, sky: 0.10, skyE: [0.40, 0.26, 0.15], haze: [0.160, 0.086, 0.036], glow: [0.56, 0.252, 0.078], density: 1 / 38, falloff: 1 / 110, dustDensity: 1 / 260, dustFalloff: 1 / 5, clear: 5, hardness: 0.8, skyVeil: 1.5, veil: 1, tear: 0, air: 0.030, low: 0.055, wind: [16, 0, 26], dustBoost: 1, drift: 1, shafts: 0 }),
  sunset: W({ grade: 'sunset', sun: 6.5, sunColor: [1.0, 0.50, 0.18], sunEl: 9.5, disc: 1.5, skyMix: 1, skyB: 0.30, skyTintB: [1.5, 0.68, 0.34], skyE: [0.27, 0.22, 0.31], haze: [0.098, 0.074, 0.098], glow: [1.75, 0.67, 0.14], density: 1 / 4200, falloff: 1 / 170, g: 0.78, dust: [0.22, 0.14, 0.12], dustDensity: 1 / 3200, veil: 0.7, tear: 0.66, veilCol: [0.60, 0.58, 0.74], anti: 1.9, air: 0.002, low: 0.010, airTint: [1.3, 1.1, 1.0], wind: [5, 0, 16], dustBoost: 0.45, drift: 0.35, driftCol: [0.66, 0.56, 0.48], glint: 0.8, shafts: 1.5 }),
  // Part two. Exposure is about a stop up from the day (grade.js), so these are small numbers on purpose.
  night: W({ grade: 'night', sun: 2.7, sunColor: [0.60, 0.76, 1.0], sunEl: 21, az: MOON, disc: 1, moon: 1, night: 1, stars: 1, skyC: 0.027, skyTintC: [0.80, 0.94, 1.10], skyE: [0.070, 0.118, 0.205], env: 1.35, haze: [0.014, 0.023, 0.040], glow: [0.065, 0.092, 0.135], density: 1 / 3600, falloff: 1 / 170, g: 0.72, dust: [0.06, 0.06, 0.07], dustDensity: 1 / 5000, rim: [0.034, 0.0045, 0.0006], rimFall: 20, fire: 1, ash: 0.10, embers: 0.06, air: 0.0008, low: 0.004, airTint: [1, 1, 1], wind: [3, 0, 15], dustBoost: 0.1, drift: 0.22, driftCol: [0.20, 0.19, 0.19], wet: 0.8, glint: 0.8, shafts: 0.5 }),
  ashfall: W({ grade: 'ember', sun: 1.7, sunColor: [0.72, 0.80, 1.0], sunEl: 21, az: MOON, disc: 0.8, moon: 1, night: 1, stars: 0, skyC: 0.032, skyTintC: [0.95, 0.92, 0.96], skyE: [0.105, 0.098, 0.125], env: 1.7, haze: [0.017, 0.0125, 0.0150], glow: [0.030, 0.036, 0.050], density: 1 / 520, falloff: 1 / 150, g: 0.6, dust: [0.06, 0.04, 0.04], dustDensity: 1 / 1300, dustFalloff: 1 / 6, clear: 8, hardness: 0.35, skyVeil: 0.05, veil: 0.92, tear: 0.36, veilCol: [1.0, 0.95, 0.95], rim: [0.135, 0.018, 0.0022], rimFall: 13, fire: 1.7, ash: 1, embers: 1, bolts: 0.55, air: 0.006, low: 0.018, airTint: [0.95, 0.9, 0.88], wind: [9, 0, 20], dustBoost: 0.55, drift: 0.7, driftCol: [0.22, 0.20, 0.19], wet: 0.5, glint: 0.2, shafts: 0 }),
  dawn: W({ grade: 'dawn', sun: 5.8, sunColor: [1.0, 0.56, 0.27], sunEl: 5.6, az: DAWN, disc: 1.4, skyMix: 1, skyB: 0.15, skyTintB: [0.66, 0.70, 0.98], skyE: [0.12, 0.15, 0.27], env: 0.9, haze: [0.050, 0.062, 0.112], glow: [0.70, 0.27, 0.085], density: 1 / 5200, falloff: 1 / 120, g: 0.78, dust: [0.18, 0.12, 0.11], dustDensity: 1 / 4500, veil: 0.4, tear: 0.62, veilCol: [0.72, 0.62, 0.74], anti: 0.45, stars: 0.12, rim: [0.02, 0.006, 0.003], fire: 0.45, ash: 0.05, embers: 0.02, air: 0.002, low: 0.012, airTint: [1.25, 1.08, 1.0], wind: [3, 0, 15], dustBoost: 0.2, drift: 0.3, driftCol: [0.34, 0.31, 0.30], glint: 1, shafts: 1.6 }),
  // Part three. The sun is behind-left and stays there; 'smoke' is the same morning seen through the fires. The low dust layer is ground mist: thick far away, thinner than a wagon is high.
  morning: W({ grade: 'morning', sun: 7.4, sunColor: [1.0, 0.77, 0.53], sunEl: 18, az: MORNING, disc: 1.1, early: 1, skyD: 0.20, skyTintD: [0.98, 1.0, 1.04], skyE: [0.62, 0.76, 1.12], env: 1.4, haze: [0.45, 0.455, 0.475], glow: [1.10, 0.74, 0.44], density: 1 / 6500, falloff: 1 / 260, g: 0.74, dustDensity: 1 / 620, dustFalloff: 1 / 7, clear: 60, rim: [0.33, 0.225, 0.085], rimFall: 8, fire: 0, air: 0, low: 0, wind: [0.7, 0, 13.6], dustBoost: 0, drift: 0, driftCol: [0.40, 0.37, 0.33], wet: 0.6, glint: 0.7, shafts: 1.2 }),
  smoke: W({ grade: 'smoke', sun: 7.4, sunColor: [1.0, 0.53, 0.23], sunEl: 18, az: MORNING, disc: 0.7, early: 1, skyD: 0.17, skyTintD: [1.0, 0.95, 0.92], skyE: [0.46, 0.47, 0.58], env: 1.5, haze: [0.215, 0.185, 0.175], glow: [0.82, 0.41, 0.16], density: 1 / 620, falloff: 1 / 75, g: 0.70, dustDensity: 1 / 800, dustFalloff: 1 / 7, clear: 26, hardness: 0.3, veil: 0.82, tear: 0.50, veilCol: [0.86, 0.78, 0.76], rim: [0.12, 0.045, 0.012], rimFall: 8, fire: 0, ash: 0.10, embers: 0.10, wrecks: 1, air: 0.0030, low: 0.006, airTint: [0.92, 0.86, 0.84], wind: [2.6, 0, 11.6], dustBoost: 0.1, drift: 0, driftCol: [0.30, 0.27, 0.25], wet: 0.4, glint: 0.2, shafts: 0.9 }),
};
/** The share of a weather's wind that a train at full speed makes itself, m/s towards +Z. It goes when the train stops. */
export const AIRSTREAM = 13;
const lerp = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : k < 0.5 ? a : b);
export const mixWeather = (a, b, k) => {
  const o = {}; for (const key in b) o[key] = lerp(a[key], b[key], k); if (a.az === b.az || k <= 0 || k >= 1) { if (k <= 0) o.az = a.az; return o; }
  // The light changes sides: it sets on one side, then the other rises. It never sweeps across the sky.
  const w = k < 0.5 ? a : b, s = Math.abs(1 - 2 * k); o.az = w.az; o.sunColor = w.sunColor; o.moon = w.moon; o.g = w.g; o.sun = w.sun * s; o.disc = w.disc * Math.min(1, s * 2); o.sunEl = 2 + (w.sunEl - 2) * s; o.glow = w.glow.map((x) => x * s); o.shafts = w.shafts * s; o.anti = w.anti * s; return o;
};
