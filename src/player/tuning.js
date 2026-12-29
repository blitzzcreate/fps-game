// Every number that decides how the player moves. Metres, seconds, radians.
import { CONFIG } from '../core/config.js';

export const TUNE = {
  walk: 5.4, sprint: 8.2, crouch: 2.8, ads: 3.4, adsCrouch: 2.1, back: 0.86,
  accel: 64, stop: 52, /** Shedding speed above the target, e.g. after landing from a slide jump. */ overspeed: 24,
  airAccel: 19, airDrag: 0.12,
  jumpSpeed: Math.sqrt(2 * CONFIG.gravity * 1.3), coyote: 0.12, buffer: 0.13,
  /** Letting go of jump early gives a lower hop. */ jumpCut: 0.55,
  stand: 1.8, low: 0.95, radius: 0.35,

  slide: { speed: 11.5, repeat: 9.6, minSpeed: 4.5, hold: 0.12, friction: 8.8, end: 4.3, max: 1.35, steer: 0.95, cooldown: 0.22, fatigue: 1.15 },
  dash: { speed: 17, time: 0.165, exit: 8.4, invuln: 0.21, charges: 2, recharge: 2.1, gap: 0.12 },
  mantle: { min: 0.5, max: 1.62, airMin: 0.14, airMax: 1.85, push: 0.24, pushSprint: 0.05, pushCover: 0.2 },
  /** Help with jumps that would just miss: how far off (another vehicle / the same one) and how hard it may pull. */ leap: { miss: 3.2, missSame: 1.3, accel: 16, inset: 0.32 },

  /** On a chain: share of walking speed that is left, and how hard it pulls. */ tether: { move: 0.5, accel: 46, stop: 1.3 },

  /** accel: m/s² along the surface; dash: share of a dash's speed that is left in water; push: seconds against an edge until one pulls out over it unasked; climb: m/s up rungs. */ swim: { accel: 16, dash: 0.62, push: 0.3, climb: 3.4 },

  /** On ice, as shares of the same on stone: accel, stop (also shedding speed), steer (of a slide), and how much longer a dash lasts; top: m/s, nothing carries a body faster; settle: how fast the head follows. A slide keeps its speed for as long as it is held, a jump keeps everything. */ ice: { accel: 0.22, stop: 0.06, steer: 0.5, dash: 2, top: 17, settle: 0.6 },

  segments: 4, regenDelay: 5, regenRate: 15,
  salt: { damage: 30, tumble: 0.95, fadeAt: 0.42 },
  safeEvery: 0.12,
};
