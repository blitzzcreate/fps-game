// Part two: fire, slag, mortars, menders and the black plain. Templates, recipes (same signatures as effects.js) and the ground's change of colour.
import { Vector3 } from 'three';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, GRIT, K, LOOP, SALT, SPRAY, T, burst, explode, glow, puff, sparks, tongue, flash, every, between, HOT } from './effects.js';
import { CHUNKS } from './debris.js';
import { DECAL } from './marks.js';
import { cone, disc, perp, ri, rnd, rr } from './util.js';

const UP = new Vector3(0, 1, 0), ZERO = new Vector3(), _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _u = new Vector3(), _s = new Vector3(), _p = new Vector3();
const FIRE = [1, 0.42, 0.1], CORE = [1, 0.6, 0.2], SLAG = [1, 0.4, 0.07], GREEN = [0.34, 1, 0.16], ASH = [0.066, 0.061, 0.06], SOOT = [0.055, 0.05, 0.047];

// ── particles
Object.assign(T, {
  // The jet: burning fuel thrown out in clots that swell, slow down and curl upwards; cards that lick along the axis; a hard bright root.
  squirt: { sheet: S.blast, size: 0.15, grow: [6, 8], ease: 1.3, life: [0.42, 0.62], alpha: 0.9, in: 0.1, out: 0.42, outPow: 1.1, tint: SOOT, vary: 0.25, emit: [5, 7], cool: 0.9, heat: [1.12, 1.3], heatCool: 0.75, erode: -1.7, drag: 2.0, rise: 5, wind: 0.35, turb: 2.4, spin: 2.2, soft: 0.5, frame0: [3, 8], frames: 13, floor: true },
  /** Curling tongues at the far end, where the fuel runs out. */
  lickFlame: { sheet: S.fire, size: [0.42, 0.6], grow: [1.4, 1.8], life: [0.3, 0.48], alpha: 0.85, in: 0.25, out: 0.45, tint: SOOT, emit: 6.5, heat: [0.95, 1.15], drag: 1.6, rise: 3, wind: 0.3, frame0: [0, 63], frames: 24, mode: 1, aspect: 1.7, soft: 0.4, floor: false },
  /** The cone between the nozzle and the billows. */
  jetCone: { sheet: S.glow, cell: C.lick, cells: 4, size: 1, grow: 1.06, life: [0.05, 0.1], alpha: 0, emit: 1.7, drag: 0, wind: 0, floor: false, soft: 0.3, in: 0.2, out: 0.3, mode: 1, aspect: 3, ride: 1 },
  jetRoot: { sheet: S.glow, cell: C.tongue, cells: 4, size: 0.12, grow: 1.15, life: [0.035, 0.06], alpha: 0, emit: 11, drag: 0, wind: 0, floor: false, soft: 0.05, out: 0.3, mode: 1, aspect: 5, ride: 1, pop: 0.2 },
  jetSmoke: { sheet: S.smoke, size: [0.45, 0.65], grow: [2.6, 3.4], ease: 1.8, life: [0.9, 1.5], alpha: 0.42, in: 0.2, out: 0.3, outPow: 1.4, tint: SOOT, vary: 0.25, drag: 1.7, rise: 2.6, wind: 0.8, turb: 1.5, erode: 0.8, spin: 0.6, soft: 0.8, framePow: 0.85, floor: false },
  /** A ball of burning fuel: stays alight three times as long as `blast` and climbs instead of blowing away. */
  fuelBall: { sheet: S.blast, size: [0.42, 0.62], grow: [1.8, 2.5], ease: 2.4, life: [0.95, 1.5], alpha: 1, out: 0.5, outPow: 1.2, tint: SOOT, vary: 0.25, emit: 10, cool: 0.55, heat: [1.08, 1.25], heatCool: 0.3, drag: 3.4, rise: 4.2, wind: 0.2, turb: 1.2, erode: -1, spin: 0.35, soft: 0.5, frames: 29, framePow: 0.8 },
  /** Low flames of burning fuel on a floor: wider and shorter than `flame`. */
  groundFlame: { sheet: S.fire, size: [0.34, 0.5], grow: [0.9, 1.15], life: [0.6, 1.05], alpha: 0.85, in: 0.25, out: 0.55, tint: SOOT, emit: 6, heat: [0.88, 1.08], drag: 0, wind: 0, frame0: [0, 63], frames: 40, mode: 1, aspect: [1.25, 1.75], soft: 0.4, floor: false, ride: 1 },
  /** Scale and dross boiling off hot slag: brown-grey, thin. */
  fume: { sheet: S.smoke, size: [0.3, 0.45], grow: [2.8, 3.8], ease: 1.8, life: [0.8, 1.5], alpha: 0.26, in: 0.12, out: 0.2, outPow: 1.4, tint: [0.3, 0.26, 0.23], vary: 0.15, drag: 2, rise: 2, wind: 0.8, turb: 1.5, erode: 0.85, spin: 0.7, soft: 0.8, frame0: [6, 16], frames: 46, floor: false },
  /** Slag thrown up in one piece: a crown and flying drops. */
  crown: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.3, 0.45], grow: [1.7, 2.3], ease: 3, life: [0.26, 0.46], alpha: 0.9, out: 0.3, tint: [0.5, 0.13, 0.014], emit: 13, drag: 2, rise: -7, wind: 0.1, mode: 1, aspect: 1.2, floor: false, soft: 0.3 },
  gobs: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.14, 0.24], grow: [1.8, 2.6], life: [0.3, 0.55], alpha: 0.9, out: 0.4, tint: [0.5, 0.12, 0.012], emit: 12, drag: 1.2, rise: -10, wind: 0.1, floor: false, soft: 0.2 },
  flake: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.05, 0.11], grow: 1, life: [4, 7], alpha: 0.75, in: 0.15, out: 0.7, tint: [0.3, 0.29, 0.29], drag: 1.6, rise: -0.7, wind: 0.8, turb: 2.4, spin: 1.5, soft: 0.4, floor: false, low: 1 },
  haze: { sheet: S.haze, size: [0.5, 0.75], grow: [1.5, 1.9], life: [0.7, 1.1], alpha: 1, in: 0.3, out: 0.4, emit: 0.07, drag: 1, rise: 1.4, wind: 0.5, rot: 0, soft: 0.6, floor: false, pop: -40, low: 1 },
  greenMote: { sheet: S.glow, cell: C.core, size: [0.07, 0.13], grow: 0.4, life: [0.35, 0.7], alpha: 0, tint: GREEN, emit: 7, drag: 2.5, rise: 1.2, wind: 0.1, turb: 1.5, floor: false, soft: 0.2, out: 0.3, pop: 0.3 },
});
Object.assign(K, {
  molten: { life: [0.5, 1.25], color: [15, 5.4, 0.8], power: [0.6, 1.3], width: [0.014, 0.034], drag: 0.7, gravity: 15, bounce: 0.3 },
  fuel: { life: [0.45, 0.9], color: [13, 5, 0.9], power: [0.5, 1.2], width: [0.012, 0.026], drag: 0.9, gravity: 11, bounce: 0.12 },
  /** Flakes of red-hot scale knocked off an ingot: they skid far and die dull. */
  scale: { life: [0.5, 1.1], color: [14, 4.4, 0.7], power: [0.5, 1.3], width: [0.012, 0.03], drag: 1.5, gravity: 16, bounce: 0.3 },
  drift: { life: [2.2, 5.5], color: [9, 2.9, 0.5], power: [0.35, 1.5], width: [0.008, 0.017], drag: 0.8, gravity: -0.35, bounce: 0 },
  green: { life: [0.2, 0.55], color: [4.4, 14, 2.2], power: [0.5, 1.4], width: 0.008, drag: 2, gravity: 9, bounce: 0.4 },
});

// ── the ground under everything
const LIGHT = { salt: [0.86, 0.81, 0.74], spray: [0.95, 0.91, 0.85], grit: [0.95, 0.91, 0.85] }, DARK = { salt: ASH, spray: [0.075, 0.072, 0.075], grit: [0.04, 0.038, 0.04] }, /** Ballast: grey dust with a little rust in it, darker stones. */ YARD = { salt: [0.215, 0.19, 0.165], spray: [0.25, 0.23, 0.208], grit: [0.16, 0.147, 0.135] }, /** Indoors: what has settled on the cornices of Head Office since it was built. */ HALL = { salt: [0.44, 0.41, 0.365], spray: [0.52, 0.49, 0.44], grit: [0.42, 0.395, 0.355] }, /** Rock salt underground: white, a little pink. */ PIT = { salt: [0.78, 0.75, 0.71], spray: [0.84, 0.81, 0.77], grit: [0.8, 0.76, 0.72] };
/** Smoke of explosions: blacker at night, where the long exposure would turn it milky. */
const BLACK = { smoke: [...T.smokeBig.tint], blast: [...T.blast.tint], pop: [...T.pop.tint] };
const mix3 = (n, i, k, y, h, p) => { let g = LIGHT[n][i] + (DARK[n][i] - LIGHT[n][i]) * k; g += (YARD[n][i] - g) * y; g += (HALL[n][i] - g) * h; return g + (PIT[n][i] - g) * p; };
/** k: 0 = white salt, 1 = black grit and grey ash; y: 1 = the grey ballast of the yard; h: 1 = the dust of the halls; p: 1 = the pit. The templates share these colour arrays, so writing them once recolours every effect. */
export function tintGround(k, y = 0, h = 0, p = 0) { for (let i = 0; i < 3; i++) { SALT[i] = mix3('salt', i, k, y, h, p); SPRAY[i] = mix3('spray', i, k, y, h, p); GRIT[i] = mix3('grit', i, k, y, h, p); const q = 1 - 0.5 * k; T.smokeBig.tint[i] = BLACK.smoke[i] * q; T.blast.tint[i] = BLACK.blast[i] * q; T.pop.tint[i] = BLACK.pop[i] * q; } }

/** A light that belongs to an emitter for as long as nothing stronger needs the slot. Asks again twice a second. */
const _lo = { color: FIRE, peak: 10, radius: 6, hold: true, flick: 0.4, platform: null };
export function keepLight(fx, e, p, color, peak, radius, flick) {
  if (e.light && !fx.lights.owns(e.light, e.lightId)) e.light = null; if (e.light) { fx.lights.move(e.light, e.lightId, p); e.light.peak = peak; return; }
  if (e.t < (e.lightT ?? 0)) return; e.lightT = e.t + 0.5; for (const s of fx.lights.slots) if (s.on && s.hold && s.l.position.distanceToSquared(p) < 9) return; /* one lamp per blaze */ _lo.color = color; _lo.peak = peak; _lo.radius = radius; _lo.flick = flick; e.light = fx.light(p, _lo); e.lightId = e.light?.id;
}
export const dropLight = (fx, e, t) => { fx.lights.release(e.light, e.lightId, t); e.light = null; };
/** Hot air over p. Costs a scene lookup per pixel, so only a few and only near. */
const haze = (fx, p, v, k, strength = 0.07) => { if (!fx.canHaze || fx.ctx.camera.position.distanceToSquared(p) > 900) return; const o = puff(fx, T.haze, p, v, k); if (o >= 0) fx.puffs.d[o + O.EMIT] = strength; };
const crown = (fx, p, n, k, v0, v1) => { cone(n, 0.1, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); const s = k * rr(0.8, 1.25), o = puff(fx, T.crown, _w.copy(p).addScaledVector(_v, 0.3 * s), _d, s); fx.puffs.axis(o, _v.x, _v.y, _v.z); };

/** Random points on the things that burn, left in _w. The bar of a flame curtain and the axis of a trough are expected in _s. */
const onJet = (e, bar, d) => { _w.copy(e.pos).addScaledVector(e.dir, d); if (bar) _w.addScaledVector(_s, (rnd() - 0.5) * bar); return _w; };
const onPatch = (e, R) => { disc(UP, _v).multiplyScalar(R * 0.88 * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); if (e.H) _w.addScaledVector(e.dir, rr(-e.H, e.H)); return 1 - _v.lengthSq() / (R * R); };
const onTrough = (e, hw, hl) => { const x = rr(-hw, hw) * 0.92, z = rr(-hl, hl) * 0.95; return _w.set(e.pos.x + _s.x * z + _s.z * x, e.pos.y, e.pos.z + _s.z * z - _s.x * x); };

/** What a stream of slag does where it lands, for a slice of time. */
function pourSplash(fx, p, k, dt, e) {
  e.acc += dt * 85 * fx.q * k; while (e.acc > 1) { e.acc -= 1; sparks(fx, K.molten, 1, p, UP, rnd() < 0.3 ? 0.35 : 0.85, 3.5, 9.5 * Math.sqrt(k)); }
  e.acc2 += dt * 13 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; if (rnd() < 0.6) crown(fx, p, UP, k * rr(0.7, 1.1), 1, 3); else { disc(UP, _v).multiplyScalar(rr(1, 3)); _v.y = rr(2, 4); puff(fx, T.gobs, p, _v, k); } }
  e.acc3 += dt * 11 * fx.q; while (e.acc3 > 1) { e.acc3 -= 1; disc(UP, _v); _w.copy(p).addScaledVector(_v, 0.35 * k * rnd()); _d.copy(_v).multiplyScalar(rr(0.4, 1.6)); _d.y = rr(1.5, 3); puff(fx, rnd() < 0.4 ? T.fireSmoke : T.fume, _w, _d, 0.8 * k); if (rnd() < 0.5) haze(fx, _w, _d, 1.6 * k, 0.12); }
  if (rnd() < dt * 26) { glow(fx, T.glow, _w.copy(p).setY(p.y + 0.12), 1.5 * k * rr(0.8, 1.2), 0.75, 0.09, SLAG); glow(fx, T.rays, _w, 0.4 * k * rr(0.7, 1.2), 5, 0, SLAG); }
}

Object.assign(FX, {
  muzzle_thumper: (fx, s) => {
    const k = s.k; flash(fx, s.pos, s.d, { size: 0.6 * k, len: 1.35 * k, color: s.color ?? [1, 0.36, 0.09], emit: 24, jets: 0, stars: 2, smoke: 0, spark: 22, light: 260, lightR: 17, spk: K.blast });
    burst(fx, T.smokePuff, 7, s.pos, s.d, 0.18, 4, 11, 2.6 * k); const o = glow(fx, T.ring, _w.copy(s.pos).addScaledVector(s.d, 0.25), 0.13 * k, 3.2, 0.22, FIRE); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, s.d.x, s.d.y, s.d.z); }
    if (fx.E.floor > -1e3 && s.pos.y - fx.E.floor < 3) { _p.set(s.pos.x, fx.E.floor + 0.08, s.pos.z); for (let i = 0, m = fx.count(12); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a), rr(0.03, 0.12), Math.sin(a)).multiplyScalar(rr(4, 7.5) * Math.sqrt(k)); puff(fx, T.dust, _w.copy(_p).addScaledVector(_d, 0.07), _d, 0.9 * k); } } // the baseplate kicks the dust off the deck
  },
  /** A fuel tank: a rolling ball that climbs and keeps burning, fuel raining out of it, fire left where it lands. R is 3.4 m at scale 1. */
  explosion_tank: (fx, s) => {
    const R = 3.4 * s.k, c = s.pos.clone(); explode(fx, s, { R, balls: 7, smoke: 2, spark: 34, ember: 46, chunks: 7, dust: 10, light: 1500, shake: 0.6, shakeR: 34, burnFor: 0, ball: T.fuelBall, color: FIRE, linger: 2.6 }); fx.E.slow = 1.3;
    for (let i = 0, m = fx.count(13); i < m; i++) { disc(UP, _v).multiplyScalar(R * 0.42 * Math.sqrt(rnd())); _w.copy(c).add(_v); _w.y += R * rr(0.1, 0.5); _d.copy(_v).multiplyScalar(1.1); _d.y = R * rr(0.9, 1.9); const o = puff(fx, T.fuelBall, _w, _d, R * rr(0.62, 0.95)); if (o >= 0) fx.puffs.d[o + O.AGE] = -rr(0.04, 0.6); }
    fx.E.slow = 1; sparks(fx, K.fuel, 60, c, UP, 1.15, R * 1.2, R * 3.6, 1.5);
    if (fx.E.ground) for (let i = 0; i < 4; i++) { disc(UP, _v).multiplyScalar(i ? R * rr(0.45, 0.85) : 0); _w.copy(c).add(_v); if (fx.E.edge < _v.length()) continue; _w.y = fx.E.floor + 0.02; fx.start('fire_patch', { pos: _w.clone(), platform: fx.E.ground, radius: i ? rr(0.45, 0.8) * s.k : 1.3 * s.k, life: rr(2.6, 4.2) }); }
  },
  molten_splash: (fx, s) => {
    const k = s.k; for (let i = 0, m = fx.count(4); i < m; i++) crown(fx, s.pos, s.n, 1.5 * k, 1.5, 4); burst(fx, T.gobs, 6, s.pos, s.n, 0.7, 2.5, 6.5, 1.5 * k); sparks(fx, K.molten, 46 * Math.min(2.5, k), s.pos, s.n, 0.8, 3, 11 * Math.sqrt(k), 1.1); sparks(fx, K.drift, 6, s.pos, s.n, 1, 1, 3);
    glow(fx, T.glow, _w.copy(s.pos).addScaledVector(s.n, 0.2), 1.8 * k, 0.8, 0.2, SLAG); glow(fx, T.rays, _w, 0.8 * k, 5, 0, SLAG); burst(fx, T.fireSmoke, 3, s.pos, s.n, 0.6, 1, 2.6, 1.1 * k); burst(fx, T.fume, 3, s.pos, s.n, 0.7, 1, 3, 1.1 * k);
    fx.light(_w.copy(s.pos).addScaledVector(s.n, 0.6), { color: FIRE, peak: 75 * k, radius: 11, life: 0.4 }); if (fx.E.floor > -1e3 && fx.E.near && !fx.inSlag(fx.E.ground, s.pos)) fx.pool(_w.set(s.pos.x, fx.E.floor, s.pos.z), fx.E.ground, 0, Math.min(0.75 * k, Math.max(0.3, fx.E.edge)), s.o?.life ?? 5, 0.12);
  },
  /** A round going into a trough of slag. */
  impact_slag: (fx, s) => { crown(fx, s.pos, UP, 0.8 * s.k, 1.5, 3.5); crown(fx, s.pos, UP, 0.5 * s.k, 3, 5); burst(fx, T.gobs, 3, s.pos, UP, 0.6, 2, 5, 0.9 * s.k); sparks(fx, K.molten, 18 * s.k, s.pos, UP, 0.55, 2.5, 8, 0.8); glow(fx, T.glow, _w.copy(s.pos).setY(s.pos.y + 0.1), 0.8 * s.k, 1.1, 0.12, SLAG); burst(fx, T.steam, 2, s.pos, UP, 0.4, 0.8, 2.2, 1.1 * s.k); fx.light(_w, { color: FIRE, peak: 16 * s.k, radius: 5, life: 0.12 }); },
  /** Ingots dropped by the magnet: the deck jumps, dust shoots out flat, hot corners spit. */
  magnet_drop_dust: (fx, s) => {
    const k = s.k; for (let i = 0, m = fx.count(24); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a), rr(0.02, 0.16), Math.sin(a)); _w.copy(s.pos).addScaledVector(_d, 0.8 * k); _w.y = s.pos.y + 0.1; _d.multiplyScalar(rr(5, 11) * Math.sqrt(k)); puff(fx, T.dust, _w, _d, rr(1.1, 1.7) * k); }
    burst(fx, T.smokePuff, 6, s.pos, UP, 0.9, 1, 3.5, 3 * k, 0.8 * k); burst(fx, T.grit, 6, s.pos, UP, 0.9, 3, 7, 1.4 * k); for (let i = 0, m = fx.count(8); i < m; i++) { const a = rnd() * 6.283; _d.set(Math.cos(a), 0.12, Math.sin(a)).normalize(); _w.copy(s.pos).addScaledVector(_d, 0.9 * k); _w.y = s.pos.y + 0.06; sparks(fx, rnd() < 0.5 ? K.metal : K.scale, 6, _w, _d, 0.16, 5, 15, 1.2); }
    const o = glow(fx, T.ring, _w.copy(s.pos).setY(s.pos.y + 0.1), 0.6 * k, 0.8, 0.2, FIRE); if (o >= 0) fx.puffs.d[o + O.MODE] = 2; fx.light(_w.setY(s.pos.y + 0.7), { color: HOT, peak: 90 * k, radius: 10, life: 0.12 });
  },
  /** The hammer lands on hot iron: light squeezed out from under it, a flat ring of scale, sparks that skid down the deck. pos: middle of the anvil. */
  press_slam: (fx, s) => {
    const k = s.k, hw = (s.o?.width ?? 5.2) / 2, hl = (s.o?.length ?? 2.6) / 2;
    for (let i = 0, m = fx.count(26); i < m; i++) { const a = ((i + rnd()) / m) * 6.283, ca = Math.cos(a), sa = Math.sin(a), q = Math.min(hw / Math.max(1e-3, Math.abs(ca)), hl / Math.max(1e-3, Math.abs(sa))); _w.set(s.pos.x + ca * q, s.pos.y + 0.1, s.pos.z + sa * q); _d.set(ca, rr(0.05, 0.3), sa).normalize(); sparks(fx, rnd() < 0.65 ? K.scale : K.metal, 8, _w, _d, 0.05, 7 * k, 19 * k, 1.15); if (i % 2) { _u.set(ca, 0.06, sa).multiplyScalar(rr(4, 9) * k); puff(fx, T.dust, _w, _u, rr(0.8, 1.3) * k); } if (i % 4 === 0) glow(fx, T.rays, _w, rr(0.4, 0.8) * k, 6, 0, SLAG); }
    for (let i = 0; i < 4; i++) { _w.set(s.pos.x + (i % 2 ? 1 : -1) * hw * 0.5, s.pos.y + 0.12, s.pos.z + (i < 2 ? hl : -hl)); glow(fx, T.glow, _w, 1.9 * k, 1.1, 0.14, SLAG); } sparks(fx, K.drift, 14, s.pos, UP, 1, 1.5, 4.5);
    burst(fx, T.fireSmoke, 5, s.pos, UP, 1, 1, 3, 1.4 * k, hl); fx.light(_w.copy(s.pos).setY(s.pos.y + 0.9), { color: FIRE, peak: 170 * k, radius: 17, life: 0.3 });
  },
});

Object.assign(LOOP, {
  /** Flamethrower. pos/node = nozzle, dir = jet; length in metres, spread = half angle in radians, width = nozzle bar in metres (a curtain), along = direction of the bar. */
  flame_stream: {
    tick(fx, e, dt) {
      const L0 = e.len ?? 8, k = e.k, sp = e.spread ?? 0.15, bar = e.width ?? 0; if (e.t > 0.05 && (e.rayT = (e.rayT ?? 0) - dt) <= 0) { e.rayT = 0.1; const h = fx.ctx.physics.raycast(e.pos, e.dir, L0, {}); e.cut = h ? Math.max(0.8, h.distance) : L0; e.hit = !!h && h.distance < L0 * 0.85; }
      const cut = e.cut ?? L0, up = Math.min(1, 0.2 + e.t / 0.28), L = Math.min(L0 * up, cut + 0.5), v = L * 3.1, many = 1 + bar * 0.55, wide = Math.max(0.35, (L * sp) / 1.2); if (bar) { if (e.along) _s.copy(e.along); else perp(e.dir, _s); }
      fx.E.floor = e.floor;
      for (let n = every(e, dt, 60 * many * fx.q * Math.max(0.6, e.lod)); n > 0; n--) { cone(e.dir, sp * sp * 0.4, _v); _d.copy(_v).multiplyScalar(v * rr(0.78, 1.08)); onJet(e, bar, rr(0, v * dt)); const o = puff(fx, T.squirt, _w, _d, wide * k * rr(0.8, 1.15)); if (o >= 0) { const l = Math.sqrt(_v.x * _v.x + _v.y * _v.y + _v.z * _v.z); fx.puffs.d[o + O.MODE] = 1; fx.puffs.d[o + O.ASPECT] *= 1.55; fx.puffs.axis(o, _v.x / l, _v.y / l, _v.z / l); } }
      e.acc2 += dt * 20 * many * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; const f = rr(0.25, 0.78), h = L * 0.17 * rr(0.8, 1.2) * (0.6 + 0.7 * f); cone(e.dir, 0.012, _v); const o = puff(fx, T.lickFlame, onJet(e, bar, L * f), _d.copy(_v).multiplyScalar(L * 0.9), h); fx.puffs.axis(o, _v.x, _v.y, _v.z); }
      for (let i = 0; i < Math.ceil(many); i++) if (rnd() < dt * 42) { onJet(e, bar, 0); _p.copy(_w); tongue(fx, T.jetRoot, _p, e.dir, 0.1 * k, Math.min(0.55, L * 0.12) * rr(0.8, 1.15), 5, 0, CORE); tongue(fx, T.jetCone, _p, e.dir, L * sp * 0.75 * rr(0.8, 1.15), L * rr(0.2, 0.34), 0, 0, rnd() < 0.5 ? CORE : FIRE); }
      e.acc3 += dt * 9 * many * fx.q * e.lod; while (e.acc3 > 1) { e.acc3 -= 1; onJet(e, bar, L * rr(0.7, 1)); _d.copy(e.dir).multiplyScalar(L * 0.35); _d.y += rr(0.6, 1.8); puff(fx, T.jetSmoke, _w, _d, wide * k); if (rnd() < 0.6) { onJet(e, bar, L * rr(0.3, 0.9)); _w.y += 0.5; _d.multiplyScalar(0.4); haze(fx, _w, _d, 1.5 * k, 0.12); } }
      e.acc4 = (e.acc4 ?? 0) + dt * 26 * many * fx.q * e.lod; while (e.acc4 > 1) { e.acc4 -= 1; sparks(fx, rnd() < 0.7 ? K.fuel : K.ember, 1, onJet(e, bar, L * rr(0, 0.35)), e.dir, sp * 0.25, v * 0.45, v * 0.85); }
      if (e.hit && L >= cut - 0.3) { e.acc5 = (e.acc5 ?? 0) + dt * 16 * many * fx.q; while (e.acc5 > 1) { e.acc5 -= 1; onJet(e, bar, cut - 0.15); disc(e.dir, _v); _d.copy(_v).multiplyScalar(rr(2, 5)); _d.y += 1.2; puff(fx, T.pop, _w, _d, wide * rr(0.8, 1.2)); } } // it spreads over whatever stops it
      keepLight(fx, e, _p.copy(e.pos).addScaledVector(e.dir, L * 0.5).setY(Math.max(e.pos.y + e.dir.y * L * 0.5, (e.floor > -1e3 ? e.floor : -1e4) + 0.7)), FIRE, 95 * k * up, L0 * 1.5 + 4, 0.35);
    }, end(fx, e) { dropLight(fx, e, 0.35); } },
  /** Burning fuel on a deck. radius in metres; with length (and dir) a strip that long. Lights quickly, dies slowly over the last third. */
  fire_patch: {
    setup(fx, e) { e.R = e.radius ?? 1.2 * e.k; e.H = (e.len ?? 0) / 2; e.floorId = fx.floor(3, e.pos, e.platform, e.R * 1.15, e.H ? e.H + e.R * 1.15 : e.R * 1.15, e.H ? e.dir : null, isFinite(e.life) ? e.life : 1e9); if (fx.E.edge > e.R * 0.6 && !e.H) fx.decals.add(DECAL.soot, 2, e.pos, UP, e.R * 1.7, e.platform, { alpha: 0.75, life: 40 }); },
    tick(fx, e, dt) {
      const R = e.R, left = e.life - e.t, die = isFinite(e.life) ? Math.min(1, left / Math.max(0.4, e.life * 0.34)) : 1, k = Math.min(1, 0.25 + e.t / 0.3) * (0.25 + 0.75 * die), area = Math.min(9, R * R * (1 + (e.H * 1.3) / R)); _u.set(rr(-0.1, 0.1), 1, fx.wind.z * 0.022).normalize();
      for (let n = every(e, dt, (6 + 9 * area) * (0.35 + 0.65 * fx.q) * e.lod * (0.4 + 0.6 * k)); n > 0; n--) { const c = onPatch(e, R), h = k * (0.5 + 0.75 * c * Math.min(1.3, 0.6 + R * 0.35)) * rr(0.75, 1.25); _w.addScaledVector(_u, h * 0.42 - 0.05); const o = puff(fx, T.groundFlame, _w, ZERO, h); fx.puffs.axis(o, _u.x, _u.y, _u.z); }
      e.acc2 += dt * (2.5 + 2.2 * area) * fx.q * e.lod * k; while (e.acc2 > 1) { e.acc2 -= 1; onPatch(e, R); _w.y += rr(0.7, 1.1) * k; _d.set(rr(-0.3, 0.3), rr(1.6, 2.6), rr(-0.3, 0.3)); puff(fx, T.fireSmoke, _w, _d, 0.75 + 0.25 * R); if (rnd() < 0.7) { _w.y += 0.2; haze(fx, _w, _d, 1.2 + 0.4 * R, 0.08); } }
      if (rnd() < dt * (3 + 4 * area) * e.lod) { onPatch(e, R); sparks(fx, K.ember, 1, _w, UP, 0.35, 1.2, 3.4); }
      if (R > 0.7) keepLight(fx, e, _p.copy(e.pos).setY(e.pos.y + 0.7), FIRE, (12 + 11 * R) * k, 5 + 2.6 * R + e.H, 0.5);
    }, end(fx, e) { dropLight(fx, e, 0.5); if (!isFinite(e.life) || e.t < e.life - 0.05) fx.cutFloor(e.floorId, 1.2); } },
  /** Slag falling from `pos` (or a node) to `to`. width = thickness in metres. Runs until stopped, then the tail end falls too and the puddle cools. */
  molten_pour: {
    setup(fx, e) { e.fall = fx.stream(e); },
    tick(fx, e, dt) { const f = e.fall; if (!f) return; f.a.copy(e.pos); f.b.copy(e.to); f.w = e.width ?? 0.34 * e.k; }, end(fx, e) { if (e.fall) e.fall.open = false; e.fall = null; } },
  /** Embers riding the wind. radius: how far around the source they rise from; rate multiplies 14 a second. With `extent` (half sizes) or width and length it becomes slag_surface. */
  /** A mender's lamp lying on the deck: green motes rising off it and a small light around it. Follows set({pos}). */
  repair_charge: { tick(fx, e, dt) { for (let n = every(e, dt, 9 * fx.q * e.lod); n > 0; n--) { disc(UP, _v).multiplyScalar(0.16 * Math.sqrt(rnd())); fx.puffs.emit(T.greenMote, e.pos.x + _v.x, e.pos.y + rr(-0.05, 0.2), e.pos.z + _v.z, 0, rr(0.3, 0.8), 0, fx.E, 0.8 * e.k); } keepLight(fx, e, _p.copy(e.pos).setY(e.pos.y + 0.25), GREEN, 7 * e.k, 4, 0.15); }, end(fx, e) { dropLight(fx, e, 0.2); } },
  ember_drift: { tick(fx, e, dt) { if (e.len) { LOOP.slag_surface.tick(fx, e, dt); return; } const R = e.radius ?? 1.4 * e.k; for (let n = every(e, dt, 14 * fx.q * e.lod); n > 0; n--) { disc(UP, _v).multiplyScalar(R * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); _w.y += rr(0, 0.3 * R); _d.set(rr(-0.8, 0.8), rr(0.9, 2.8), rr(-0.5, 1.5)); fx.sparks.emit(K.drift, _w.x, _w.y, _w.z, _d.x, _d.y, _d.z, fx.E, 1); } } },
  /** Grey flakes sinking through a box of `radius` metres around the source. */
  ash_fall: { tick(fx, e, dt) { const R = e.radius ?? 12 * e.k; for (let n = every(e, dt, 26 * fx.q * e.rate); n > 0; n--) { _w.set(e.pos.x + rr(-R, R), e.pos.y + rr(0, 0.6) * R, e.pos.z + rr(-R, R) - fx.wind.z * 0.8); _d.set(rr(-0.5, 0.5), rr(-1.2, -0.5), fx.wind.z * 0.6); puff(fx, T.flake, _w, _d, 1); } } },
  heat_haze: { tick(fx, e, dt) { const R = e.radius ?? 0.8 * e.k; for (let n = every(e, dt, 5 * Math.max(1, R) * e.lod); n > 0; n--) { disc(UP, _v).multiplyScalar(R * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); _w.y += rr(0, 0.4); _d.set(0, rr(0.8, 1.6), 0); haze(fx, _w, _d, 0.9 + 0.8 * Math.min(2, R), 0.09); } } },
  /** The live skin of a trough: bubbles that burst, licks of flame, embers, shimmer. width x length metres, length along dir (default -Z). The metal itself is the trough's own material. */
  slag_surface: { tick(fx, e, dt) {
    const hw = (e.width ?? 2) / 2, hl = (e.len ?? 4) / 2, a = Math.min(4, hw * hl); if (fx.ctx.camera.position.distanceTo(e.pos) > 60 + hl) return; _s.set(e.dir.x, 0, e.dir.z); if (_s.lengthSq() < 0.1) _s.set(0, 0, -1); _s.normalize();
    for (let n = every(e, dt, 2.2 * a * fx.q * e.lod); n > 0; n--) { onTrough(e, hw, hl); _p.copy(_w); const q = rr(0.35, 0.8); if (rnd() < 0.55) crown(fx, _p, UP, 0.42 * q, 0.6, 1.6); glow(fx, T.glow, _p, 0.5 * q, 0.8, 0.16, SLAG); sparks(fx, K.molten, 3, _p, UP, 0.5, 1, 3.6, 0.6); }
    e.acc2 += dt * 1.5 * a * fx.q * e.lod; while (e.acc2 > 1) { e.acc2 -= 1; onTrough(e, hw, hl); const h = rr(0.3, 0.55); _w.y += 0.34 * h; const o = puff(fx, T.groundFlame, _w, ZERO, h); fx.puffs.axis(o, 0, 0.98, 0.2); }
    e.acc3 += dt * 3 * a * fx.q * e.lod; while (e.acc3 > 1) { e.acc3 -= 1; onTrough(e, hw, hl); _d.set(rr(-0.5, 0.5), rr(0.8, 2.2), rr(0, 1)); fx.sparks.emit(K.drift, _w.x, _w.y, _w.z, _d.x, _d.y, _d.z, fx.E, 1); if (rnd() < 0.3) { _w.y += 0.5; haze(fx, _w, _d, 1.7, 0.075); } }
  } },
  mortar_trail: { setup(fx, e) { e.trail = fx.trails.open(e.pos, { ...MORTAR_TRAIL, sun: 1 }); }, tick(fx, e, dt) { fx.trails.move(e.trail, e.pos); for (let n = every(e, dt, 26 * fx.q); n > 0; n--) { between(e, _w); sparks(fx, K.ember, 1, _w, UP, 2, 0.2, 1.2); } }, end(fx, e) { fx.trails.close(e.trail); e.trail = null; } },
  /** A machine on fire: flames that cling to it as it moves. radius and length (height) of the body. */
  burning: {
    tick(fx, e, dt) {
      const R = e.radius ?? 0.4 * e.k, H = e.len ?? 1.6 * e.k, left = e.life - e.t, k = Math.min(1, 0.3 + e.t / 0.25) * Math.min(1, left / 0.7 + 0.15); _v.subVectors(e.pos, e.prev).multiplyScalar(dt > 0 ? 1 / dt : 0); if (_v.lengthSq() < 400) fx.E.vel.copy(_v); _u.set(rr(-0.15, 0.15) - fx.E.vel.x * 0.06, 1, fx.wind.z * 0.03 - fx.E.vel.z * 0.06).normalize();
      for (let n = every(e, dt, 17 * (0.4 + 0.6 * fx.q) * e.lod * k); n > 0; n--) { disc(UP, _s).multiplyScalar(R * rr(0.85, 1.2)); const y = H * Math.pow(rnd(), 0.8), h = (0.42 + 0.35 * rnd()) * (0.55 + 0.35 * H) * k; _w.copy(e.pos).add(_s); _s.subVectors(fx.ctx.camera.position, _w).normalize(); _w.addScaledVector(_s, 0.22); _w.y += y * 0.85 + h * 0.36; const o = puff(fx, T.groundFlame, _w, ZERO, h); if (o >= 0) { fx.puffs.axis(o, _u.x, _u.y, _u.z); fx.puffs.d[o + O.LIFE] *= 0.6; } }
      e.acc2 += dt * 7 * fx.q * e.lod * k; while (e.acc2 > 1) { e.acc2 -= 1; _w.copy(e.pos); _w.y += H * rr(0.9, 1.2); _d.set(rr(-0.3, 0.3), rr(1.4, 2.4), rr(-0.3, 0.3)); puff(fx, T.fireSmoke, _w, _d, 0.9); } if (rnd() < dt * 9 * e.lod) { _w.copy(e.pos); _w.y += H * rnd(); sparks(fx, K.ember, 1, _w, UP, 0.6, 1, 3); } if (rnd() < dt * 5) { _w.copy(e.pos); _w.y += H * rr(0.2, 0.8); sparks(fx, K.fuel, 1, _w, UP, 1.5, 0.3, 1.5); }
      fx.E.vel.set(0, 0, 0); keepLight(fx, e, _p.copy(e.pos).setY(e.pos.y + H * 0.6), FIRE, 15 * k, 6, 0.5);
    }, end(fx, e) { dropLight(fx, e, 0.5); } },
  /** The pilot light of a flame unit flaring up before it fires. */
  pilot_flare: { tick(fx, e, dt) { const q = Math.min(1, e.t / Math.max(0.15, isFinite(e.life) ? e.life : 0.5)), k = e.k * (0.4 + 0.9 * q); if (rnd() < dt * 50) { _p.copy(e.pos); tongue(fx, T.jetRoot, _p, e.dir, 0.06 * k, 0.32 * k * rr(0.8, 1.3), 7 + 5 * q, 0, q > 0.5 ? [1, 0.55, 0.2] : [0.45, 0.6, 1]); glow(fx, T.glow, _p, 0.3 * k, 1.2 + 1.4 * q, 0.05, FIRE); } if (rnd() < dt * 26 * q) sparks(fx, K.fuel, 1, e.pos, e.dir, 0.2, 2, 6, 0.6); keepLight(fx, e, e.pos, FIRE, 6 + 18 * q, 5, 0.6); }, end(fx, e) { dropLight(fx, e, 0.1); } },
});
export const MORTAR_TRAIL = { life: 2.6, step: 0.6, w0: 0.13, w1: 0.7, alpha: 0.8, hot: 1.4, glow: 0.3, color: [0.42, 0.39, 0.37], rise: 0.5, wind: 0.5 };

/** Slag streams in flight. A record outlives its emitter until the last of the metal has landed. */
export class Streams {
  constructor(fx) { this.fx = fx; this.list = []; this.free = []; }
  open(e) { const s = this.free.pop() ?? { a: new Vector3(), b: new Vector3(), light: null, lightId: 0 }; s.a.copy(e.pos); s.b.copy(e.to); s.open = true; s.w = 0.34; s.t = s.t1 = 0; s.head = s.tail = 0; s.seed = rnd() * 9; s.acc = s.acc2 = s.acc3 = 0; s.platform = e.platform; s.light = null; s.lightT = 0; s.floorId = 0; s.k = e.k; s.sun = e.sun; this.list.push(s); return s; }
  update(dt) {
    const fx = this.fx; for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i], h = Math.max(0.2, s.a.distanceTo(s.b)); s.t += dt; s.head = Math.min(1, (4 * s.t + 17 * s.t * s.t) / h); if (!s.open) { s.t1 += dt; s.tail = Math.min(1, (2 * s.t1 + 17 * s.t1 * s.t1) / h); }
      if (s.tail >= 1) { fx.lights.release(s.light, s.lightId, 1.2); this.list[i] = this.list[this.list.length - 1]; this.list.pop(); this.free.push(s); continue; } if (s.head < 1) continue;
      const k = s.w / 0.34; if (!s.floorId || fx.feedPool(s.floorId, s.b)) s.floorId = fx.pool(s.b, s.platform, (s.floorId ? 0.6 : 0.25) * k, 1.05 * k, 6, s.floorId ? 0.4 : 0.9); /* a stream that travels leaves a chain of puddles */ fx.E.reset(); fx.E.floor = s.b.y; fx.E.sun = s.sun; if (s.platform) { fx.E.platform = fx.ctx.physics.platforms.indexOf(s.platform); s.platform.velocityAt(s.b, fx.E.vel); } pourSplash(fx, _p.copy(s.b).setY(s.b.y + 0.05), k, dt, s); keepLight(fx, s, _w.copy(s.b).setY(s.b.y + 1), FIRE, 85 * k, 15, 0.25);
    }
  }
  draw(L) { for (const s of this.list) if (s.head > 0.02) { L.add(6, s.a.x, s.a.y, s.a.z, s.b.x, s.b.y, s.b.z, s.w * 0.62, s.w * 0.5, 3.4, 3.4, 3.4, s.seed, s.head, s.tail, 0.12); _p.lerpVectors(s.a, s.b, s.tail); _w.lerpVectors(s.a, s.b, s.head); L.add(4, _p.x, _p.y, _p.z, _w.x, _w.y, _w.z, s.w * 1.7, s.w * 2.4, 0.26, 0.08, 0.01, 0, 0, 0, 0.6); } }
  clear() { for (const s of this.list) this.free.push(s); this.list.length = 0; }
}

/** Glowing things on floors: puddles of slag (2), burning ground (3) and live rail (5). Drawn together with the telegraphs, underneath them. */
export class Floors {
  constructor(fx, n = 40) { this.fx = fx; this.uid = 0; this.slots = Array.from({ length: n }, () => ({ id: 0, type: 2, c: new Vector3(), x: new Vector3(), y: new Vector3(), lc: new Vector3(), lx: new Vector3(), ly: new Vector3(), platform: null, r0: 1, r1: 1, hl: 1, t: 0, life: 1, grow: 0.3, seed: 0, fed: false, /** whoever owns it writes t and r itself */ held: false })); this.col = [0, 0, 0]; }
  add(type, pos, platform, r0, r1, hl, dir, life, grow) {
    let s = this.slots[0]; for (const q of this.slots) { if (!q.id) { s = q; break; } if (q.t / q.life > s.t / s.life) s = q; } s.id = ++this.uid; s.type = type; s.platform = platform; s.r0 = r0; s.r1 = r1; s.hl = hl; s.t = 0; s.life = life; s.grow = grow; s.seed = rnd(); s.fed = s.held = false; s.heat = 1; s.c.copy(pos); s.c.y += 0.02 + (s.id % 8) * 0.0015;
    if (dir) { s.y.copy(dir).setY(0); if (s.y.lengthSq() < 0.01) s.y.set(0, 0, -1); s.y.normalize(); } else s.y.set(0, 0, -1); s.x.crossVectors(s.y, UP).normalize(); if (platform) { platform.toLocal(s.c, s.lc); platform.dirToLocal(s.x, s.lx); platform.dirToLocal(s.y, s.ly); } return s.id;
  }
  get(id) { for (const s of this.slots) if (s.id === id && id) return s; return null; }
  update(dt, speed) { for (const s of this.slots) { if (!s.id) continue; if (s.held) ; else if (!s.fed) s.t += dt; else s.t = Math.min(s.t + dt, s.grow); s.fed = false; if (s.t >= s.life || (s.platform && !s.platform.enabled)) { s.id = 0; continue; } if (!s.platform) { s.c.z += speed * dt; if (s.c.z > 260) s.id = 0; } } }
  draw(tele) {
    for (const s of this.slots) {
      if (!s.id) continue; const P = s.platform; if (P) { P.toWorld(s.lc, s.c); P.dirToWorld(s.lx, s.x); P.dirToWorld(s.ly, s.y); } const u = s.t / s.life, g = Math.min(1, s.t / Math.max(0.01, s.grow)), r = s.r0 + (s.r1 - s.r0) * (1 - (1 - g) * (1 - g)), c = this.col; c[1] = s.seed;
      if (s.type === 2) { const cool = Math.max(0, s.t - s.grow) / Math.max(0.1, s.life - s.grow); c[0] = Math.pow(1 - cool, 1.7); c[2] = Math.min(1, (1 - cool) * 5); } else if (s.type === 5) { c[0] = Math.min(1, s.t / 0.05); c[2] = Math.min(1, (s.life - s.t) / 0.1); } else { c[0] = Math.min(1, s.t / 0.35) * Math.min(1, (1 - u) * 2.4); c[2] = Math.min(1, s.t / 0.2) * Math.min(1, (1 - u) * 5); }
      tele.add(s.type, s.c, s.x, s.y, r, Math.max(r, s.hl), c, s.t);
    }
  }
  clear() { for (const s of this.slots) s.id = 0; }
}

/** Flaming wreckage and a ring of fires, for machines that die slowly. */
export function flameChunks(fx, p, platform, n, v, size) { for (let i = 0, m = fx.count(n); i < m; i++) { cone(UP, 0.9, _v); _d.copy(_v).multiplyScalar(v * rr(0.6, 1.2)); const it = fx.debris.spawn(CHUNKS[ri(0, 3)], p, _d, { platform, size: size * rr(0.6, 1.3), spin: 12, color: [0.07, 0.06, 0.055] }); if (i % 2 === 0) fx.smokeBehind(it, 2.2, 0.35); } }
export { FIRE, GREEN, SLAG };
