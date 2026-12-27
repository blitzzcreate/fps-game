// Part three: the yard. Ballast, wagons, points, live rail, the overhead wire, Dispatch and the Matins. Templates, recipes (same signatures as effects.js),
// short-lived arcs and chains. Nothing here moves with the ground: smoke and dust hang in a light wind (see `still` in puffs.js).
import { Vector3 } from 'three';
import { inSun, ball, cone, disc, floorUnder, perp, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, SALT, T, burst, every, explode, glow, puff, sparks } from './effects.js';
import { FIRE, dropLight, keepLight } from './foundry.js';
import { CHUNKS } from './debris.js';
import { DECAL } from './marks.js';
import { LINE } from './lines.js';
import { YD } from '../world/layout.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), ZERO = new Vector3();
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _s = new Vector3(), _a = new Vector3(), _b = new Vector3(), _x = new Vector3();
/** Dispatch's electricity, the only violet in the game: as a tint for glows, for lights and as a line colour (HDR). */
export const VIOLET = [0.58, 0.4, 1], VIOLET_LIGHT = [0.66, 0.52, 1], VIOLET_LINE = [10, 7.4, 19];
const RUST = [0.19, 0.092, 0.047], SAND = [0.62, 0.47, 0.29], WOOD = [0.46, 0.35, 0.23], CEMENT = [0.42, 0.4, 0.37], RED = [1, 0.09, 0.03], WHITE = [0.85, 0.8, 1];
const PLANK = [[1, 0.94, 0.86], [0.78, 0.3, 0.2], [0.72, 0.7, 0.66], [0.8, 0.34, 0.22]], CABINET = [0.36, 0.42, 0.36], GLAZE = [0.62, 0.24, 0.11], STONES = [[0.6, 0.58, 0.55], [0.8, 0.76, 0.7], [0.45, 0.45, 0.46], [0.66, 0.55, 0.45]];
const PIT = [0.3, 0.28, 0.26], CHIPPED = [0.62, 0.6, 0.56];
/** A wagon's axles from its middle, its wheels from the centre line, the top of the rail (src/convoy/yard/path.js). */
const AXLE = 2.05, WHEEL = 0.75, RAIL = 0.14;

Object.assign(T, {
  /** Dust of something big: fills the place, hangs and comes down slowly. */
  hang: { sheet: S.dust, size: [0.75, 1.15], grow: [2.6, 3.5], ease: 2.2, life: [2.6, 4], alpha: 0.5, in: 0.05, out: 0.25, outPow: 1.5, tint: SALT, vary: 0.1, drag: 2, rise: 0.3, wind: 0.8, turb: 0.8, erode: 0.7, spin: 0.25, soft: 1, framePow: 0.8 },
  woodDust: { sheet: S.dust, size: [0.35, 0.6], grow: [2.8, 3.8], ease: 2.6, life: [1.2, 2.2], alpha: 0.55, in: 0.03, out: 0.25, outPow: 1.5, tint: WOOD, vary: 0.12, drag: 2.8, rise: 0.2, wind: 0.7, turb: 0.8, erode: 0.7, spin: 0.5, soft: 1, framePow: 0.8 },
  rust: { sheet: S.dust, size: [0.12, 0.2], grow: [3, 4.2], ease: 2.6, life: [0.7, 1.3], alpha: 0.6, in: 0.03, out: 0.25, outPow: 1.5, tint: RUST, vary: 0.15, drag: 3.6, rise: 0.1, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.6, soft: 0.8, framePow: 0.8 },
  cement: { sheet: S.dust, size: [0.13, 0.21], grow: [2.8, 3.8], ease: 2.6, life: [0.7, 1.3], alpha: 0.6, in: 0.03, out: 0.25, outPow: 1.5, tint: CEMENT, vary: 0.1, drag: 3.4, rise: 0.1, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  cementJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.1, 0.18], grow: [1.9, 2.6], ease: 3, life: [0.18, 0.34], alpha: 0.95, out: 0.35, tint: [0.6, 0.58, 0.54], drag: 3, rise: -6, wind: 0.3, mode: 1, aspect: 1.5, floor: false, soft: 0.2 },
  chips: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.07, 0.13], grow: [1.8, 2.6], life: [0.3, 0.6], alpha: 1, out: 0.5, tint: CEMENT, drag: 1.4, rise: -10, wind: 0.3, floor: false, soft: 0.15 },
  /** Splinters too small to be bodies. */
  slivers: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.3, 0.5], grow: [1.9, 2.8], life: [0.45, 0.8], alpha: 1, out: 0.55, tint: [0.55, 0.38, 0.2], drag: 1.2, rise: -10, wind: 0.3, floor: false, soft: 0.2 },
  // The Matins ploughing into the sand drag: a wall of sand, a jet at the front, and what hangs in the air afterwards.
  sand: { sheet: S.dust, size: [1.3, 2.1], grow: [2.6, 3.6], ease: 2, life: [2.4, 3.8], alpha: 0.9, in: 0.04, out: 0.35, outPow: 1.3, tint: SAND, vary: 0.1, drag: 1.1, rise: -2.6, wind: 0.8, turb: 1.4, erode: 0.55, spin: 0.25, soft: 1, framePow: 0.85 },
  sandJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [1.6, 2.6], grow: [1.9, 2.6], ease: 2, life: [0.7, 1.2], alpha: 0.95, out: 0.4, tint: [0.68, 0.52, 0.33], drag: 1.2, rise: -8, wind: 0.4, mode: 1, aspect: 1.5, floor: false, soft: 0.5 },
  sandVeil: { sheet: S.dust, size: [2.8, 4], grow: [2, 2.6], ease: 1.4, life: [5, 8], alpha: 0.34, in: 0.12, out: 0.3, outPow: 1.4, tint: SAND, vary: 0.08, drag: 0.8, rise: 0.25, wind: 1, turb: 1, erode: 0.6, spin: 0.08, soft: 0.8, frame0: [10, 22], frames: 40, floor: false, low: 1 },
  /** A bolt standing on its foot; a knot of discharge. */
  bolt: { sheet: S.glow, cell: C.bolt, cells: 4, size: 0.4, grow: 1.05, life: [0.05, 0.09], alpha: 0, tint: VIOLET, emit: 14, drag: 0, wind: 0, floor: false, soft: 0.05, out: 0.4, mode: 1, aspect: 1.4, ride: 1, pop: 0.2 },
  knot: { sheet: S.glow, cell: C.burst, cells: 4, size: 0.4, grow: 1.25, life: [0.05, 0.11], alpha: 0, tint: VIOLET, emit: 13, drag: 0, wind: 0, floor: false, soft: 0.05, out: 0.2, ride: 1, pop: 0.2 },
});
Object.assign(K, {
  violet: { life: [0.12, 0.42], color: [9, 7, 19], power: [0.5, 1.5], width: 0.0095, drag: 1.8, gravity: 11, bounce: 0.4 },
  /** Metal burnt off a wheel or a wire: long orange streaks that bounce over the ballast. */
  flange: { life: [0.25, 0.7], color: [20, 10, 3], power: [0.5, 1.5], width: 0.012, drag: 1.1, gravity: 14, bounce: 0.35 },
});

/** Solid stones thrown up by a blow on ballast. */
export function stones(fx, n, p, dir, spread, v0, v1, k0, k1, platform, life = 6) { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); fx.debris.spawn('stone', p, _d, { platform, size: rr(k0, k1), spin: 20, color: STONES[ri(0, 3)], life: life * rr(0.7, 1.2) }); } }
/** Flat ring of dust shot out along the ground. */
function skirt(fx, p, n, r, v, k, t = T.dust) { for (let i = 0, m = fx.count(n); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a), rr(0.02, 0.15), Math.sin(a)); _w.copy(p).addScaledVector(_d, r); _w.y = p.y + 0.1; _d.multiplyScalar(v * rr(0.6, 1.2)); puff(fx, t, _w, _d, k * rr(0.8, 1.25)); } }
const planks = (fx, n, p, dir, spread, v0, v1, k0, k1, platform) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); _w.copy(p).add(ball(_x).multiplyScalar(0.8)); fx.debris.spawn(i % 5 < 2 ? 'plank' : 'splinter', _w, _d, { platform, size: rr(k0, k1), spin: 13, color: PLANK[ri(0, 3)], life: 10 }); } };
const plates = (fx, n, p, dir, v0, v1, k0, k1, platform, color) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, 0.9, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); _d.y += 2; const it = fx.debris.spawn(CHUNKS[ri(0, 3)], p, _d, { platform, size: rr(k0, k1), spin: 14, color }); if (i % 3 === 0) fx.smokeBehind(it, 1.4); } };
const flatRing = (fx, p, size, emit, life, color) => { const o = glow(fx, T.ring, p, size, emit, life, color); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, 0, 1, 0); } };
/** A wagon stands in its own shadow; ask for the sun above its roof. */
const openSun = (fx, p, up) => (inSun(fx.ctx.physics, _q.copy(p).setY(p.y + up), fx.sunDir) ? 1 : 0.14);
/** Arcs from p to points around it. */
export function fork(fx, p, n, r, flat, platform, life, w = 0.03) { for (let i = 0; i < n; i++) { if (flat) { disc(UP, _v).multiplyScalar(r * rr(0.45, 1)); _v.y = rr(0.02, 0.2); } else ball(_v).multiplyScalar(r); fx.arcs.add(p, _b.copy(p).add(_v), platform, life * rr(0.6, 1.3), w, 0.16 * r, VIOLET_LINE, 1); } }

Object.assign(FX, {
  impact_gravel: (fx, s) => {
    const k = s.k; for (let i = 0; i < 2; i++) { cone(s.n, 0.15, _v); _d.copy(_v).multiplyScalar(rr(2.2, 4.6)); const o = puff(fx, T.salt, _w.copy(s.pos).addScaledVector(s.n, 0.1 * k), _d, k * rr(0.8, 1.4)); fx.puffs.axis(o, _v.x, _v.y, _v.z); }
    burst(fx, T.grit, 5, s.pos, s.n, 0.45, 2.5, 6.5, 1.1 * k); burst(fx, T.dust, 1, s.pos, s.n, 0.4, 0.8, 2.8, 0.75 * k); if (rnd() < 0.3) sparks(fx, K.fine, 2, s.pos, s.n, 0.8, 2, 7, 0.8 * k); if (rnd() < 0.55 * k) stones(fx, 1, s.pos, s.n, 0.5, 2, 5, 0.5, 0.95, s.platform, 5);
    if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.22, 0.32) * k, s.platform, { tint: PIT, alpha: 0.7, life: 45 });
  },
  impact_concrete: (fx, s) => {
    const k = s.k; glow(fx, T.core, s.pos, 0.09 * k, 14, 0.04, HOT); burst(fx, T.cement, 2, s.pos, s.n, 0.35, 1.2, 4, 0.8 * k); for (let i = 0; i < 2; i++) { cone(s.n, 0.2, _v); _d.copy(_v).multiplyScalar(rr(2, 4)); const o = puff(fx, T.cementJet, _w.copy(s.pos).addScaledVector(_v, 0.1 * k), _d, k * rr(0.8, 1.3)); fx.puffs.axis(o, _v.x, _v.y, _v.z); }
    burst(fx, T.chips, 4, s.pos, s.n, 0.6, 2, 5.5, k); sparks(fx, K.fine, 3, s.pos, s.n, 0.8, 2, 7, 0.8 * k); if (rnd() < 0.4) stones(fx, 1, s.pos, s.n, 0.7, 1.5, 4, 0.4, 0.8, s.platform, 7); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.2, 0.3) * k, s.platform, { tint: CHIPPED });
  },
  /** A foot, a dropped part: a little ballast hops. */
  gravel_puff: (fx, s) => { const k = s.k; burst(fx, T.dust, 2, s.pos, s.n, 0.7, 0.4, 1.6, 0.7 * k, 0.1 * k); burst(fx, T.grit, 3, s.pos, s.n, 0.7, 1.2, 3.2, 0.7 * k); if (rnd() < 0.5 * k) stones(fx, k, s.pos, s.n, 0.7, 1.2, 3, 0.45, 0.85, s.platform, 4); },
  /** The blades go over: rust and one hard spark. */
  points_throw: (fx, s) => {
    const k = s.k; burst(fx, T.rust, 7, s.pos, UP, 0.9, 0.5, 2.2, 1.2 * k, 0.35 * k); burst(fx, T.grit, 3, s.pos, UP, 0.7, 1, 3, 0.8 * k); sparks(fx, K.metal, 14, _p.copy(s.pos).setY(s.pos.y + 0.12), UP, 0.8, 2.5, 8, 1.1 * k); sparks(fx, K.chip, 3, _p, UP, 0.8, 1.5, 4, k); glow(fx, T.rays, _p, 0.45 * k, 11, 0.06, HOT); glow(fx, T.glow, _p, 0.8 * k, 1.4, 0.09, HOT); fx.light(_p.setY(s.pos.y + 0.35), { color: HOT, peak: 22 * k, radius: 6, life: 0.09 });
  },
  hook_impact: (fx, s) => {
    const k = s.k; glow(fx, T.core, s.pos, 0.28 * k, 30, 0.05, HOT); glow(fx, T.rays, s.pos, 0.75 * k, 13, 0.06, HOT); sparks(fx, K.metal, 22, s.pos, s.n, 0.6, 4, 15, 1.1 * k); sparks(fx, K.chip, 6, s.pos, s.n, 0.8, 2.5, 7, k); burst(fx, T.rust, 2, s.pos, s.n, 0.7, 0.8, 2.6, 0.8 * k); fx.light(s.pos, { color: HOT, peak: 34 * k, radius: 7, life: 0.1 });
    if (fx.E.near && s.pos.y - fx.E.floor < 0.6) { burst(fx, T.dust, 2, s.pos, UP, 0.8, 1, 3, 0.9 * k); if (fx.E.surface === 'gravel') stones(fx, 4, s.pos, UP, 0.7, 2, 5, 0.6, 1.2, s.platform); } if (s.stamp) fx.decals.add(DECAL.metal, 4, s.pos, s.n, 0.5 * k, s.platform, { heat: 0.6 });
  },
  /** A wagon breaks up on a buffer stop. dir: the way it was going; kind box | hopper | flat; pos: where it hit. */
  wagon_crash: (fx, s) => {
    const k = s.k, kind = s.o?.kind ?? 'box', wood = kind === 'flat' ? 0.45 : kind === 'hopper' ? 0.3 : 1, P = s.platform, g = fx.E.floor > -1e3 && s.pos.y - fx.E.floor < 2 ? fx.E.floor : s.pos.y, dir = new Vector3(s.o?.dir?.x ?? 0, 0, s.o?.dir?.z ?? 0); if (dir.lengthSq() > 0.01) dir.normalize(); else dir.set(0, 0, -1);
    const fly = dir.clone().multiplyScalar(0.55).add(UP).normalize(), side = new Vector3(dir.z, 0, -dir.x), hit = s.pos.clone().setY(Math.max(s.pos.y, g + 1.1)), foot = hit.clone().setY(g + 0.08), back = hit.clone().addScaledVector(dir, -2.4 * k).setY(g + 1.7); fx.E.sun = openSun(fx, s.pos, 4.4);
    // iron on iron
    sparks(fx, K.flange, 60, hit, fly, 1.1, 5, 17, 1.3 * k); sparks(fx, K.chip, 10, hit, UP, 1, 3, 9, 1.2 * k); glow(fx, T.core, hit, 0.45 * k, 20, 0.05, HOT); glow(fx, T.rays, hit, 1.5 * k, 8, 0.07, HOT); glow(fx, T.glow, hit, 1.6 * k, 0.7, 0.1, HOT); fx.light(hit, { color: [1, 0.66, 0.36], peak: 90 * k, radius: 15, life: 0.17 });
    for (const o of [1.8, -1.8]) planks(fx, 13 * wood, _q.copy(hit).addScaledVector(dir, -1.4 * k).addScaledVector(side, o).setY(g + 2).clone(), _s.copy(fly).addScaledVector(side, o * 0.3).normalize().clone(), 0.5, 3, 8.5, 0.7, 1.2, P); /* off both sides: the wreck itself stands between */ burst(fx, T.slivers, 9 * wood, back, fly, 0.9, 3, 9, 1.2 * k, 0.8); plates(fx, 5, hit, fly, 3, 8, 0.4, 0.85, P, kind === 'flat' ? [0.16, 0.16, 0.17] : [0.42, 0.12, 0.06]);
    skirt(fx, foot, 20, 1.4 * k, 6.5, 1.5 * k); burst(fx, T.woodDust, 9 * wood, back, UP, 1, 1, 4, 1.9 * k, 1); for (let i = 0, m = fx.count(kind === 'hopper' ? 12 : 8); i < m; i++) { _w.copy(back).addScaledVector(dir, rr(-3, 2.4)).addScaledVector(side, rr(-1.5, 1.5)); _w.y = g + rr(0.5, 2.8); _d.copy(dir).multiplyScalar(rr(0, 2.4)).addScaledVector(side, rr(-1.6, 1.6)); _d.y = rr(0.2, 1.8); puff(fx, T.hang, _w, _d, k * rr(1, 1.35)); }
    stones(fx, kind === 'hopper' ? 26 : 9, foot, fly, 0.8, 3, 8, 0.8, 1.8, P, 9); burst(fx, T.grit, 8, foot, fly, 0.8, 3, 9, 1.8 * k); if (fx.E.near) fx.decals.add(DECAL.soot, 2, foot, UP, 2.4 * k, fx.E.ground, { alpha: 0.45, life: 50 }); fx.ctx.cameraRig.shake(0.25 * k, { pos: hit, radius: 30 });
    // the frame rides up and comes down again half a second later
    fx.later(0.48, () => { fx.env(foot, P); fx.E.sun = openSun(fx, foot, 4.4); _p.copy(back).setY(g + 0.1); const at = _p.clone(); skirt(fx, at, 12, 1.5 * k, 4, 1.4 * k); sparks(fx, K.metal, 16, at, UP, 1, 3, 9); planks(fx, 5 * wood, back, UP, 0.9, 2, 5, 0.6, 1, P); fx.ctx.cameraRig.shake(0.3 * k, { pos: foot, radius: 22 }); });
  },
  /** A tank wagon: R is 5 m at scale 1. A ball that rolls up on itself, burning fuel all round, a column that stands for a while. */
  explosion_tanker: (fx, s) => {
    const k = s.k, R = 5 * k, c = s.pos.clone(), P = s.platform; if (fx.E.floor > -1e3) c.y = Math.max(c.y, fx.E.floor + 1.3); s.pos.copy(c); fx.E.sun = openSun(fx, c, 4.6);
    explode(fx, s, { R, balls: 8, smoke: 3, spark: 70, ember: 60, chunks: 12, dust: 18, light: 3200, shake: 0.95, shakeR: 70, ball: T.fuelBall, color: FIRE, linger: 9 }); const g = fx.E.floor > -1e3 ? fx.E.floor : c.y; fx.E.slow = 1.5;
    for (let i = 0, m = fx.count(12); i < m; i++) { disc(UP, _v).multiplyScalar(R * 0.42 * Math.sqrt(rnd())); _w.copy(c).add(_v); _w.y += R * rr(0.05, 0.6); _d.copy(_v).multiplyScalar(0.9); _d.y = R * rr(0.9, 2.1); const o = puff(fx, T.fuelBall, _w, _d, R * rr(0.55, 0.85)); if (o >= 0) fx.puffs.d[o + O.AGE] = -rr(0.04, 0.8); }
    for (let i = 0, m = fx.count(6); i < m; i++) { disc(UP, _v).multiplyScalar(R * 0.35 * rnd()); _w.copy(c).add(_v); _w.y += R * rr(0.7, 1.4); _d.set(_v.x * 0.5, R * rr(0.5, 0.9), _v.z * 0.5); const o = puff(fx, T.smokeBig, _w, _d, R * rr(0.5, 0.7)); if (o >= 0) fx.puffs.d[o + O.AGE] = -rr(0.5, 1.3); }
    fx.E.slow = 1; sparks(fx, K.fuel, 80, c, UP, 1.15, R * 1.2, R * 3.4, 1.6); const foot = c.clone().setY(g + 0.2); stones(fx, 14, foot, UP, 0.8, 5, 12, 0.8, 1.7, P, 8); flatRing(fx, foot, R * 0.3, 2.2, 0.3, FIRE);
    if (fx.E.ground) for (let i = 0; i < 6; i++) { disc(UP, _v).multiplyScalar(i ? R * rr(0.35, 0.95) : 0); _w.copy(c).add(_v).setY(g + 0.02); if (i && floorUnder(fx.ctx.physics, _q.copy(_w).setY(g + 0.5), 2).y > g + 0.2) continue; fx.start('fire_patch', { pos: _w.clone(), platform: fx.E.ground, radius: i ? rr(0.5, 1) * k : 1.9 * k, life: rr(3.5, 6.5) }); }
  },
  /** The wire strikes a marked circle: pos on the ground, `from` where it leaves the wire (8.5 m above when left out), radius of the circle. */
  arc_strike: (fx, s) => {
    const R = s.o?.radius ?? 2.4 * s.k, P = s.platform; if (s.o?.pos && s.o?.from) { s.pos.copy(s.o.pos); fx.env(s.pos, P); } const p = s.pos.clone(), low = p.clone().setY(p.y + 0.12), top = s.o?.pos && s.o?.from ? s.o.from.clone() : new Vector3(p.x + rr(-1.2, 1.2), p.y + 8.5, p.z + rr(-1.2, 1.2));
    const hit = (g) => { fx.arcs.add(top, p, P, 0.13, 0.11 * g, 0.9, VIOLET_LINE, 4); fork(fx, low, Math.round(5 * g), R, true, P, 0.13, 0.034); glow(fx, T.knot, low, R * 0.5 * g, 16, 0.12); glow(fx, T.glow, low, R * 0.8 * g, 0.9, 0.12, VIOLET); fx.light(_a.copy(p).setY(p.y + 1.6), { color: VIOLET_LIGHT, peak: 110 * g, radius: 17, life: 0.2 }); };
    hit(1); glow(fx, T.core, low, R * 0.3, 26, 0.06, WHITE); glow(fx, T.core, top, 0.7, 24, 0.09, VIOLET); flatRing(fx, low, R / 6, 6, 0.24, VIOLET); sparks(fx, K.violet, 34, low, UP, 0.95, 4, 14, 1.4); sparks(fx, K.flange, 20, low, UP, 0.95, 4, 13, 1.1); skirt(fx, p, 13, 0.4, R * 2.2, 0.9 + 0.15 * R); burst(fx, T.grit, 6, low, UP, 0.8, 3, 8, 1.4); burst(fx, T.smokePuff, 4, low, UP, 0.7, 0.8, 2.6, 2.2, 0.4); if (fx.E.surface === 'gravel') stones(fx, 7, low, UP, 0.7, 3, 7.5, 0.6, 1.3, P);
    if (fx.E.near) fx.decals.add(DECAL.scorch, 2, p, UP, R * 0.95, fx.E.ground, { alpha: 0.85, life: 50, heat: 0.5 }); fx.ctx.cameraRig.shake(0.35, { pos: p, radius: 20 }); fx.later(0.07, () => { fx.env(p, P); hit(0.7); }); fx.later(0.17, () => { fx.env(p, P); hit(0.45); }); for (let i = 1; i < 6; i++) fx.later(0.2 + i * rr(0.07, 0.14), () => fork(fx, low, 1, R * 0.5, true, P, 0.07, 0.016));
  },
  /** A span comes down: `from`/pos the end that still hangs, `to` where the other end lands (on the floor 6 m along dir when left out). Whips, lands, crackles out. */
  wire_fall: (fx, s) => {
    const P = s.platform, a = s.pos.clone(), g = fx.E.floor > -1e3 ? fx.E.floor : a.y - 8, b = s.o?.to?.isVector3 ? s.o.to.clone() : new Vector3(a.x + s.d.x * 6, g, a.z + s.d.z * 6), n = 7, T0 = 0.42;
    sparks(fx, K.violet, 26, a, DOWN, 1.4, 2, 9, 1.4); sparks(fx, K.flange, 26, a, DOWN, 1.1, 2, 9, 1.2); glow(fx, T.knot, a, 1.1 * s.k, 15, 0.13); glow(fx, T.glow, a, 2.2 * s.k, 1.4, 0.16, VIOLET); fork(fx, a, 4, 1.4, false, P, 0.12); fx.light(a, { color: VIOLET_LIGHT, peak: 200, radius: 15, life: 0.2 });
    /** The wire at u along it, f of the way down. */ const at = (u, f) => { const o = new Vector3().lerpVectors(a, b, u); o.y = Math.max(g + 0.1, a.y + (b.y - a.y) * u * f * f - (1 - f * f) * u * 1.5); return o; };
    for (let i = 1; i < 5; i++) fx.later((i / 5) * T0, () => { const f = i / 5, e = at(1, f); fx.env(e, P); fx.arcs.add(at(rr(0.4, 0.7), f), e, P, 0.09, 0.04, 0.4, VIOLET_LINE, 2); sparks(fx, K.violet, 8, e, DOWN, 1.5, 1, 6, 1.1); glow(fx, T.knot, e, 0.6, 13, 0.07); });
    fx.later(T0, () => { for (let i = 0; i < n; i++) { const c = at((i + 1) / n, 1); if (c.y > g + 1.2) continue; c.y = g + 0.08; fx.env(c, P); burst(fx, T.dust, 2, c, UP, 0.8, 0.8, 2.4, 1.1); burst(fx, T.grit, 2, c, UP, 0.7, 2, 5, 1.1); sparks(fx, K.violet, 9, c, UP, 0.8, 2, 8, 1.2); sparks(fx, K.flange, 6, c, UP, 0.9, 2, 7); fork(fx, c, 2, 0.9, true, P, 0.1, 0.026); } fx.light(_a.copy(b).setY(g + 0.8), { color: VIOLET_LIGHT, peak: 70, radius: 14, life: 0.24 }); fx.ctx.cameraRig.shake(0.2, { pos: b, radius: 18 }); });
    for (let i = 0; i < 16; i++) fx.later(T0 + 0.12 + (i / 16) ** 1.5 * 2.6, () => { const c = at(rr(0.45, 1), 1); c.y = Math.min(c.y, g + 0.3); fx.env(c, P); fork(fx, c, 1, 0.7 * (1 - i / 22), true, P, 0.07, 0.02); if (i % 3 === 0) { sparks(fx, K.violet, 5, c, UP, 0.8, 1, 5); glow(fx, T.knot, c, 0.35, 10, 0.06); } });
  },
  /** A relay cabinet blows: doors off, violet fire inside, black smoke. normal: the way its vents face. */
  relay_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, n = s.n.clone().addScaledVector(UP, 0.4).normalize(); sparks(fx, K.violet, 60, p, n, 1, 4, 15, 1.5 * k); sparks(fx, K.flange, 44, p, n, 1, 4, 14, 1.2 * k); glow(fx, T.core, p, 1.1 * k, 32, 0.06, WHITE); glow(fx, T.knot, p, 1.9 * k, 14, 0.14); glow(fx, T.glow, p, 2.6 * k, 1.1, 0.16, VIOLET); fork(fx, p, 7, 2.6 * k, false, P, 0.16, 0.05);
    burst(fx, T.pop, 6, p, n, 0.9, 1, 4, 1.7 * k, 0.4); burst(fx, T.smokeBig, 6, p, n, 0.9, 1.5, 4, 1.6 * k, 0.5); plates(fx, 8, p, n, 4, 10, 0.4, 0.95, P, CABINET); fx.light(p, { color: VIOLET_LIGHT, peak: 230 * k, radius: 20, life: 0.3 }); fx.ctx.cameraRig.shake(0.5, { pos: p, radius: 30 });
    const low = p.clone().setY(Math.max(fx.E.floor, p.y - 0.9 * k)); if (fx.E.near) fx.decals.add(DECAL.scorch, 2, low, UP, 3 * k, fx.E.ground, { alpha: 0.8, life: 60 }); fx.start('smoke_column', { pos: p, platform: P, scale: 1.1 * k, life: 9 }); fx.start('fire', { pos: low, platform: P, scale: 0.9 * k, life: 7 });
    for (let i = 1; i < 10; i++) fx.later(i * rr(0.09, 0.2), () => { fx.env(p, P); const c = ball(new Vector3()).multiplyScalar(0.7 * k).add(p); fork(fx, c, 2, 1.3 * k * (1 - i / 14), false, P, 0.08, 0.026); sparks(fx, K.violet, 8, c, n, 1, 2, 7); glow(fx, T.knot, c, 0.55 * k, 11, 0.07); });
  },
  /** An insulator stack shatters: glazed shards, a rain of sparks from the bare end. */
  feeder_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; sparks(fx, K.violet, 46, p, UP, 2, 3, 12, 1.4 * k); sparks(fx, K.flange, 26, p, DOWN, 1.2, 2, 9, 1.2 * k); glow(fx, T.core, p, 1.1 * k, 44, 0.07, WHITE); glow(fx, T.knot, p, 1.5 * k, 15, 0.13); glow(fx, T.glow, p, 2.2 * k, 1.1, 0.15, VIOLET); fork(fx, p, 6, 2.2 * k, false, P, 0.15, 0.045);
    for (let i = 0, m = fx.count(16); i < m; i++) { ball(_d).multiplyScalar(rr(4, 9)); _d.y += 1.5; fx.debris.spawn('stone', p, _d, { platform: P, size: rr(0.8, 2.3) * k, spin: 22, color: GLAZE, life: 11 }); } burst(fx, T.rust, 6, p, UP, 2, 1, 4, 2 * k); burst(fx, T.chips, 8, p, UP, 2, 3, 8, 1.8 * k); burst(fx, T.smokePuff, 5, p, UP, 1, 0.6, 2.2, 2.4 * k); plates(fx, 3, p, UP, 3, 7, 0.25, 0.5, P, [0.2, 0.21, 0.22]);
    fx.light(p, { color: VIOLET_LIGHT, peak: 170 * k, radius: 20, life: 0.26 }); fx.ctx.cameraRig.shake(0.35, { pos: p, radius: 26 }); fx.start('smoke_column', { pos: p, platform: P, scale: 0.6 * k, life: 5 }); fx.start('spark_shower', { pos: p, dir: DOWN, platform: P, scale: 0.8 * k, life: 1.6 }); for (let i = 1; i < 8; i++) fx.later(i * rr(0.08, 0.2), () => { fork(fx, p, 2, 1.2 * k * (1 - i / 11), false, P, 0.07, 0.024); fx.env(p, P); glow(fx, T.knot, p, 0.5 * k, 11, 0.06); });
  },
  /** Six tonnes of container on ballast. pos: middle of its foot; width, length of the foot. */
  container_drop_dust: (fx, s) => {
    const k = s.k, p = s.pos, hw = (s.o?.width ?? 2.4 * k) / 2, hl = (s.o?.length ?? 4.4 * k) / 2; fx.E.sun = openSun(fx, p, 4);
    for (let i = 0, m = fx.count(24); i < m; i++) { const a = ((i + rnd()) / m) * 6.283, ca = Math.cos(a), sa = Math.sin(a), q = Math.min(hw / Math.max(1e-3, Math.abs(ca)), hl / Math.max(1e-3, Math.abs(sa))); _p.set(p.x + ca * q, p.y + 0.12, p.z + sa * q); _d.set(ca, rr(0.03, 0.22), sa).multiplyScalar(rr(4, 9)); puff(fx, i % 6 ? T.dust : T.hang, _p, _d, (i % 6 ? 1.4 : 0.85) * k); if (i % 5 === 0) burst(fx, T.grit, 1, _p, _s.set(ca, 0.9, sa).normalize(), 0.3, 3, 8, 1.6 * k); if (i % 7 === 0) sparks(fx, K.flange, 7, _p, _s.set(ca, 0.12, sa).normalize(), 0.2, 5, 14, 1.1); }
    stones(fx, 14, _p.copy(p).setY(p.y + 0.2), UP, 0.95, 3, 8, 0.7, 1.6, s.platform, 8); fx.ctx.cameraRig.shake(0.5 * Math.min(1.3, k), { pos: p, radius: 26 }); fx.light(_p.setY(p.y + 0.6), { color: HOT, peak: 60, radius: 9, life: 0.1 });
  },
  /** One signal lamp goes: it flares, the glass falls, a wisp. color: what it showed. */
  lamp_die: (fx, s) => { const k = s.k, c = s.color ? [...s.color] : RED; glow(fx, T.core, s.pos, 0.35 * k, 26, 0.09, c); glow(fx, T.rays, s.pos, 0.7 * k, 9, 0.1, c); glow(fx, T.glow, s.pos, 1.1 * k, 1.1, 0.22, c); sparks(fx, K.fine, 14, s.pos, DOWN, 1.3, 1, 4.5, 1.1 * k); sparks(fx, K.metal, 6, s.pos, s.n, 1, 2, 7, k); burst(fx, T.chips, 3, s.pos, DOWN, 1.2, 0.5, 2, 0.8 * k); burst(fx, T.smokePuff, 2, s.pos, UP, 0.6, 0.3, 1, 0.9 * k); fx.light(s.pos, { color: c, peak: 11 * k, radius: 8, life: 0.22 }); },
});

/** Direction of a strip on the ground, left in _s; its cross direction in _x. */
const strip = (e) => { _s.set(e.dir.x, 0, e.dir.z); if (_s.lengthSq() < 0.05) _s.set(0, 0, -1); _s.normalize(); _x.set(_s.z, 0, -_s.x); };
Object.assign(LOOP, {
  /**
   * Under a rolling wagon: follows its node, finds out by itself how fast and which way it goes. Dust and ballast from four wheels, sparks where the flanges
   * bite: a few on the straight, a sheet of them in a curve. Nothing while it stands.
   */
  wagon_dust: {
    setup(fx, e) { (e.vd ??= new Vector3()).set(0, 0, 0); e.bend = 0; e.sunU = 0; e.open = 1; },
    tick(fx, e, dt) {
      _d.subVectors(e.pos, e.prev).setY(0); const v = _d.length() / Math.max(1e-4, dt); if (v < 0.7 || v > 60) { if (e.light) dropLight(fx, e, 0.2); return; } /* stands, or was put somewhere else */ _d.multiplyScalar(1 / (v * dt)); if (e.vd.lengthSq() < 0.5) e.vd.copy(_d); const turn = Math.min(1, (1 - Math.min(1, e.vd.dot(_d))) * 60); e.vd.lerp(_d, Math.min(1, dt * 7)).normalize(); e.bend += (turn - e.bend) * Math.min(1, dt * (turn > e.bend ? 14 : 3));
      const g = fx.ctx.convoy.still ? YD : e.floor > -1e3 ? e.floor : e.pos.y, near = fx.ctx.camera.position.distanceToSquared(e.pos) < 2500, k = e.k, go = Math.min(1.6, v / 9); _x.set(e.vd.z, 0, -e.vd.x); if ((e.sunU -= dt) <= 0) { e.sunU = 0.3; e.open = openSun(fx, _p.copy(e.pos).setY(g), 4.4); } fx.E.reset(); fx.E.sun = e.open; fx.E.floor = g;
      /** A point at one of the wheels, in _p. Returns its side. */ const wheel = (h) => { const w = (rnd() * 4) | 0, sd = w & 2 ? 1 : -1; _p.copy(e.pos).addScaledVector(e.vd, (w & 1 ? 1 : -1) * AXLE * k + rr(-v * dt, 0)).addScaledVector(_x, sd * WHEEL * k); _p.y = g + h; return sd; };
      for (let n = every(e, dt, 13 * go * fx.q * e.lod); n > 0; n--) { const sd = wheel(0.12); _d.copy(e.vd).multiplyScalar(v * rr(0.05, 0.4)).addScaledVector(_x, sd * rr(0.6, 2.6)); _d.y = rr(0.2, 1.1); puff(fx, T.dust, _p, _d, rr(0.7, 1.25) * k); }
      e.acc2 += dt * 1.6 * go * fx.q * e.lod; while (e.acc2 > 1) { e.acc2 -= 1; _p.copy(e.pos).addScaledVector(e.vd, -3 * k).addScaledVector(_x, rr(-1.2, 1.2)); _p.y = g + rr(0.3, 1); _d.copy(e.vd).multiplyScalar(v * rr(0.15, 0.4)); _d.y = rr(0.2, 0.8); puff(fx, T.hang, _p, _d, 0.95 * k); }
      if (near) { e.acc3 += dt * 9 * go * fx.q; while (e.acc3 > 1) { e.acc3 -= 1; const sd = wheel(0.1); _s.set(e.vd.z * sd * 0.7 + e.vd.x * 0.3, 0.9, -e.vd.x * sd * 0.7 + e.vd.z * 0.3).normalize(); burst(fx, T.grit, 1, _p, _s, 0.4, 2, 5, 1.1); if (rnd() < 0.5) stones(fx, 1, _p, _s, 0.3, 2, 5, 0.5, 1.1, e.platform, 4); } }
      e.acc4 += dt * (26 + 230 * e.bend) * go * fx.q; let hot = 0; while (e.acc4 > 4) { e.acc4 -= 4; const sd = wheel(RAIL + 0.03); _s.copy(e.vd).multiplyScalar(-0.75).addScaledVector(_x, sd * rr(0, 0.5)).addScaledVector(UP, rr(0.12, 0.5)).normalize(); fx.E.vel.copy(e.vd).multiplyScalar(v * 0.5); sparks(fx, K.flange, 4, _p, _s, 0.08, 3, 9, 1); fx.E.vel.set(0, 0, 0); if (hot++ < 2) { glow(fx, T.rays, _p, rr(0.25, 0.5) * k, 9, 0.05, HOT); glow(fx, T.glow, _p, 0.7 * k, 1.1, 0.07, HOT); } }
      if (e.bend > 0.3) keepLight(fx, e, _p.copy(e.pos).setY(g + 0.4), HOT, 26 * e.bend, 7, 0.7); else if (e.light) dropLight(fx, e, 0.2);
    }, end(fx, e) { dropLight(fx, e, 0.2); } },
  /** Discharge crawling along a strip of live rail: pos in its middle at floor height, length along dir, width across. rate below 0.6 is the warning: ticks and small sparks. */
  live_arc: {
    setup(fx, e) { e.len ??= 4 * e.k; e.width ??= 1; e.u = rnd(); e.floorId = 0; },
    tick(fx, e, dt) {
      strip(e); const H = e.len / 2, W = e.width / 2, on = e.rate >= 0.6, P = e.platform, rails = W * 0.72; if (on && !e.floorId) e.floorId = fx.floor(5, e.pos, P, W * 1.04, H * 1.02, _s, 1e9); else if (!on && e.floorId) { fx.cutFloor(e.floorId, 0.12); e.floorId = 0; } if (fx.ctx.camera.position.distanceToSquared(e.pos) > 6400) { if (e.light) dropLight(fx, e, 0.1); return; }
      const sx = _s.x, sz = _s.z, cx = _x.x, cz = _x.z, lim = (u) => Math.max(-1, Math.min(1, u)), at = (u, side, h, out) => out.set(e.pos.x + sx * u * H + cx * side * rails, e.pos.y + h, e.pos.z + sz * u * H + cz * side * rails); e.u = (e.u + dt * (on ? 1.5 : 0.7)) % 1; const crews = on ? Math.min(6, 2 + Math.round(e.len / 3)) : 1;
      for (let n = every(e, dt, (on ? 15 : 9) * crews); n > 0; n--) { // each crew runs along the rail on its own beat, now and then one jumps across to the other rail
        const c = (rnd() * crews) | 0, way = c & 1 ? 1 : -1, u = ((e.u * way + c * 0.618 + 4) % 1) * 2 - 1, side = c & 2 ? 1 : -1; at(u, side, rr(0.05, 0.1), _a); if (on && rnd() < 0.22) at(lim(u + rr(-0.1, 0.1)), -side, 0.08, _q); else at(lim(u + (way * (on ? rr(0.5, 1.7) : rr(0.12, 0.4))) / H), side, rr(0.04, on ? 0.5 : 0.12), _q);
        fx.arcs.add(_a, _q, P, on ? rr(0.07, 0.15) : 0.05, on ? 0.034 : 0.014, on ? 0.28 : 0.08, VIOLET_LINE, on ? 2 : 1); glow(fx, T.knot, _q, on ? rr(0.2, 0.42) : 0.1, on ? 11 : 7, 0.06); if (on && rnd() < 0.5) { at(u, side, 0.35, _p); const o = glow(fx, T.bolt, _p, rr(0.18, 0.36), 9, 0.07); fx.puffs.axis(o, rr(-0.3, 0.3), 0.95, rr(-0.3, 0.3)); } if (rnd() < (on ? 0.6 : 0.35)) sparks(fx, K.violet, on ? 3 : 2, _q, UP, 0.9, 1.5, on ? 6.5 : 3); }
      if (on) { e.acc2 += dt * 5 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; at(rr(-1, 1), rnd() < 0.5 ? 1 : -1, 0.1, _w); _d.set(0, rr(0.3, 0.8), 0); puff(fx, T.smokeThin, _w, _d, 1.6); } keepLight(fx, e, at(Math.sin(e.t * 5.3) * 0.6, 0, 0.7, _p), VIOLET_LIGHT, 30 * Math.min(1.5, e.rate), 5 + H * 0.8, 0.75); } else if (e.light) dropLight(fx, e, 0.1);
    }, end(fx, e) { dropLight(fx, e, 0.12); if (e.floorId) fx.cutFloor(e.floorId, 0.12); e.floorId = 0; } },
  /** Something very heavy going into sand. pos/node: its nose at ground level; dir: the way it goes; scale 1 is an engine 4 m wide; rate falls as it slows. */
  sand_plume: {
    tick(fx, e, dt) {
      strip(e); const k = e.k, r = e.rate * Math.min(1, 0.3 + e.t / 0.35) * (isFinite(e.life) ? Math.min(1, (e.life - e.t) / (e.life * 0.45)) : 1), W = (e.width ?? 4 * k) / 2; fx.E.slow = 1.2;
      const from = (back) => { const sd = rnd() < 0.5 ? 1 : -1; _p.copy(e.pos).addScaledVector(_x, sd * W * rr(0.5, 1.1)).addScaledVector(_s, rr(-back, 0.6) * k); _p.y += rr(0, 0.5) * k; return sd; };
      for (let n = every(e, dt, 26 * r * (0.4 + 0.6 * fx.q)); n > 0; n--) { const sd = from(5); _d.copy(_x).multiplyScalar(sd * rr(2.5, 8.5)).addScaledVector(_s, rr(1, 8)); _d.y = rr(4, 11) * Math.sqrt(k); puff(fx, T.sand, _p, _d, k * rr(0.8, 1.25)); }
      e.acc2 += dt * 13 * r * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; const sd = from(1); _d.copy(_x).multiplyScalar(sd * rr(3, 9)).addScaledVector(_s, rr(4, 12)); _d.y = rr(6, 13); const o = puff(fx, T.sandJet, _p, _d, k * rr(0.8, 1.3)), l = _d.length(); fx.puffs.axis(o, _d.x / l, _d.y / l, _d.z / l); }
      e.acc3 += dt * 6 * r * fx.q; while (e.acc3 > 1) { e.acc3 -= 1; from(9); _d.set(rr(-2, 2), rr(1.5, 5), rr(-2, 2)); puff(fx, T.sandVeil, _p, _d, k); } e.acc4 += dt * 16 * r; while (e.acc4 > 1) { e.acc4 -= 1; from(3); sparks(fx, K.blast, 3, _p, UP, 0.9, 4, 12, 1.6); } fx.E.slow = 1;
    } },
  /** A lamp that wants to be seen in daylight: a slow halo round a signal. Red unless told. */
  signal_flare: { tick(fx, e, dt) { const c = e.color ?? RED, q = (0.75 + 0.25 * Math.sin(e.t * 9)) * Math.min(1, e.t / 0.12); fx.dot(e.pos, 0.95 * e.k, 1.1 * q, c); fx.dot(e.pos, 0.3 * e.k, 6 * q, c); keepLight(fx, e, e.pos, c, 9 * e.k * q, 6, 0); }, end(fx, e) { dropLight(fx, e, 0.15); } },
});

/** Discharges that live for a tenth of a second. Pooled, no objects per arc; drawn with the other lines. */
export class Arcs {
  constructor(fx, n = 96) { this.fx = fx; this.cur = 0; this.slots = Array.from({ length: n }, () => ({ on: false, t: 0, life: 0.1, a: new Vector3(), b: new Vector3(), P: null, w: 0.03, amp: 0.2, c: VIOLET_LINE, n: 1, seed: 0 })); }
  get live() { let n = 0; for (const s of this.slots) if (s.on) n++; return n; }
  /** From a to b (copied). w width and amp swing in metres, c an HDR colour (kept by reference), n strands. */
  add(a, b, platform, life, w, amp, c = VIOLET_LINE, n = 1) { const s = this.slots[this.cur]; this.cur = (this.cur + 1) % this.slots.length; s.on = true; s.t = 0; s.life = life; s.P = platform ?? null; if (s.P) { s.P.toLocal(a, s.a); s.P.toLocal(b, s.b); } else { s.a.copy(a); s.b.copy(b); } s.w = w; s.amp = amp; s.c = c; s.n = n; s.seed = rnd() * 40; }
  draw(dt, L) {
    const time = this.fx.uniforms.uTime.value; for (const s of this.slots) {
      if (!s.on) continue; s.t += dt; if (s.t >= s.life || (s.P && !s.P.enabled)) { s.on = false; continue; } _a.copy(s.a); _b.copy(s.b); if (s.P) { s.P.toWorld(s.a, _a); s.P.toWorld(s.b, _b); } const u = s.t / s.life, g = (1 - u * u) * (0.75 + 0.25 * Math.sin(time * 90 + s.seed)), c = s.c;
      L.add(LINE.streak, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, s.w * 9, s.w * 9, c[0] * 0.035 * g, c[1] * 0.035 * g, c[2] * 0.035 * g, 0, 0, 0, 0.3); for (let i = 0; i < s.n; i++) { const f = g * (i ? 0.45 : 1); L.add(LINE.arc, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, s.w * (i ? 0.55 : 1), s.w * (i ? 0.4 : 0.7), c[0] * f, c[1] * f, c[2] * f, s.seed + i * 5.3, time, s.amp * (1 + 0.35 * i), 0.03); }
    }
  }
  clear() { for (const s of this.slots) { s.on = false; s.P = null; } }
}

/**
 * Chains. Between `from` (point or Object3D, or `node`) and `to` (point or Object3D). slack 0..1: how far it sags; 0 is bar-tight and trembles for a moment;
 * `sag` instead is metres of it per metre of chain, `length` in metres lets it follow from the distance. It lies on the ground where it touches it. stop() lets it fall and go; snap() breaks it:
 * the links fly. Links are bodies, one draw call for all chains.
 */
const PITCH = 0.15, MAX = 170;
export class Chains {
  constructor(fx) { this.fx = fx; this.list = []; this.free = []; }
  spawn(o) {
    const c = this.free.pop() ?? { a: new Vector3(), b: new Vector3(), la: new Vector3(), gen: 0 }, g = ++c.gen, self = this; c.on = true; c.dying = 0; c.t = 0; c.node = c.toNode = null; c.k = 1; c.want = 0.35; c.len = 0; c.sag = -1; c.buzz = 0; c.chk = 0; c.floor = -1e4; c.life = Infinity; c.la.set(0, 0, 0); c.b.set(0, 0, 0); this._set(c, o); c.slack = c.want; c.buzz = 0; this._ends(c); if (!(o.to ?? o.target ?? o.end)) c.b.copy(c.a).setY(c.a.y - 1.5); this.list.push(c); const mine = () => c.gen === g && c.on;
    return { get alive() { return mine() && !c.dying; }, set(v = {}) { if (mine() && !c.dying) self._set(c, v); return this; }, stop() { if (mine() && !c.dying) self._fall(c); }, snap() { if (mine() && !c.dying) { self._snap(c); self._drop(c); } } };
  }
  _set(c, o) {
    if (o.node !== undefined) { c.node = o.node; c.la.set(0, 0, 0); } if (o.offset) c.la.copy(o.offset); const from = o.from ?? o.pos, to = o.to ?? o.target ?? o.end; if (from?.isObject3D) c.node = from; else if (from) { c.a.copy(from); if (c.node) { c.node.updateWorldMatrix(true, false); c.node.worldToLocal(c.la.copy(from)); } }
    if (to?.isObject3D) c.toNode = to; else if (to) { c.toNode = null; c.b.copy(to); } if (o.scale !== undefined) c.k = o.scale; if (o.length !== undefined) c.len = o.length; if (o.sag !== undefined) { if (o.sag < 0.03 && c.sag >= 0.03) c.buzz = 0.5; c.sag = o.sag; } if (o.life !== undefined) c.life = c.t + o.life; if (o.slack !== undefined) { if (o.slack < 0.05 && c.want >= 0.05) c.buzz = 0.5; c.want = Math.max(0, o.slack); }
  }
  _ends(c) { if (c.node) { c.node.updateWorldMatrix(true, false); c.a.copy(c.la).applyMatrix4(c.node.matrixWorld); } if (c.toNode) { c.toNode.updateWorldMatrix(true, false); c.b.setFromMatrixPosition(c.toNode.matrixWorld); } }
  /** Let go of the nodes: they may be gone in the next moment. */
  _fall(c, held = true) { if (held) this._ends(c); c.dying = 1e-3; c.node = c.toNode = null; }
  _snap(c) { const fx = this.fx, P = c.a.clone(); this._ends(c); for (let i = 0; i < 14; i++) { P.lerpVectors(c.a, c.b, (i + rnd()) / 14); _d.subVectors(i < 7 ? c.a : c.b, P).normalize().multiplyScalar(rr(1, 6)); _d.x += rr(-2, 2); _d.y += rr(0.5, 4); _d.z += rr(-2, 2); fx.debris.spawn('link', P, _d, { size: c.k, spin: 24, life: 5 }); } P.lerpVectors(c.a, c.b, 0.5); fx.env(P, null); sparks(fx, K.metal, 24, P, UP, 2, 3, 12, 1.1); glow(fx, T.rays, P, 0.7, 12, 0.07, HOT); fx.light(P, { color: HOT, peak: 26, radius: 6, life: 0.1 }); }
  _drop(c) { c.on = false; c.gen++; c.node = c.toNode = null; const i = this.list.indexOf(c); if (i >= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); this.free.push(c); } }
  /** The chain nearest to p, within d metres of its loose end. */
  near(p, d) { let best = null, m = d * d; for (const c of this.list) { if (c.dying) continue; const q = c.b.distanceToSquared(p); if (q < m) { m = q; best = c; } } return best; }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i]; c.t += dt; if (!c.dying) { const gone = (c.node && !alive(c.node)) || (c.toNode && !alive(c.toNode)); if (gone || c.t > c.life) this._fall(c, !gone); } if (c.dying && (c.dying += dt) > 0.9) { this._drop(c); continue; }
      const want = c.dying ? 1.2 : c.want; c.slack += (want - c.slack) * Math.min(1, dt * (want < c.slack ? 22 : 7)); c.buzz = Math.max(0, c.buzz - dt); if ((c.chk -= dt) <= 0) { c.chk = 0.15; this._ends(c); _p.lerpVectors(c.a, c.b, 0.5); _p.y = Math.max(c.a.y, c.b.y) + 0.1; c.floor = floorUnder(this.fx.ctx.physics, _p, 14).y; }
      if (c.dying) { const q = 15 * c.dying * dt; c.a.y = Math.max(Math.min(c.a.y, c.floor + 0.05), c.a.y - q); c.b.y = Math.max(Math.min(c.b.y, c.floor + 0.05), c.b.y - q); }
    }
  }
  /** Between debris.begin() and end(). */
  bodies() {
    const D = this.fx.debris, time = this.fx.uniforms.uTime.value; for (const c of this.list) {
      this._ends(c); const L = c.a.distanceTo(c.b); if (!(L > 0.05) || !isFinite(L)) continue; let sag = c.len > 0 && !c.dying ? (c.len > L ? Math.sqrt(0.375 * L * (c.len - L)) : 0) : c.sag >= 0 && !c.dying ? c.sag * L : c.slack * (0.35 + L * 0.13); const n = Math.min(MAX, Math.max(2, Math.ceil((L + (2.67 * sag * sag) / L) / (PITCH * c.k)))), amp = c.buzz * 0.1 * Math.min(1, L / 6), k = c.dying ? c.k * Math.min(1, (0.9 - c.dying) / 0.25) : c.k, low = Math.min(c.floor, c.a.y, c.b.y) + 0.035; _x.subVectors(c.b, c.a); perp(_s.copy(_x).normalize(), _w); let px = 0, py = 0, pz = 0;
      for (let i = 0; i <= n; i++) { const u = i / n, wave = amp * Math.sin(u * 9.42 + time * 70) * Math.sin(u * 3.1416); _p.copy(c.a).addScaledVector(_x, u).addScaledVector(_w, wave); _p.y = Math.max(low, _p.y - 4 * sag * u * (1 - u) + wave * 0.6); if (i) { _d.set(_p.x - px, _p.y - py, _p.z - pz); const l = _d.length(); if (l > 1e-5) { _d.multiplyScalar(1 / l); _q.set((px + _p.x) / 2, (py + _p.y) / 2, (pz + _p.z) / 2); D.put('link', _q, _d, k, i & 1 ? 1.5708 : 0); } } px = _p.x; py = _p.y; pz = _p.z; }
    }
  }
  clear() { while (this.list.length) this._drop(this.list[this.list.length - 1]); }
}
const alive = (n) => { let o = n; while (o.parent) o = o.parent; return !!o.isScene; };
