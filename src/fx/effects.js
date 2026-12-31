// The look of every effect. T holds particle templates, FX the recipes; both are plain data plus short functions.
// Recipe signature: (fx, s) with s = {pos, n (normal), d (direction), k (scale), o (raw options)}. Emitters return a tick function (e, dt).
import { Vector3 } from 'three';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { CHUNKS } from './debris.js';
import { DECAL } from './marks.js';
import { ball, cone, disc, perp, ri, rnd, rr } from './util.js';

// ── colours (linear)
/** Colours of the ground. Shared by reference and rewritten by foundry.js tintGround() when the convoy leaves the salt. */
export const SALT = [0.86, 0.81, 0.74], SPRAY = [0.95, 0.91, 0.85], GRIT = [0.95, 0.91, 0.85];
const STEEL_DUST = [0.5, 0.47, 0.43], SMOKE = [0.1, 0.095, 0.09], GREY = [0.34, 0.32, 0.3], STEAM = [0.95, 0.95, 0.95];
const HOT = [1, 0.52, 0.2], WHITE_HOT = [1, 0.78, 0.5], RED = [1, 0.17, 0.04], CYAN = [0.32, 0.82, 1], AMBER = [1, 0.5, 0.1];

// ── particle templates
export const T = {
  glow: { sheet: S.glow, cell: C.soft, size: 1, life: 0.08, alpha: 0, emit: 6, drag: 9, wind: 0, rot: 0, floor: false, soft: 0.6, out: 0, pop: 0.3 },
  core: { sheet: S.glow, cell: C.core, size: 1, life: 0.05, alpha: 0, emit: 30, drag: 9, wind: 0, floor: false, soft: 0.4, out: 0, pop: 0.3 },
  star: { sheet: S.glow, cell: C.muzzle, cells: 4, size: 0.3, grow: 1.35, life: [0.03, 0.045], alpha: 0, emit: 26, drag: 9, wind: 0, floor: false, soft: 0.1, out: 0.2, pop: 0.2, ride: 1 },
  tongue: { sheet: S.glow, cell: C.tongue, cells: 4, size: 0.12, grow: 1.4, life: [0.03, 0.05], alpha: 0, emit: 28, drag: 9, wind: 0, floor: false, soft: 0.05, out: 0.2, mode: 1, aspect: 2.4, pop: 0.2, ride: 1 },
  rays: { sheet: S.glow, cell: C.rays, cells: 4, size: 0.4, grow: 1.6, life: [0.05, 0.08], alpha: 0, emit: 14, drag: 9, wind: 0, floor: false, soft: 0.05, out: 0, pop: 0.2 },
  burst: { sheet: S.glow, cell: C.burst, cells: 4, size: 0.4, grow: 1.2, life: [0.05, 0.1], alpha: 0, emit: 14, drag: 9, wind: 0, floor: false, soft: 0.05, out: 0.1 },
  ring: { sheet: S.glow, cell: C.ring, size: 1, grow: 6, ease: 3, life: 0.2, alpha: 0, emit: 2.4, drag: 9, wind: 0, floor: false, soft: 0.2, out: 0, outPow: 1.6 },
  smokePuff: { sheet: S.smoke, size: [0.12, 0.2], grow: [3.5, 5], life: [0.7, 1.3], alpha: 0.42, in: 0.03, out: 0.25, outPow: 1.4, tint: GREY, vary: 0.2, drag: 3.2, rise: 0.8, wind: 0.7, turb: 1.2, erode: 0.7, spin: 0.8, soft: 0.8, frame0: [6, 18], frames: 45, framePow: 0.8 },
  smokeThin: { sheet: S.smoke, size: [0.04, 0.07], grow: [6, 9], life: [0.8, 1.5], alpha: 0.2, in: 0.05, out: 0.2, outPow: 1.3, tint: [0.55, 0.53, 0.5], vary: 0.15, drag: 2.6, rise: 0.9, wind: 0.6, turb: 1.4, erode: 0.8, spin: 0.9, soft: 0.8, low: 1 },
  smokeBig: { sheet: S.smoke, size: [0.55, 0.85], grow: [2.6, 3.6], life: [2.4, 3.9], alpha: 0.85, in: 0.08, out: 0.35, outPow: 1.3, tint: SMOKE, vary: 0.3, drag: 1.3, rise: 1.5, wind: 0.75, turb: 1.1, erode: 0.75, spin: 0.35, soft: 0.8, framePow: 0.85 },
  column: { sheet: S.smoke, size: [0.34, 0.5], grow: [3.8, 5.4], ease: 1.7, life: [2, 3.4], alpha: 0.62, in: 0.06, out: 0.25, outPow: 1.4, tint: SMOKE, vary: 0.22, drag: 1.5, rise: 1.3, wind: 0.78, turb: 1.4, erode: 0.75, spin: 0.4, soft: 0.8, framePow: 0.85, floor: false },
  blast: { sheet: S.blast, size: [0.42, 0.62], grow: [1.7, 2.3], ease: 3.2, life: [1.0, 1.7], alpha: 1, out: 0.45, outPow: 1.3, tint: [0.12, 0.11, 0.1], vary: 0.25, emit: 15, cool: 14, heat: [0.95, 1.12], heatCool: 0.45, drag: 4.5, rise: 2.4, wind: 0.55, turb: 0.8, erode: 0.45, spin: 0.3, soft: 0.5, framePow: 0.72 },
  pop: { sheet: S.blast, size: [0.36, 0.46], grow: [1.6, 1.9], ease: 3.2, life: [0.6, 0.85], alpha: 1, out: 0.4, outPow: 1.3, tint: [0.1, 0.095, 0.09], vary: 0.2, emit: 13, cool: 14, heat: [0.95, 1.1], heatCool: 1.1, drag: 5, rise: 1.6, wind: 0.12, turb: 0.6, erode: 0.6, spin: 0.4, soft: 0.5, frames: 56, framePow: 0.75 },
  dust: { sheet: S.dust, size: [0.2, 0.34], grow: [3.2, 4.6], ease: 2.6, life: [0.8, 1.5], alpha: 0.5, in: 0.04, out: 0.25, outPow: 1.5, tint: SALT, vary: 0.08, drag: 3.6, rise: 0.25, wind: 0.75, turb: 0.8, erode: 0.7, spin: 0.5, soft: 1.0, framePow: 0.8 },
  dustThin: { sheet: S.dust, size: [0.1, 0.2], grow: [4, 6], life: [0.5, 1], alpha: 0.24, in: 0.05, out: 0.2, outPow: 1.4, tint: SALT, vary: 0.08, drag: 3, rise: 0.2, wind: 0.8, turb: 0.8, erode: 0.8, spin: 0.6, soft: 1, low: 1 },
  // Dust from the tracks in three layers: dense clods at the ground, the rolling body, and thin veils that hang in the air for seconds.
  kick: { sheet: S.dust, size: [0.55, 0.9], grow: [2.4, 3.4], ease: 2.4, life: [0.8, 1.4], alpha: 0.85, in: 0.04, out: 0.3, outPow: 1.4, tint: SALT, vary: 0.06, drag: 2.2, rise: -1.2, wind: 1, turb: 1.2, erode: 0.6, spin: 0.5, soft: 0.8, framePow: 0.85, floor: false, low: 1, shade: 1 },
  plume: { sheet: S.dust, size: [1.3, 2.1], grow: [2.8, 4], ease: 1.8, life: [2.8, 4.4], alpha: 0.62, in: 0.06, out: 0.25, outPow: 1.5, tint: SALT, vary: 0.06, drag: 1.4, rise: 0.4, wind: 1, turb: 1.5, erode: 0.7, spin: 0.2, soft: 1, frame0: [2, 9], frames: 52, framePow: 0.85, floor: false, low: 1, shade: 1 },
  veil: { sheet: S.dust, size: [2.4, 3.5], grow: [1.9, 2.4], ease: 1.4, life: [5, 7], alpha: 0.28, in: 0.14, out: 0.3, outPow: 1.4, tint: SALT, vary: 0.05, drag: 0.9, rise: 0.22, wind: 1, turb: 1.2, erode: 0.6, spin: 0.09, soft: 0.8, frame0: [14, 24], frames: 38, floor: false, low: 1, shade: 1 },
  wake: { sheet: S.dust, size: [2.2, 3.4], grow: [2.8, 3.8], ease: 1.6, life: [4, 6.5], alpha: 0.6, in: 0.05, out: 0.25, outPow: 1.4, tint: SALT, vary: 0.05, drag: 1.1, rise: 0.5, wind: 1, turb: 1.6, erode: 0.65, spin: 0.14, soft: 1, frame0: [2, 9], frames: 52, framePow: 0.85, floor: false, low: 1, shade: 1 },
  fireSmoke: { sheet: S.smoke, size: [0.3, 0.44], grow: [4.2, 5.6], ease: 1.8, life: [1.3, 2.2], alpha: 0.5, in: 0.12, out: 0.2, outPow: 1.4, tint: [0.075, 0.07, 0.066], vary: 0.25, drag: 1.7, rise: 1.7, wind: 0.8, turb: 1.4, erode: 0.8, spin: 0.6, soft: 0.8, framePow: 0.85, floor: false },
  steam: { sheet: S.smoke, size: [0.12, 0.18], grow: [6, 9], ease: 1.5, life: [0.8, 1.5], alpha: 0.4, in: 0.12, out: 0.2, outPow: 1.5, tint: STEAM, vary: 0.04, drag: 2.4, rise: 1.6, wind: 0.8, turb: 1.8, erode: 0.95, spin: 0.9, soft: 0.8, frame0: [10, 24], frames: 38, framePow: 0.8 },
  jetCard: { sheet: S.jet, size: 0.9, life: [0.42, 0.55], alpha: 0.8, in: 0.25, out: 0.55, tint: STEAM, drag: 0, wind: 0, frame0: [0, 63], frames: 47, mode: 1, aspect: 2, soft: 0.4, floor: false, ride: 1 },
  steamFree: { sheet: S.smoke, size: [0.34, 0.5], grow: [2.6, 3.6], ease: 1.8, life: [0.8, 1.4], alpha: 0.5, in: 0.1, out: 0.2, outPow: 1.5, tint: STEAM, vary: 0.04, drag: 2, rise: 1.4, wind: 0.85, turb: 1.5, erode: 0.85, spin: 0.7, soft: 0.8, frame0: [6, 16], frames: 46, floor: false },
  jet: { sheet: S.solid, cell: C.lick, cells: 4, size: [0.1, 0.13], grow: 2, life: [0.12, 0.18], alpha: 0.35, in: 0.15, out: 0.2, tint: STEAM, drag: 1, wind: 0.1, floor: false, mode: 1, aspect: 3.4, soft: 0.5 },
  flame: { sheet: S.fire, size: [0.36, 0.46], grow: [0.92, 1.1], life: [0.8, 1.3], alpha: 0.9, in: 0.22, out: 0.7, tint: [0.1, 0.09, 0.08], emit: 6.5, heat: [0.9, 1.1], drag: 0, wind: 0, frame0: [0, 63], frames: 46, mode: 1, aspect: 2, soft: 0.35, floor: false, ride: 1 },
  salt: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.16, 0.26], grow: [2, 2.8], ease: 3, life: [0.28, 0.5], alpha: 0.95, out: 0.35, tint: SPRAY, drag: 3, rise: -6, wind: 0.4, mode: 1, aspect: 1.5, floor: false, soft: 0.3 },
  grit: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.1, 0.18], grow: [1.8, 2.6], life: [0.3, 0.6], alpha: 1, out: 0.5, tint: GRIT, drag: 1.6, rise: -9, wind: 0.4, floor: false, soft: 0.2 },
  /** What is left of the flash: a point that cools for a tenth of a second. */
  fleck: { sheet: S.glow, cell: C.core, size: 0.07, grow: 0.4, life: [0.12, 0.2], alpha: 0, emit: 34, drag: 9, wind: 0, floor: false, soft: 0.05, out: 0, outPow: 1.6, pop: 0.2 },
  brickDust: { sheet: S.dust, size: [0.13, 0.2], grow: [2.6, 3.6], ease: 2.6, life: [0.7, 1.3], alpha: 0.6, in: 0.03, out: 0.25, outPow: 1.5, tint: [0.36, 0.13, 0.07], vary: 0.12, drag: 3.4, rise: 0.1, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  brickJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.12, 0.2], grow: [1.9, 2.6], ease: 3, life: [0.2, 0.36], alpha: 0.95, out: 0.35, tint: [0.55, 0.23, 0.14], drag: 3, rise: -6, wind: 0.3, mode: 1, aspect: 1.5, floor: false, soft: 0.2 },
  brickBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.07, 0.13], grow: [1.8, 2.6], life: [0.3, 0.6], alpha: 1, out: 0.5, tint: [0.4, 0.14, 0.075], drag: 1.4, rise: -10, wind: 0.3, floor: false, soft: 0.15 },
  oil: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.1, 0.18], grow: [1.8, 2.6], life: [0.25, 0.45], alpha: 0.9, out: 0.5, tint: [0.03, 0.025, 0.02], drag: 2, rise: -8, wind: 0.2, floor: false, soft: 0.2 },
};
/** Spark templates: HDR colour, width in metres. */
export const K = {
  metal: { life: [0.18, 0.55], color: [16, 9, 3.6], power: [0.5, 1.5], width: 0.0075, drag: 1.6, gravity: 15, bounce: 0.42 },
  fine: { life: [0.35, 0.9], color: [12, 5.6, 1.7], power: [0.4, 1.2], width: 0.0055, drag: 1.0, gravity: 15, bounce: 0.38 },
  /** The few that are pieces of metal rather than light: fat, slow, they bounce along the deck. */
  chip: { life: [0.5, 1.1], color: [15, 6.2, 1.6], power: [0.7, 1.3], width: 0.0125, drag: 0.7, gravity: 15, bounce: 0.5 },
  armor: { life: [0.16, 0.5], color: [22, 15, 8], power: [0.5, 1.6], width: 0.009, drag: 1.2, gravity: 14, bounce: 0.45 },
  blast: { life: [0.35, 1.3], color: [20, 9, 2.6], power: [0.4, 1.5], width: 0.016, drag: 1.3, gravity: 13, bounce: 0.35 },
  ember: { life: [0.9, 2.6], color: [10, 3.2, 0.7], power: [0.4, 1.4], width: 0.011, drag: 1.1, gravity: 0, bounce: 0 },
  enemy: { life: [0.12, 0.35], color: [18, 5, 1.2], power: [0.5, 1.4], width: 0.008, drag: 1.8, gravity: 12, bounce: 0.4 },
  cyan: { life: [0.12, 0.4], color: [5, 14, 20], power: [0.5, 1.5], width: 0.008, drag: 2, gravity: 8, bounce: 0.4 },
};
const CHAR = [0.1, 0.1, 0.11], BRICK = [0.95, 0.42, 0.26], DOWN = new Vector3(0, -1, 0);
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _r = new Vector3(), _u = new Vector3(), _q = new Vector3(), _z = new Vector3(), UP = new Vector3(0, 1, 0);

// ── building blocks
/** One sprite at p + offset with velocity v. */
export const puff = (fx, t, p, v, k = 1) => fx.puffs.emit(t, p.x, p.y, p.z, v.x, v.y, v.z, fx.E, k);
export function burst(fx, t, n, p, dir, spread, v0, v1, k = 1, r = 0) { n = fx.count(n); for (let i = 0; i < n; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); if (r) { ball(_w).multiplyScalar(r).add(p); } else _w.copy(p); puff(fx, t, _w, _d, k); } }
export function sparks(fx, t, n, p, dir, spread, v0, v1, k = 1) { n = fx.count(n); for (let i = 0; i < n; i++) { cone(dir, spread, _v); const s = rr(v0, v1) * (0.35 + 0.65 * rnd()); fx.sparks.emit(t, p.x, p.y, p.z, _v.x * s, _v.y * s, _v.z * s, fx.E, k); } }
const ZERO = new Vector3();
/** Emission-only sprite with its own colour. */
export function glow(fx, t, p, size, emit, life, color) { const o = fx.puffs.emit(t, p.x, p.y, p.z, 0, 0, 0, fx.E, size / (Array.isArray(t.size) ? t.size[1] : t.size)); if (o < 0) return o; const d = fx.puffs.d; if (emit) d[o + O.EMIT] = emit; if (life) d[o + O.LIFE] = life; if (color) { d[o + O.TINT] = color[0]; d[o + O.TINT + 1] = color[1]; d[o + O.TINT + 2] = color[2]; fx.puffs.ink(o, color); } return o; }
/** Stretched sprite whose base sits at p and that points along dir. */
export function tongue(fx, t, p, dir, w, len, emit, life, color) { _q.copy(p).addScaledVector(dir, len * 0.92); const o = glow(fx, t, _q, w, emit, life, color); if (o >= 0) { fx.puffs.axis(o, dir.x, dir.y, dir.z); fx.puffs.d[o + O.ASPECT] = len / w; } return o; }
function reflect(d, n, out) { return out.copy(d).addScaledVector(n, -2 * d.dot(n)).normalize(); }

/** Muzzle flash used for every gun; style sets size, colour and shape. */
export function flash(fx, p, dir, { size, len, color, emit = 26, jets = 0, stars = 1, smoke = 1, spark = 5, light = 60, lightR = 12, spk = K.metal }) {
  const L = () => rr(0.03, 0.045) * Math.min(2.2, Math.sqrt(size / 0.17)); // big guns burn a little longer
  for (let i = 0; i < stars; i++) glow(fx, T.star, p, size * rr(0.8, 1.2), emit, L(), color); tongue(fx, T.tongue, p, dir, size * 0.42, len * rr(0.8, 1.15), emit * 1.1, L(), color); if (len > 0.8) tongue(fx, T.tongue, p, dir, size * 0.3, len * rr(1.0, 1.35), emit * 0.7, L(), color);
  if (jets) { perp(dir, _r); _u.crossVectors(dir, _r); const a0 = rnd() * 6.28; for (let i = 0; i < jets; i++) { const a = a0 + (i / jets) * 6.283 + rr(-0.2, 0.2); _z.copy(_r).multiplyScalar(Math.cos(a)).addScaledVector(_u, Math.sin(a)).addScaledVector(dir, 0.35).normalize(); tongue(fx, T.tongue, p, _z, size * 0.24, Math.min(len, size * 2.6) * rr(0.35, 0.6), emit * 0.7, L(), color); } }
  glow(fx, T.glow, p, size * 2.6, emit * 0.07, 0.06, color); if (spark) sparks(fx, spk, spark, p, dir, 0.25, 6, 22); if (smoke) burst(fx, T.smokeThin, smoke, p, dir, 0.15, 0.6, 2.4, 1 + size); if (light) fx.light(p, { color, peak: light, radius: lightR, life: 0.075 });
}
function dirOf(s) { return s.d; }

/** Layered explosion. R is the radius in metres of the visible fireball. */
export function explode(fx, s, { R, balls, smoke, spark, ember = 0, chunks = 0, dust = 0, light, shake, shakeR, burnFor = 0, flashK = 1, color = HOT, black = 1, linger = 0, ball = T.blast }) {
  fx.E.slow = Math.min(2.3, Math.max(0.8, Math.sqrt(R / 2.7))); // twice the size takes longer to burn out
  const p = s.pos, n = s.n, ground = fx.E.floor > -1e3 && p.y - fx.E.floor < R * 0.7; _q.copy(p).addScaledVector(n, R * 0.12); const c = _q.clone();
  glow(fx, T.core, c, R * 0.9 * flashK, 46, 0.05, WHITE_HOT); glow(fx, T.glow, c, R * 2.3 * flashK, 2.6, 0.13, color); glow(fx, T.rays, c, R * 1.25, 9, 0.07, WHITE_HOT);
  for (let i = 0, m = fx.count(balls); i < m; i++) { cone(n, i < 2 ? 0.15 : ground ? 0.95 : 2, _v); const q = i < 2 ? 0.5 + i * 0.6 : Math.sqrt(rnd()); _w.copy(c).addScaledVector(_v, R * 0.34 * q); _d.copy(_v).multiplyScalar(R * (i < 2 ? 1.1 + i * 0.7 : rr(0.8, 2.2))); const o = puff(fx, ball, _w, _d, R * (i < 2 ? 1.2 : rr(0.7, 1.05))); if (o >= 0) { fx.puffs.d[o + O.AGE] = -rnd() * 0.05; if (black !== 1) { for (let j = 0; j < 3; j++) fx.puffs.d[o + O.TINT + j] *= black; } } }
  sparks(fx, K.blast, spark, c, n, ground ? 1.05 : 2, R * 3.5, R * 8.5, 0.7 + R * 0.12); if (ember) sparks(fx, K.ember, ember, c, n, 1.4, R * 0.6, R * 2.2, 0.8 + R * 0.08);
  for (let i = 0, m = fx.count(smoke); i < m; i++) { cone(n, 1.2, _v); _w.copy(c).addScaledVector(_v, R * rr(0.1, 0.5)); _d.copy(_v).multiplyScalar(R * rr(0.3, 0.9)); const o = puff(fx, T.smokeBig, _w, _d, R * rr(0.5, 0.75)); if (o >= 0) fx.puffs.d[o + O.AGE] = -rr(0.08, 0.35); }
  if (ground && dust && fx.E.surface !== 'water' && fx.E.surface !== 'brine') { const f = _z.set(p.x, fx.E.floor + 0.12, p.z).clone(); for (let i = 0, m = fx.count(dust); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a), rr(0.02, 0.14), Math.sin(a)).multiplyScalar(R * rr(3, 5.2)); _w.copy(f).addScaledVector(_d, 0.02); puff(fx, T.dust, _w, _d, 0.7 + R * 0.34); } const o = glow(fx, T.ring, f, R * 0.42, 0.9, 0.17, [1, 0.86, 0.7]); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, 0, 1, 0); } }
  if (ground && fx.E.surface === 'gravel') fx.stones(4 + R * 2, _w.set(p.x, fx.E.floor + 0.15, p.z), n, 0.9, R * 1.4, R * 3, 0.6, 1.5, s.platform);
  for (let i = 0, m = fx.count(chunks); i < m; i++) { cone(n, 0.95, _v); _d.copy(_v).multiplyScalar(R * rr(2.2, 4.6)); _d.y += 2.5; const it = fx.debris.spawn(CHUNKS[ri(0, 3)], c, _d, { platform: s.platform, size: rr(0.35, 1) * (0.5 + R * 0.12), spin: 14, color: s.o?.debris ?? PAINT[ri(0, PAINT.length - 1)] }); if (i % 3 === 0) fx.smokeBehind(it, R); }
  if (light) fx.light(_w.copy(c).addScaledVector(n, R * 0.55), { color: [1, 0.6, 0.28], peak: light, radius: R * 7 + 6, life: 0.32 + R * 0.05, pow: 2.4 });
  if (shake) { fx.ctx.cameraRig.shake(shake, { pos: p, radius: shakeR }); const cam = fx.ctx.camera.position.distanceTo(p); if (cam < R * 3.2) fx.ctx.render.pulse?.({ flash: 0.5 * (1 - cam / (R * 3.2)), chroma: 0.6 * (1 - cam / (R * 3.2)), blur: 0.4 * (1 - cam / (R * 3.2)), time: 0.3 }); }
  if (ground && fx.E.near && fx.E.surface !== 'brine') fx.decals.add(DECAL.scorch, 2, _z.set(p.x, fx.E.floor, p.z), UP, Math.min(R * rr(1.5, 1.9), Math.max(0.6, fx.E.edge * 2)), fx.E.ground, { alpha: 0.92, life: 60 });
  if (burnFor && ground && fx.E.ground) { fx.start('fire', { pos: _z.set(p.x, fx.E.floor + 0.05, p.z).clone(), platform: fx.E.ground, scale: 0.7 + R * 0.14, life: burnFor }); } if (linger) fx.start('smoke_column', { pos: c, platform: s.platform, scale: R * 0.32, life: linger });
}
/** Secondary detonations around a big one: n blasts between t0 and t1 seconds, each k0..k1 of its radius. */
function follow(fx, s, R, n, t0, t1, k0, k1) {
  const p = s.pos.clone(), nn = s.n.clone(), platform = s.platform, l = platform ? platform.toLocal(p, new Vector3()) : null;
  for (let i = 0; i < n; i++) { const off = ball(new Vector3()).multiplyScalar(R * 0.85), k = rr(k0, k1), t = t0 + (t1 - t0) * ((i + rnd()) / n); off.addScaledVector(nn, Math.abs(off.dot(nn)) * 1.2); fx.later(t, () => { const q = (l ? platform.toWorld(l, new Vector3()) : p.clone()).add(off); fx.blast(q, nn, platform, { R: R * k, balls: 6, smoke: 3, spark: 26, ember: 8, chunks: 2, dust: 0, light: 260 * R * k, shake: 0.35, shakeR: R * 9 }); }); }
}
const PAINT = [[0.4, 0.38, 0.34], [0.12, 0.13, 0.14], [0.55, 0.1, 0.012], [0.2, 0.2, 0.2], [0.6, 0.33, 0.02], [0.08, 0.085, 0.09]], ROBOT = [[0.16, 0.17, 0.18], [0.5, 0.09, 0.012], [0.09, 0.1, 0.11], [0.36, 0.34, 0.31]];

/** Bullet and hit impacts on something hard: a fleck that stays bright a moment longer than the flash, a fan of sparks thrown off along the ricochet, a mark that glows. */
function hitMetal(fx, s, { t = K.metal, n = 12, fine = 5, hot = 2, decal = DECAL.metal, cells = 4, dust = 0.7, size = 1, mark = 1.35, glowC = WHITE_HOT, light = 9, heat = 0.9 }) {
  const k = s.k, dim = s.o?.dim ?? 1; /* nine pellets at once must not add up to a white screen */ reflect(s.d, s.n, _r); _u.copy(_r).lerp(s.n, 0.35).normalize(); const a = _sa.copy(_u);
  glow(fx, T.core, s.pos, 0.15 * k * size * Math.sqrt(dim), 30 * dim, 0.05, glowC); glow(fx, T.fleck, s.pos, 0.07 * k * size, 0, 0, glowC); glow(fx, T.rays, s.pos, 0.4 * k * size, 13 * dim, 0.042, glowC === WHITE_HOT ? HOT : glowC); glow(fx, T.glow, s.pos, 0.6 * k * size, 1.4 * dim, 0.07, HOT); sparks(fx, t, n, s.pos, a, 0.32, 6, 22 * size, k); if (hot) sparks(fx, K.chip, hot, s.pos, a, 0.7, 2.5, 7, k); if (fine) sparks(fx, K.fine, fine, s.pos, s.n, 0.9, 1.5, 7, k);
  if (dust && rnd() < dust) burst(fx, T.smokePuff, 1, s.pos, s.n, 0.35, 0.8, 2.6, 0.62 * k * size); if (decal !== null && s.stamp) fx.decals.add(decal, cells, s.pos, s.n, rr(0.17, 0.23) * k * size * mark, s.platform, { heat }); if (light) fx.light(s.pos, { color: HOT, peak: light * k * dim, radius: 4.5, life: 0.06 });
}
/** The round glances off: a streak that leaves along the ricochet. */
function glance(fx, s, len) { reflect(s.d, s.n, _r); _w.copy(s.pos).addScaledVector(cone(_r, 0.03, _v), len * rr(0.7, 1.2)); fx.lines.tracer(s.pos, _w, GLANCE); }
const GLANCE = { speed: 90, tail: 2.6, width: 0.012, color: [22, 13, 5] }, _sa = new Vector3();
const PLATE = { size: 0.09, life: 7 }; /** Colour of each robot's plating, for what is knocked off it. */
export const PAINTS = { drudge: [0.56, 0.1, 0.006], skitter: [0.65, 0.32, 0.01], bulwark: [0.17, 0.02, 0.01], wasp: [0.6, 0.55, 0.47], lancer: [0.5, 0.47, 0.4], stoker: [0.2, 0.05, 0.02], thumper: [0.16, 0.24, 0.35], mender: [0.62, 0.59, 0.5], lineman: [0.5, 0.05, 0.015], bailiff: [0.05, 0.06, 0.075], usher: [0.34, 0.035, 0.025], registrar: [0.07, 0.11, 0.085], shotfirer: [0.42, 0.13, 0.05], hewer: [0.34, 0.3, 0.24], rigger: [0.46, 0.47, 0.48], adjuster: [0.2, 0.21, 0.23], legger: [0.1, 0.12, 0.13], diver: [0.36, 0.19, 0.08], packer: [0.52, 0.12, 0.03], sealer: [0.24, 0.10, 0.05], jumper: [0.34, 0.20, 0.07], condenser: [0.13, 0.15, 0.17], verger: [0.10, 0.10, 0.12], mason: [0.34, 0.27, 0.20], brasshand: [0.62, 0.38, 0.11], keeper: [0.30, 0.07, 0.035] };
/** A flake of plating in the robot's own colour. */
function flake(fx, s, k = 1) { cone(s.n, 0.8, _v); _d.copy(_v).multiplyScalar(rr(2, 5.5)); _d.y += 1.2; const it = fx.debris.spawn(rnd() < 0.5 ? 'plate' : 'plate2', s.pos, _d, { platform: s.platform, size: PLATE.size * k * rr(0.7, 1.5), spin: 22, color: PAINTS[s.o?.robot] ?? ROBOT[ri(0, 3)], life: PLATE.life }); return it; }

/** One-shot effects. */
export const FX = {
  muzzle_kestrel: (fx, s) => flash(fx, s.pos, dirOf(s), { size: 0.17 * s.k, len: 0.42 * s.k, color: HOT, jets: 3, light: 55, spark: 4 }),
  muzzle_anvil: (fx, s) => flash(fx, s.pos, dirOf(s), { size: 0.34 * s.k, len: 0.75 * s.k, color: HOT, jets: 0, stars: 2, smoke: 5, spark: 14, light: 130, lightR: 15 }),
  muzzle_longbow: (fx, s) => { flash(fx, s.pos, dirOf(s), { size: 0.3 * s.k, len: 1.1 * s.k, color: CYAN, emit: 22, jets: 2, smoke: 2, spark: 12, spk: K.cyan, light: 150, lightR: 16 }); const o = glow(fx, T.ring, s.pos, 0.09 * s.k, 5, 0.16, CYAN); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, s.d.x, s.d.y, s.d.z); } glow(fx, T.burst, s.pos, 0.35 * s.k, 12, 0.09, CYAN); },
  muzzle_enemy: (fx, s) => flash(fx, s.pos, dirOf(s), { size: 0.2 * s.k, len: 0.45 * s.k, color: s.color ?? RED, emit: 30, jets: 2, spark: 4, spk: K.enemy, light: 40, lightR: 9 }),
  muzzle_battery: (fx, s) => { flash(fx, s.pos, dirOf(s), { size: 0.75 * s.k, len: 2.3 * s.k, color: HOT, jets: 4, stars: 2, smoke: 6, spark: 14, light: 320, lightR: 22 }); burst(fx, T.smokePuff, 4, s.pos, s.d, 0.3, 3, 9, 2.4 * s.k); },
  muzzle_lance: (fx, s) => { flash(fx, s.pos, dirOf(s), { size: 1.7 * s.k, len: 5 * s.k, color: CYAN, emit: 34, jets: 5, stars: 3, smoke: 0, spark: 40, spk: K.cyan, light: 900, lightR: 40 }); for (let i = 0; i < 3; i++) { _w.copy(s.pos).addScaledVector(s.d, i * 1.6); const o = glow(fx, T.ring, _w, (0.35 + i * 0.12) * s.k, 9 - i * 2, 0.22 + i * 0.06, CYAN); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, s.d.x, s.d.y, s.d.z); } } burst(fx, T.steam, 14, s.pos, s.d, 1.2, 3, 12, 3 * s.k); fx.ctx.cameraRig.shake(0.7, { pos: s.pos, radius: 60 }); },
  muzzle_boss: (fx, s) => { flash(fx, s.pos, dirOf(s), { size: 1.5 * s.k, len: 4.2 * s.k, color: s.color ?? [1, 0.36, 0.1], emit: 30, jets: 4, stars: 2, smoke: 0, spark: 26, spk: K.blast, light: 800, lightR: 38 }); burst(fx, T.smokePuff, 12, s.pos, s.d, 0.4, 4, 16, 5 * s.k); },

  impact_metal: (fx, s) => hitMetal(fx, s, {}),
  // Most of it goes through: sparks fall out below, the ones that come back are few.
  impact_grate: (fx, s) => { hitMetal(fx, s, { n: 6, fine: 4, hot: 1, dust: 0.3, mark: 1.1 }); const f = fx.E.floor; fx.E.floor = -1e4; _w.copy(s.pos).addScaledVector(s.n, -0.12); sparks(fx, K.metal, 9, _w, s.d, 0.22, 4, 14, s.k); sparks(fx, K.fine, 5, _w, DOWN, 0.5, 1, 4, s.k); fx.E.floor = f; },
  impact_armor: (fx, s) => { hitMetal(fx, s, { t: K.armor, n: 16, fine: 4, hot: 3, decal: DECAL.armor, size: 1.25, light: 20, dust: 0.35 }); glow(fx, T.star, s.pos, 0.3 * s.k, 30, 0.07, WHITE_HOT); glance(fx, s, 9); },
  impact_robot: (fx, s) => { hitMetal(fx, s, { n: 12, fine: 5, decal: null, dust: 0, size: 1.1 }); burst(fx, T.oil, 2, s.pos, s.n, 0.5, 1.5, 4, 1.1 * s.k); burst(fx, T.smokePuff, 1, s.pos, s.n, 0.3, 0.6, 1.8, 0.6 * s.k); if (rnd() < 0.55 * s.k) flake(fx, s, s.k); if (rnd() < 0.35) glow(fx, T.burst, s.pos, 0.28 * s.k, 9, 0.07, CYAN); },
  impact_shield: (fx, s) => { hitMetal(fx, s, { t: K.armor, n: 9, fine: 3, decal: null, dust: 0, size: 0.9, glowC: AMBER }); glance(fx, s, 7); const o = glow(fx, T.ring, s.pos, 0.09 * s.k, 7, 0.2, AMBER); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, s.n.x, s.n.y, s.n.z); } },
  impact_glass: (fx, s) => { hitMetal(fx, s, { n: 2, fine: 0, hot: 0, dust: 0, decal: DECAL.glass, cells: 2, size: 0.8, heat: 0, light: 0 }); burst(fx, T.grit, 3, s.pos, s.n, 0.6, 1.5, 4, 0.7 * s.k); burst(fx, T.dustThin, 1, s.pos, s.n, 0.3, 0.5, 1.5, 0.7 * s.k); if (s.stamp) fx.decals.add(DECAL.glass, 2, s.pos, s.n, rr(0.22, 0.34) * s.k, s.platform, {}); },
  impact_salt: (fx, s) => { for (let i = 0; i < 2; i++) { cone(s.n, 0.12, _v); _d.copy(_v).multiplyScalar(rr(2.5, 5)); const o = puff(fx, T.salt, _w.copy(s.pos).addScaledVector(s.n, 0.14 * s.k), _d, s.k * rr(1.1, 1.9)); fx.puffs.axis(o, _v.x, _v.y, _v.z); } burst(fx, T.grit, 4, s.pos, s.n, 0.35, 2.5, 6, 1.2 * s.k); burst(fx, T.dust, 3, s.pos, s.n, 0.4, 1, 3.5, 0.9 * s.k); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.3, 0.42) * s.k, s.platform, { tint: s.platform ? undefined : fx.char > 0.5 ? CHAR : undefined }); },
  // Firebrick does not spark: it bursts into red dust and crumbs and keeps a pale crater.
  impact_brick: (fx, s) => { glow(fx, T.core, s.pos, 0.09 * s.k, 14, 0.04, WHITE_HOT); burst(fx, T.brickDust, 3, s.pos, s.n, 0.35, 1.2, 4, s.k); for (let i = 0; i < 2; i++) { cone(s.n, 0.2, _v); _d.copy(_v).multiplyScalar(rr(2, 4)); const o = puff(fx, T.brickJet, _w.copy(s.pos).addScaledVector(_v, 0.1 * s.k), _d, s.k * rr(0.8, 1.3)); fx.puffs.axis(o, _v.x, _v.y, _v.z); } burst(fx, T.brickBits, 4, s.pos, s.n, 0.6, 2, 5.5, s.k); sparks(fx, K.fine, 2, s.pos, s.n, 0.8, 2, 6, 0.8 * s.k); if (rnd() < 0.5) { cone(s.n, 0.7, _v); _d.copy(_v).multiplyScalar(rr(2, 4)); fx.debris.spawn('lump', s.pos, _d, { platform: s.platform, size: rr(0.06, 0.12) * s.k, spin: 16, color: [0.42, 0.13, 0.06], life: 8 }); } if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.24, 0.34) * s.k, s.platform, { tint: BRICK }); },
  sparks: (fx, s) => { sparks(fx, K.metal, 14 * Math.min(4, s.k), s.pos, s.n, 0.7, 3, 14, 0.8 + 0.2 * s.k); sparks(fx, K.fine, 8 * Math.min(4, s.k), s.pos, s.n, 1, 1, 6); glow(fx, T.rays, s.pos, 0.35 * s.k, 10, 0, WHITE_HOT); glow(fx, T.glow, s.pos, 0.9 * s.k, 1.2, 0.09, HOT); fx.light(s.pos, { color: HOT, peak: 12 * s.k, radius: 6, life: 0.08 }); },

  explosion_small: (fx, s) => explode(fx, s, { R: 1.25 * s.k, balls: 5, smoke: 3, spark: 26, ember: 5, chunks: 3, dust: 7, light: 260, shake: 0.28, shakeR: 16 }),
  explosion_medium: (fx, s) => explode(fx, s, { R: 2.7 * s.k, balls: 9, smoke: 6, spark: 48, ember: 16, chunks: 8, dust: 14, light: 900, shake: 0.55, shakeR: 32, burnFor: 2.5 }),
  explosion_large: (fx, s) => { const R = 5 * s.k; follow(fx, s, R, 4, 0.08, 0.5, 0.42, 0.62); explode(fx, s, { R, balls: 14, smoke: 10, spark: 80, ember: 34, chunks: 14, dust: 20, light: 2600, shake: 0.85, shakeR: 60, burnFor: 4, linger: 3 }); },
  explosion_boss: (fx, s) => { const R = 10 * s.k; follow(fx, s, R, 10, 0.08, 1.9, 0.34, 0.7); explode(fx, s, { R, balls: 22, smoke: 22, spark: 150, ember: 70, chunks: 24, dust: 26, light: 7000, shake: 1, shakeR: 160, linger: 7 }); },
  explosion_grenade: (fx, s) => explode(fx, s, { R: 1.9 * s.k, balls: 6, smoke: 5, spark: 60, ember: 8, chunks: 0, dust: 14, light: 620, shake: 0.5, shakeR: 24, flashK: 1.25 }),
  explosion_barrel: (fx, s) => explode(fx, s, { R: 3.1 * s.k, balls: 13, smoke: 8, spark: 40, ember: 26, chunks: 6, dust: 12, light: 1300, shake: 0.6, shakeR: 34, burnFor: 5, black: 0.6, linger: 2.5 }),

  smoke_puff: (fx, s) => burst(fx, T.smokePuff, 5, s.pos, s.n, 0.8, 0.5, 2.2, 1.8 * s.k, 0.15 * s.k),
  steam_burst: (fx, s) => { const u = T.jetCard.size * 2 * s.k * 0.9; for (let i = 0; i < 2; i++) { const o = puff(fx, T.jetCard, _w.copy(s.pos).addScaledVector(s.d, u), ZERO, s.k * rr(0.8, 1)); fx.puffs.axis(o, s.d.x, s.d.y, s.d.z); } burst(fx, T.steam, 14, s.pos, s.d, 0.3, 5, 13, 1.8 * s.k, 0.1 * s.k); },
  dust_puff: (fx, s) => burst(fx, T.dust, 3, s.pos, s.n, 0.7, 0.4, 1.8, 0.8 * s.k, 0.12 * s.k),
  dust_land: (fx, s) => { const m = fx.count(9); for (let i = 0; i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a), rr(0.03, 0.2), Math.sin(a)).multiplyScalar(rr(1.6, 3.4) * Math.sqrt(s.k)); _w.copy(s.pos).addScaledVector(_d, 0.05); _w.y += 0.06; puff(fx, T.dust, _w, _d, 0.75 * s.k); } },
  salt_spray: (fx, s) => { for (let i = 0; i < fx.count(5); i++) { cone(s.n, 0.35, _v); _d.copy(_v).multiplyScalar(rr(3, 7)); const o = puff(fx, T.salt, _w.copy(s.pos).addScaledVector(_v, 0.3 * s.k), _d, 2.4 * s.k * rr(0.7, 1.3)); fx.puffs.axis(o, _v.x, _v.y, _v.z); } burst(fx, T.grit, 6, s.pos, s.n, 0.5, 3, 8, 1.6 * s.k); burst(fx, T.dust, 8, s.pos, s.n, 0.6, 1.5, 6, 2.2 * s.k, 0.3 * s.k); },
  casing_kestrel: (fx, s) => fx.eject('brass', s, 1), casing_anvil: (fx, s) => fx.eject('hull', s, 0.85), /** Six at once when the cylinder is emptied: {count}. */ casing_notice: (fx, s) => { for (let i = 0, n = s.o?.count ?? 1; i < n; i++) fx.eject('slug', s, 0.35); }, casing_battery: (fx, s) => fx.eject('case40', s, 1.25),
  debris_metal: (fx, s) => { for (let i = 0, m = fx.count(7); i < m; i++) { cone(s.n, 0.8, _v); _d.copy(_v).multiplyScalar(rr(3, 9)); fx.debris.spawn(CHUNKS[ri(0, 3)], s.pos, _d, { platform: s.platform, size: rr(0.2, 0.55) * s.k, color: s.color ?? PAINT[ri(0, PAINT.length - 1)] }); } sparks(fx, K.fine, 12, s.pos, s.n, 1, 2, 9); burst(fx, T.smokePuff, 3, s.pos, s.n, 0.8, 0.5, 2.5, 1.6 * s.k); },
  debris_robot: (fx, s) => { for (let i = 0, m = fx.count(8); i < m; i++) { cone(s.n, 1, _v); _d.copy(_v).multiplyScalar(rr(2.5, 7.5)); _d.y += 1.5; const it = fx.debris.spawn(CHUNKS[ri(0, 3)], s.pos, _d, { platform: s.platform, size: rr(0.14, 0.4) * s.k, color: s.color ?? ROBOT[ri(0, 3)] }); if (i === 0) fx.smokeBehind(it, 0.7); } burst(fx, T.oil, 4, s.pos, s.n, 1, 2, 5, 1.8 * s.k); },
  shockwave: (fx, s) => { const R = s.o?.radius ?? 6 * s.k; const o = glow(fx, T.ring, _w.copy(s.pos).addScaledVector(s.n, 0.15), R / 6, 3, 0.42, s.color ?? [1, 0.85, 0.65]); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, s.n.x, s.n.y, s.n.z); } const m = Math.abs(s.n.y) > 0.6 ? fx.count(18) : 0; for (let i = 0; i < m; i++) { const a = ((i + rnd()) / m) * 6.283; perp(s.n, _r); _u.crossVectors(s.n, _r); _d.copy(_r).multiplyScalar(Math.cos(a)).addScaledVector(_u, Math.sin(a)).addScaledVector(s.n, rr(0.04, 0.16)).multiplyScalar(R * rr(1.8, 3)); _w.copy(s.pos).addScaledVector(_d, 0.04); puff(fx, T.dust, _w, _d, 0.8 + R * 0.16); } },
  /** World part of a player's dash or leap. */
  dash: (fx, s) => { burst(fx, T.dust, 4, s.pos, _w.copy(s.d).negate(), 0.6, 1, 3.5, 0.9 * s.k); },
};

/** Bow wave: the engine's blade throws a curling sheet of salt up and out. */
function plough(fx, e, dt, sp, gs, load, side, w) {
  const k = e.k, near = fx.ctx.camera.position.distanceTo(e.pos) < 160, go = (t, s, out, up, back) => { between(e, _w); _w.x += rr(-0.5, 0.5) * k; _w.y = Math.max(0.25, _w.y + rr(-0.2, 0.3)); _w.z += rr(0, sp * dt); _d.set(side * out, up, sp * back); const o = puff(fx, t, _w, _d, s * k); if (o >= 0) fx.puffs.d[o + O.WIND] = w; return o; };
  for (let n = every(e, dt, (gs / 1.5) * fx.q * load * (near ? 1.6 : 1)); n > 0; n--) go(T.kick, 1.15, rr(3, 9), rr(2.5, 6.5), rr(0.25, 0.6));
  e.acc2 += dt * (gs / 4) * fx.q * load; while (e.acc2 > 1) { e.acc2 -= 1; go(T.plume, 0.9, rr(3, 7), rr(2, 5.5), rr(0.3, 0.65)); }
  if (near) { e.acc3 += dt * 12 * fx.q; while (e.acc3 > 1) { e.acc3 -= 1; const out = rr(4, 9), up = rr(4, 8), o = go(T.salt, rr(4, 7), out, up, rr(0.15, 0.4)); const l = Math.hypot(out, up, 6); fx.puffs.axis(o, (side * out) / l, up / l, 6 / l); } }
}

// ── continuous effects: setup(fx, e) may run once, tick(fx, e, dt) every frame until stopped
export const every = (e, dt, rate) => { e.acc += rate * dt; let n = Math.floor(e.acc); e.acc -= n; return Math.min(n, 12); };
/** Point between the last and the current emitter position, so fast sources leave no gaps. */
export const between = (e, out) => out.lerpVectors(e.pos, e.prev, rnd());
export const LOOP = {
  smoke_column: {
    // Thin exhausts are one ribbon drawn out by the wind; separate sprites would show gaps. Big ones are sprites.
    setup(fx, e) { if (e.k < 0.75) e.trail = fx.trails.open(e.pos, { life: 1.5, step: 0.3 + 0.35 * e.k, w0: 0.13 * e.k, w1: 1.35 * e.k, color: e.color ?? [0.13, 0.125, 0.12], alpha: 0.62, sun: fx.E.sun, wind: 0.75, rise: 0.8 }); },
    tick(fx, e, dt) {
      const k = e.k, R = Math.sqrt(k); if (e.trail) { fx.trails.feed(e.trail, e.pos, dt, 24, rr(-0.2, 0.2), rr(1.7, 2.5) * (0.6 + 0.6 * k), rr(-0.2, 0.2)); e.trail.sun = fx.E.sun; }
      for (let n = every(e, dt, (e.trail ? 3 : 12 / Math.sqrt(Math.max(0.6, k))) * fx.q * e.lod); n > 0; n--) { between(e, _w); disc(UP, _v).multiplyScalar(0.18 * k * rnd()); _w.add(_v); _d.set(_v.x * 1.5, rr(1.6, 2.8) * R, _v.z * 1.5); const o = puff(fx, T.column, _w, _d, k); if (o >= 0 && e.color) fx.tint(o, e.color); }
    }, end(fx, e) { fx.trails.close(e.trail); e.trail = null; } },
  smoke_trail: { setup(fx, e) { e.trail = fx.trails.open(e.pos, { life: 1.6, step: 0.35 + 0.2 * e.k, w0: 0.09 * e.k, w1: 0.55 * e.k, color: e.color ?? GREY, alpha: 0.75, hot: 0, sun: fx.E.sun }); }, tick(fx, e, dt) { fx.trails.move(e.trail, e.pos); for (let n = every(e, dt, 9 * fx.q * e.lod); n > 0; n--) { between(e, _w); _d.set(rr(-0.4, 0.4), rr(0, 0.7), rr(-0.4, 0.4)); puff(fx, T.smokePuff, _w, _d, 1.1 * e.k); } }, end(fx, e) { fx.trails.close(e.trail); e.trail = null; } },
  fire: { tick(fx, e, dt) {
    const k = e.k; _u.set(rr(-0.07, 0.07), 1, fx.wind.z * 0.026).normalize(); // cards anchored at the base, leaning with the wind
    for (let n = every(e, dt, 3.4 * e.lod); n > 0; n--) { const h = k * rr(0.75, 1.2); disc(UP, _v).multiplyScalar(0.2 * k * Math.sqrt(rnd())); _w.copy(e.pos).add(_v).addScaledVector(_u, 0.5 * h - 0.06 * k); const o = puff(fx, T.flame, _w, ZERO, h); fx.puffs.axis(o, _u.x, _u.y, _u.z); }
    e.acc2 = (e.acc2 ?? 0) + dt * 8 * fx.q * e.lod; while (e.acc2 > 1) { e.acc2 -= 1; _w.copy(e.pos).addScaledVector(_u, rr(0.75, 1.1) * k); _d.set(rr(-0.3, 0.3), rr(2, 3.2), rr(-0.3, 0.3)).multiplyScalar(Math.sqrt(k)); puff(fx, T.fireSmoke, _w, _d, k); } if (rnd() < dt * 7 * e.lod) sparks(fx, K.ember, 1, _w.copy(e.pos).setY(e.pos.y + 0.3 * k), UP, 0.3, 1.5, 3.5);
    if (e.light && !fx.lights.owns(e.light, e.lightId)) { e.light = null; e.lightT = e.t + 0.5; } if (!e.light && k > 0.6 && e.t >= (e.lightT ?? 0)) { e.lightT = e.t + 0.5; e.light = fx.light(_w.copy(e.pos).setY(e.pos.y + 0.6 * k), { color: [1, 0.45, 0.14], peak: 16 * k, radius: 5 + 3 * k, hold: true, flick: 0.55, platform: e.platform }); e.lightId = e.light?.id; } }, end(fx, e) { fx.lights.release(e.light, e.lightId); e.light = null; } },
  steam_jet: { tick(fx, e, dt) {
    const k = e.k, sq = Math.sqrt(k); _u.copy(e.dir); _u.z += fx.wind.z * 0.008; _u.normalize(); // the column itself: looping cards anchored at the nozzle, building up in the first moments
    const up = Math.min(1, 0.25 + e.t / 0.22); for (let n = every(e, dt, 7 * e.lod); n > 0; n--) { const h = k * up * rr(0.92, 1.08); _w.copy(e.pos).addScaledVector(_u, T.jetCard.size * 2 * h - 0.03 * k); const o = puff(fx, T.jetCard, _w, ZERO, h); fx.puffs.axis(o, _u.x, _u.y, _u.z); }
    e.acc2 += dt * 15 * fx.q * e.lod; while (e.acc2 > 1) { e.acc2 -= 1; if (e.t < 0.08) continue; cone(_u, 0.08, _v); _d.copy(_v).multiplyScalar(rr(4.5, 7.5) * sq); _w.copy(e.pos).addScaledVector(_v, rr(1.5, 2.6) * k * up); puff(fx, T.steamFree, _w, _d, k); } // what tears off the top and blows away
  } },
  spark_shower: { tick(fx, e, dt) { const k = e.k; for (let n = every(e, dt, 70 * fx.q * k * e.lod); n > 0; n--) sparks(fx, rnd() < 0.5 ? K.metal : K.fine, 1, e.pos, e.dir, 0.3, 3, 11, 1); if (rnd() < dt * 24) { glow(fx, T.rays, e.pos, 0.3 * k * rr(0.6, 1.2), 9, 0, WHITE_HOT); glow(fx, T.glow, e.pos, 0.9 * k, 1.3, 0.08, HOT); } if (rnd() < dt * 12) fx.light(e.pos, { color: HOT, peak: 10 * k, radius: 6, life: 0.09 }); } },
  dust_plume: { tick(fx, e, dt) {
    const k = e.k, gs = fx.groundSpeed(e); if (gs < 1) return; const sp = fx.ctx.convoy.speed, cam = fx.ctx.camera.position.distanceTo(e.pos), far = cam > 110 ? 0.6 : 1, w = fx.still ? 0.8 : (sp / Math.max(4, Math.abs(fx.wind.z))) * 0.96, load = fx.plumeLoad * e.rate * e.share * (1 - 0.35 * fx.char); const side = e.pos.x >= (e.platform ?? e.vehicle?.platform)?.position.x ? 1 : -1, R = Math.sqrt(k);
    if (/plough/i.test(e.node?.name ?? '')) return plough(fx, e, dt, sp, gs, load, side, w);
    const wake = e.vehicle?.isCar && !e.vehicle.severed && e.pos.z > fx.stern - 24; // the last car drags the whole convoy's dust behind it
    const throwUp = (t, s, up, out, back) => { between(e, _w); _w.x += rr(-0.4, 0.4) * k; _w.y = Math.max(_w.y, 0.3 * k); _w.z += rr(0, sp * dt); _d.set(side * out * R, up * R, sp * back); const o = puff(fx, t, _w, _d, s * k); if (o >= 0) fx.puffs.d[o + O.WIND] = w; return o; };
    if (cam < 70) for (let n = every(e, dt, (gs / 2.2) * fx.q * load / R); n > 0; n--) throwUp(T.kick, 1, rr(1.2, 4.6), rr(0.2, 2.6), rr(0.3, 0.75));
    e.acc2 += dt * (gs / 3.4) * fx.q * load / R; while (e.acc2 > 1) { e.acc2 -= 1; throwUp(T.plume, 1 / Math.sqrt(far), rr(1.6, 5.2), rr(0.4, 3.4), rr(0.3, 0.7)); }
    e.acc3 += dt * (gs / 28) * fx.q * load / R; while (e.acc3 > 1) { e.acc3 -= 1; const o = throwUp(T.veil, 1 / R, rr(0.9, 2.4), rr(1, 3.5), rr(0.5, 0.85)); if (o >= 0) fx.puffs.d[o + 1] += 0.8; }
    if (wake) { e.acc4 = (e.acc4 ?? rnd()) + dt * (gs / 9) * fx.q * e.rate; while (e.acc4 > 1) { e.acc4 -= 1; const o = throwUp(rnd() < 0.62 ? T.wake : T.veil, 1, rr(1.8, 5), rr(-4.5, 1.6), rr(0.55, 0.9)); if (o >= 0) { fx.puffs.d[o + 2] = Math.max(e.pos.z, fx.stern) + rr(0, 3); fx.puffs.d[o + 1] = rr(0.8, 2.6); } } }
    if (cam < 26 && rnd() < dt * 10 * fx.q) { const o = throwUp(T.salt, 3.2, rr(2, 5), rr(0.2, 1.5), rr(0.4, 0.8)); fx.puffs.axis(o, side * 0.35, 0.8, 0.5); }
  } },
};
export { HOT, CYAN };
