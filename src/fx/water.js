// Part eight: the Cut. Splashes, wakes, races, falls, foam, bubbles, mist; rounds into water, stone, oak and mud.
// Templates and recipes (same signatures as effects.js), Surface (what lies on the water: rings, races, curls, wakes, wet walls; telegraph types 12 to 18, drawn in the shader chunk watergl.js) and drawWater (falling water, line type 15). What plays by itself is in cut.js, the Receiver's green in tag.js.
// Night: black water, white foam. Everything flat stays flat, below the knee, so that whoever comes down a race is seen from the hips up; what stands up out of it (the front, the mouth, a splash) is thin or short.
import { Vector3 } from 'three'; import { LODESTAR, WASH } from '../world/layout.js';
import { cone, disc, perp, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, glow, puff, sparks } from './effects.js';
import { DECAL } from './marks.js';
import { LINE } from './lines.js';
import { clods, jets, plates } from './town.js';
import './pit.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _s = new Vector3(), _x = new Vector3(), _y = new Vector3(), _a = new Vector3(), _b = new Vector3(), _l = new Vector3(), _col = [0, 0, 0];
const FOAM = [0.82, 0.89, 0.92], CLEAR = [0.44, 0.52, 0.56], VAPOUR = [0.80, 0.86, 0.92], MUD = [0.085, 0.066, 0.048], CRUST = [0.70, 0.70, 0.68], OAK = [0.16, 0.115, 0.075], LAMP = [1, 0.78, 0.5];

Object.assign(T, {
  /** Water thrown up in tongues: the body of every splash. */
  spray: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.17, 0.28], grow: [1.8, 2.5], ease: 2.6, life: [0.3, 0.55], alpha: 0.85, out: 0.35, tint: FOAM, vary: 0.06, emit: 0, drag: 1.7, rise: -12, wind: 0.1, mode: 1, aspect: 1.6, floor: false, soft: 0.12 },
  drops: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.1, 0.19], grow: [1.6, 2.3], life: [0.35, 0.7], alpha: 0.85, out: 0.5, tint: FOAM, vary: 0.06, emit: 0, drag: 0.9, rise: -13, wind: 0.1, floor: false, soft: 0.1 },
  /** One drop on its way down, drawn out. */
  bead: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.022, 0.04], grow: 1, life: [0.35, 0.6], alpha: 0.75, out: 0.8, tint: FOAM, emit: 0, drag: 0.3, rise: -14, wind: 0, mode: 1, aspect: 2.2, rot: 0, floor: false, soft: 0.05, low: 1 },
  /** Beaten water: white, dense, it falls back. */
  spume: { sheet: S.smoke, size: [0.17, 0.3], grow: [1.9, 2.6], ease: 2.4, life: [0.26, 0.5], alpha: 0.5, in: 0.04, out: 0.25, outPow: 1.4, tint: [...FOAM], vary: 0.05, drag: 2.4, rise: -5, wind: 0.2, turb: 1.2, erode: -2.2, spin: 1, soft: 0.35, frame0: [10, 24], frames: 38, floor: false },
  /** What hangs in the air afterwards. */
  damp: { sheet: S.smoke, size: [0.5, 0.85], grow: [2, 2.8], ease: 1.8, life: [0.8, 1.5], alpha: 0.13, in: 0.12, out: 0.3, outPow: 1.4, tint: [...VAPOUR], vary: 0.05, drag: 1.4, rise: 0.05, wind: 0.8, turb: 0.6, erode: -3, spin: 0.3, soft: 0.9, frame0: [10, 22], frames: 38, floor: false, low: 1 },
  /** Lies on a pound, much wider than high. */
  mist: { sheet: S.smoke, size: [2.6, 4], grow: [1.3, 1.6], ease: 1.1, life: [6, 9], alpha: 0.06, in: 0.3, out: 0.5, outPow: 1.2, tint: [...VAPOUR], vary: 0.05, drag: 0.5, rise: 0, wind: 1.2, turb: 0.08, erode: -3.4, spin: 0, rot: 0.06, aspect: [0.24, 0.36], soft: 0.5, frame0: [8, 26], frames: 26, floor: false, low: 1 },
  /** A bubble that has come up and lies there for a moment: a ring of light seen from above. */
  bubble: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.07, 0.16], grow: [1.2, 1.7], life: [0.25, 0.7], alpha: 0.7, in: 0.1, out: 0.6, tint: FOAM, emit: 0, drag: 2, wind: 0, floor: false, soft: 0.02, mode: 2 },
  mudJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.15, 0.26], grow: [1.7, 2.3], ease: 2.8, life: [0.28, 0.5], alpha: 0.98, out: 0.4, tint: MUD, vary: 0.2, drag: 1.9, rise: -12, wind: 0, mode: 1, aspect: 1.4, floor: false, soft: 0.12 },
  mudDrop: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.08, 0.16], grow: [1.5, 2.1], life: [0.35, 0.65], alpha: 0.98, out: 0.55, tint: MUD, vary: 0.2, drag: 1, rise: -14, wind: 0, floor: false, soft: 0.1 },
  /** Wet stone gives little dust, and that is grey. */
  crust: { sheet: S.dust, size: [0.09, 0.15], grow: [2.3, 3], ease: 2.6, life: [0.4, 0.75], alpha: 0.3, in: 0.03, out: 0.25, outPow: 1.5, tint: CRUST, vary: 0.08, drag: 3.6, rise: -0.6, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.6, framePow: 0.8 },
  crustJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.11, 0.18], grow: [1.8, 2.4], ease: 3, life: [0.18, 0.32], alpha: 0.92, out: 0.35, tint: CRUST, drag: 3, rise: -7, wind: 0.1, mode: 1, aspect: 1.5, floor: false, soft: 0.15 },
  crustBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.06, 0.12], grow: [1.8, 2.5], life: [0.3, 0.6], alpha: 1, out: 0.5, tint: CRUST, vary: 0.15, drag: 1.4, rise: -11, wind: 0.1, floor: false, soft: 0.1 },
  oakBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.07, 0.14], grow: [1.8, 2.5], life: [0.3, 0.6], alpha: 1, out: 0.5, tint: OAK, vary: 0.25, drag: 1.3, rise: -11, wind: 0.1, floor: false, soft: 0.1 },
});
/** How fast the head of a race comes down its lane (m/s), and how long its foam lasts when it has stopped (s): the same as src/convoy/water/surface.js draws by. */ const HEAD = WASH.front, GONE = WASH.foam;
/** What shines because it is wet: cut.js gives these the light the eye adds at night. */
const WET = [T.spray, T.drops, T.bead, T.bubble], HAZY = [T.spume, T.damp, T.mist].map((t) => [t, [...t.tint]]);
/** glow: emission for solid water; gain: multiplies the tint of what is lit like smoke. */
export function wetLight(glowBy, gain) { for (const t of WET) t.emit = glowBy; for (const [t, c] of HAZY) for (let i = 0; i < 3; i++) t.tint[i] = c[i] * gain; }

// ── where the water is
/** The water over or under a world point, or null. Its surface is at levelOf(w). Nothing but the Cut and the ice works has any. */
export function waterNear(fx, p) { const c = fx.ctx, W = c.physics.waters; if (c.convoy.train < 8 || !W) return null; for (const w of W.list) { if (!w.platform.enabled) continue; w.platform.toLocal(p, _l); if (_l.y > w.bed - 1.2 && _l.y < w.level + 16 && W._over(w, _l)) return w; } return null; }
export const levelOf = (w) => w.platform.position.y + w.level;
/** World height of the surface at p, -Infinity where there is none. */
export function levelAt(fx, p) { if (fx.ctx.convoy.train === 12) return aboard(fx, p) ? -Infinity : LODESTAR.sea; const w = waterNear(fx, p); return w ? levelOf(w) : -Infinity; }
/** Within the hull of the Lodestar: under her deck there is no sea. */ const aboard = (fx, p) => { for (const P of (fx.ship ??= fx.ctx.convoy.trainCars(12))) if (Math.abs(p.z - P.position.z) <= P.size[2] / 2) return p.x > P.position.x + P.def.sides[0] && p.x < P.position.x + P.def.sides[1]; return false; };
/** Put p on the surface if it is within d metres of one. */
function onto(fx, p, d = 1.6) { const w = waterNear(fx, p); if (!w) return null; const y = levelOf(w); if (Math.abs(p.y - y) > d) return null; p.y = y + 0.02; return w; }

// ── building blocks
const brief = (e, t) => { if (!isFinite(e.life)) e.life = e.t + t; };
const flat = (fx, o, n = UP) => { if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, n.x, n.y, n.z); } return o; };
/** A crown: tongues of water in a circle r metres out, leaning out by `lean`. */
function crown(fx, t, n, p, r, v, lean, k) { for (let i = 0, m = fx.count(n); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _v.set(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize(); _w.set(p.x + Math.cos(a) * r, p.y + 0.05, p.z + Math.sin(a) * r); _d.copy(_v).multiplyScalar(v * rr(0.65, 1.2)); fx.puffs.axis(puff(fx, t, _w, _d, k * rr(0.75, 1.25)), _v.x, _v.y, _v.z); } }
/** One standing tongue. */
function tongueUp(fx, t, p, dir, v, k) { _d.copy(dir).multiplyScalar(v); _w.copy(p).addScaledVector(dir, 0.22 * k); fx.puffs.axis(puff(fx, t, _w, _d, k), dir.x, dir.y, dir.z); }
/** How far an effect goes: `to`, else dir and length. Leaves the way in e.dir and the metres in e.len. */
function lane(e, def, len) { if (e.given) { _s.subVectors(e.to, e.pos); const l = _s.length(); if (l > 0.1) { e.len = l; e.dir.copy(_s).multiplyScalar(1 / l); } } else if (!e.aimed && !e.out) e.dir.copy(def); e.len ??= len * e.k; if (e.platform) e.platform.dirToLocal(e.dir, e.ldir); else e.ldir.copy(e.dir); }
const FWD = new Vector3(0, 0, -1), across = (d, out) => out.set(-d.z, 0, d.x).normalize();
const near = (fx, p, d) => fx.ctx.camera.position.distanceToSquared(p) < d * d;

Object.assign(FX, {
  // ── bodies and rounds in water
  /** A hand, a foot, a piece of wreckage. scale 1: a boot. */
  splash_small: (fx, s) => { const k = s.k, p = s.pos.clone(), w = onto(fx, p); crown(fx, T.spray, 5, p, 0.1 * k, 2.4 * Math.sqrt(k), 0.7, 0.62 * k); burst(fx, T.drops, 4, p, UP, 0.6, 1.4, 3.6, 0.6 * k, 0.1 * k); if (rnd() < 0.5) burst(fx, T.spume, 1, p, UP, 0.5, 0.5, 1.5, 0.6 * k); fx.surf.ring(p, { w, P: s.platform, r: 0.85 * k + 0.35, life: 0.9 + 0.3 * k, alpha: 0.75, n: 2 }); },
  /** A body, a crate, a robot. scale 1: somebody who has jumped off a quay. It opens, it closes, and then the middle jumps up again. */
  splash_big: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, w = onto(fx, p, 3), rk = Math.sqrt(k); crown(fx, T.spray, 15, p, 0.42 * k, 5.6 * rk, 0.62, 1.75 * k); crown(fx, T.spray, 8, p, 0.2 * k, 7 * rk, 0.2, 1.5 * k); crown(fx, T.drops, 12, p, 0.4 * k, 5.4 * rk, 0.75, 1.3 * k); burst(fx, T.spume, 6, p, UP, 0.7, 1.2, 4, 1.7 * k, 0.4 * k); burst(fx, T.damp, 2, p, UP, 0.8, 0.5, 1.6, 1.3 * k, 0.4 * k);
    fx.surf.ring(p, { w, P, r: 3.2 * k, life: 2, alpha: 1, n: 3 }); fx.later(0.16, () => fx.surf.ring(p, { w, P, r: 2.2 * k, life: 1.7, alpha: 0.8, n: 2 })); fx.surf.patch(p, { w, P, r: 1.25 * k, life: 1.9 }); fx.later(0.24, () => { fx.env(p, P); if (w) p.y = levelOf(w) + 0.02; crown(fx, T.spray, 4, p, 0.08 * k, 5.2 * rk, 0.1, 1.2 * k); burst(fx, T.drops, 5, p, UP, 0.3, 2, 5, 1.1 * k); });
  },
  /** A round goes in: a thin plume as high as the round is heavy, and a ring. */
  impact_water: (fx, s) => {
    const k = s.k, dim = s.o?.dim ?? 1, p = s.pos.clone(), w = onto(fx, p, 0.6), few = near(fx, p, 28) ? 1 : 0.6; _q.set(rr(-0.08, 0.08), 1, rr(-0.08, 0.08)).normalize(); tongueUp(fx, T.spray, p, _q, 5.2 * Math.sqrt(k), 1.15 * k); if (dim > 0.5) { tongueUp(fx, T.spray, p, _q, 3.2 * Math.sqrt(k), 1.35 * k); crown(fx, T.spray, 3 * few, p, 0.05, 2.2, 0.75, 0.55 * k); }
    burst(fx, T.drops, 4 * few * dim + 0.5, p, UP, 0.28, 2, 5.6 * Math.sqrt(k), 0.6 * k); fx.surf.ring(p, { w, P: s.platform, r: 0.55 + 0.45 * k, life: 1.1, alpha: dim > 0.5 ? 0.95 : 0.6, n: dim > 0.5 ? 2 : 1 });
  },
  // Dressed stone, white with crust and wet: chips and a grey breath, a spark or two, a pale scar.
  impact_stone: (fx, s) => { const k = s.k, dim = s.o?.dim ?? 1; glow(fx, T.core, s.pos, 0.11 * k, 18 * dim, 0.04, HOT); sparks(fx, K.fine, 5 * dim, s.pos, s.n, 0.8, 2, 9, 0.85 * k); jets(fx, T.crustJet, 2, s.pos, s.n, 0.2, 2.5, 5, 1.05 * k); burst(fx, T.crust, 2 * dim + 0.5, s.pos, s.n, 0.35, 1, 3, k); burst(fx, T.crustBits, 4, s.pos, s.n, 0.6, 2, 6, 0.9 * k); if (rnd() < 0.35 * dim) clods(fx, 1, s.pos, s.n, 0.7, 2, 5, 0.3, 0.7, s.platform, CRUST, 6); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.2, 0.3) * k, s.platform, { tint: [0.80, 0.79, 0.76] }); },
  /** The bed of a drained pound: it slaps, and closes again. */
  impact_mud: (fx, s) => { const k = s.k; jets(fx, T.mudJet, 3, s.pos, s.n, 0.3, 2.4, 5, 0.95 * k); burst(fx, T.mudDrop, 5, s.pos, s.n, 0.5, 1.8, 5, 0.9 * k); if (rnd() < 0.5) burst(fx, T.drops, 1, s.pos, s.n, 0.5, 1.5, 3.5, 0.5 * k); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.18, 0.28) * k, s.platform, { tint: MUD, life: 25 }); },
  /** Something heavy comes down in it. */
  mud_splat: (fx, s) => { const k = s.k, p = s.pos; crown(fx, T.mudJet, 9, p, 0.2 * k, 3.6 * Math.sqrt(k), 0.95, 1.2 * k); burst(fx, T.mudDrop, 9, p, UP, 0.85, 1.5, 5, 1.2 * k, 0.2 * k); if (k > 0.9) { crown(fx, T.spray, 3, p, 0.25 * k, 2.6, 1, 0.6 * k); clods(fx, 3, _q.copy(p).setY(p.y + 0.1), UP, 0.9, 1.5, 4, 0.6, 1.3, s.platform, MUD, 5); } if (fx.E.ground && fx.E.near) fx.decals.add(DECAL.salt, 2, p, UP, 0.8 * k, fx.E.ground, { tint: MUD, alpha: 0.8, life: 25 }); },

  // ── gates
  /** The plate rings: the same amber star as every plate in the game, and its rack jumps. */
  paddle_ping: (fx, s) => { FX.plate_ping(fx, s); sparks(fx, K.metal, 5, s.pos, s.n, 1, 1.5, 6, 0.9 * s.k); burst(fx, T.drops, 3, s.pos, DOWN, 0.9, 0.4, 1.6, 0.4 * s.k, 0.15); },
  /** A flat fan of water out of a slit: a leaf that starts to move, a joint under pressure. normal: out of it. */
  gate_spray: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform, n = s.n.clone(); if (Math.abs(n.y) > 0.9) n.set(0, 0, -1); across(n, _x); const side = _x.clone(); for (let j = 0; j < 4; j++) fx.later(j * 0.07, () => { fx.env(p, P); fx.E.floor = -1e4; for (let i = 0, m = fx.count(5); i < m; i++) { const a = rr(-1.1, 1.1); _v.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)); _v.y += rr(0.05, 0.45); _v.normalize(); tongueUp(fx, T.spray, p, _v, rr(4, 8) * (1 - j * 0.15), 0.95 * k); } burst(fx, T.drops, 3, p, n, 0.7, 2, 6, 0.8 * k); if (j < 2) burst(fx, T.spume, 1, p, n, 0.5, 1.5, 4, k); }); },
  /** A float is pulled under for a moment, or a diver moves below it. */
  float_bob: (fx, s) => { const k = s.k, p = s.pos.clone(), w = onto(fx, p); crown(fx, T.spray, 3, p, 0.14 * k, 1.3, 0.6, 0.4 * k); burst(fx, T.bubble, 3, p, UP, 1, 0.1, 0.3, k, 0.15 * k); for (let i = 0; i < 2; i++) fx.later(i * 0.28, () => fx.surf.ring(p, { w, P: s.platform, r: 1.1 * k, life: 1.3, alpha: 0.7 - 0.2 * i, n: 1 })); },
  /**
   * A barge takes the ground, or lifts off it. pos: the middle of her at the water (or her deck: it finds the surface), dir: along her, width 5, length 18; ground: mud comes up with it.
   */
  barge_wash: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, w = onto(fx, p, 3), d = _a.copy(s.d); d.y = 0; if (d.lengthSq() < 0.1) d.set(0, 0, 1); d.normalize(); across(d, _x); const W = (s.o?.width ?? 5 * k) / 2 + 0.1, L = (s.o?.length ?? 18 * k) / 2 + 0.1, per = 2 * (W + L), mud = !!s.o?.ground; for (let i = 0, m = fx.count(Math.min(34, per * 0.9)); i < m; i++) {
      const u = ((i + rnd()) / m) * per; let x, z, nx = 0, nz = 0; if (u < 2 * L) { x = i % 2 ? W : -W; z = u - L; nx = Math.sign(x); } else { x = (u - 2 * L) * 2 - W; x = Math.max(-W, Math.min(W, x)); z = i % 2 ? L : -L; nz = Math.sign(z); } _p.copy(p).addScaledVector(_x, x).addScaledVector(d, z); _v.copy(_x).multiplyScalar(nx).addScaledVector(d, nz); _v.y = rr(0.5, 1.3); _v.normalize();
      tongueUp(fx, mud && i % 3 === 0 ? T.mudJet : T.spray, _p, _v, rr(1.4, 3.4), rr(0.7, 1.2)); if (i % 4 === 0) puff(fx, T.spume, _p, _d.set(_v.x * 1.5, 0.6, _v.z * 1.5), 1.3); if (i % 5 === 0) fx.surf.ring(_p, { w, P, r: rr(1, 1.7), life: 1.6, alpha: 0.7, n: 2 }); }
  },
  /** The end of a chain that has parted, for whoever has no handle of it: links, sparks, drops. A `grapnel_chain` does it itself with snap(). */
  hook_snap: (fx, s) => { const k = s.k; sparks(fx, K.metal, 22, s.pos, s.n, 1.8, 3, 11, 1.1 * k); glow(fx, T.rays, s.pos, 0.75 * k, 12, 0.07, HOT); burst(fx, T.drops, 7, s.pos, s.n, 1.8, 1.5, 5, 0.7 * k); for (let i = 0, m = fx.count(7); i < m; i++) { cone(s.n, 1.6, _v); _d.copy(_v).multiplyScalar(rr(1.5, 5.5)); _d.y += 1.5; fx.debris.spawn('link', s.pos, _d, { platform: s.platform, size: k, spin: 24, life: 5 }); } fx.light(s.pos, { color: HOT, peak: 22 * k, radius: 6, life: 0.1 }); },
  /** A robot shorts out in the water: light under the surface, arcs that run over it, a cough of steam, and after a while one last bubble. */
  drowned_arc: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, w = onto(fx, p, 4), ice = [0.42, 0.86, 1]; if (w) fx.surf.ring(p, { w, P, r: 1.8 * k, life: 1.4, alpha: 0.9, n: 3 }); const crackle = (i) => { fx.env(p, P); if (w) p.y = levelOf(w) + 0.03; flat(fx, glow(fx, T.glow, p, (1.7 - 0.12 * i) * k, 4.2, 0.09, ice)); flat(fx, glow(fx, T.burst, _q.copy(p).setY(p.y + 0.02), 0.95 * k, 7, 0.08, ice)); sparks(fx, K.cyan, 7, p, UP, 0.8, 1.5, 6.5, k); fx.light(_q.setY(p.y + 0.9), { color: ice, peak: 17 * k, radius: 8, life: 0.11 });
      for (let j = 0; j < 3; j++) { disc(UP, _v); _w.copy(p).addScaledVector(_v, rr(0.6, 1.7) * k); fx.spawn('electric_arc', { from: p, to: _w, life: 0.07, width: 0.016, scale: 0.8 }); } tongueUp(fx, T.spray, _q.copy(p), UP, rr(1.5, 3), 0.7 * k); };
    crackle(0); for (let i = 1; i < 6; i++) fx.later(i * rr(0.09, 0.15), () => crackle(i)); fx.later(0.3, () => { fx.env(p, P); burst(fx, T.steam, 4, p, UP, 0.5, 0.8, 2.2, k); burst(fx, T.smokePuff, 2, p, UP, 0.4, 0.6, 1.6, 1.1 * k); }); fx.start('bubbles', { pos: p, platform: P, scale: 0.8 * k, life: 1.5, rate: 0.7 }); fx.later(2.3, () => FX.float_bob(fx, { ...s, pos: p, k: 0.55 * k }));
  },
  /** Off the last coat of paint: what a robot sheds when it is carried away. */
  washed_off: (fx, s) => { const k = s.k; FX.splash_big(fx, s); sparks(fx, K.fine, 10, s.pos, UP, 1, 2, 7, k); plates(fx, 2, s.pos, UP, 2, 6, 0.15, 0.35, s.platform, [[0.3, 0.31, 0.32], [0.5, 0.09, 0.012]]); },
});
/** Oak that has stood in water for sixty years: dark splinters, a few drops. In the mine `impact_timber` stays what it was. */
const dryTimber = FX.impact_timber; FX.impact_timber = (fx, s) => { if (fx.ctx.convoy.train !== 8) return dryTimber(fx, s); const k = s.k; burst(fx, T.oakBits, 5, s.pos, s.n, 0.55, 2, 6, k); burst(fx, T.slivers, 1, s.pos, s.n, 0.5, 2.5, 5, 0.38 * k); burst(fx, T.crust, 1, s.pos, s.n, 0.4, 0.8, 2.4, 0.8 * k); burst(fx, T.drops, 2, s.pos, s.n, 0.6, 1.2, 3.6, 0.45 * k); if (rnd() < 0.4 * k) { cone(s.n, 0.6, _v); _d.copy(_v).multiplyScalar(rr(2, 4.5)); fx.debris.spawn('splinter', s.pos, _d, { platform: s.platform, size: rr(0.24, 0.45), spin: 16, color: [0.36, 0.29, 0.21], life: 7 }); } if (s.stamp) fx.decals.add(DECAL.metal, 4, s.pos, s.n, rr(0.16, 0.22) * k, s.platform, { tint: [0.42, 0.33, 0.24] }); };

Object.assign(LOOP, {
  // ── races
  /**
   * A race down a lane, there at once: a flat sheet of torn white over black, a low roller at its front, spray off the walls. pos: the middle of the lane where it starts, on its floor or its water (it finds the surface); `to`, or dir and length 16; width 4; seconds 2.2; height 0.45: how far it stands over what it runs on at the mouth; swell: metres of water in it, where it is a torrent that fills its channel. When it stops, its tail runs out after it.
   */
  race_foam: {
    setup(fx, e) { brief(e, 2.2); lane(e, FWD, 16); e.width ??= 4 * e.k; e.h ??= 0.45; e.race = fx.surf.race(e); }, shape(e, o) { if (o.swell !== undefined) e.swell = o.swell; },
    tick(fx, e, dt) {
      const v = 11, W = e.width / 2, L = e.len, r = e.race, front = Math.min(L, r.front * L), Q = fx.q * Math.max(0.5, e.lod); across(e.dir, _x); fx.E.floor = -1e4; const at = (l, x, up) => { _w.copy(r.a).addScaledVector(e.dir, l).addScaledVector(_x, x); _w.y = topOf(r, l) + up; return _w; };
      if (r.front < 1) for (let n = Math.min(4, Math.ceil(dt * 26 * Math.min(4, W) * Q)); n > 0; n--) { at(front - rr(0, 1.6), rr(-1, 1) * W, 0.05); _v.copy(e.dir).multiplyScalar(0.75).addScaledVector(UP, rr(0.12, 0.42)).normalize(); _d.copy(_v).multiplyScalar(rr(8, 13)); fx.puffs.axis(puff(fx, T.spray, _w, _d, rr(0.7, 1.25)), _v.x, _v.y, _v.z); if (n === 1 && rnd() < 0.4) puff(fx, T.spume, _w, _d.multiplyScalar(0.8), 1.1); } // the roller: knee high, or it would be a wall that hides who comes behind it
      const cam = fx.ctx.camera.position, mid = Math.max(0, Math.min(front, _s.subVectors(cam, r.a).dot(e.dir))); // most of it where one stands
      for (let n = every(e, dt, (10 + 5 * W) * Q); n > 0; n--) { const l = Math.max(0.2, Math.min(front, rnd() < 0.55 ? mid + rr(-8, 8) : rr(0, front))), s = rnd() < 0.5 ? -1 : 1, wall = rnd() < 0.62; at(l, s * (wall ? W * rr(0.86, 1) : W * rr(0, 0.8)), 0.02); _v.copy(e.dir).multiplyScalar(rr(0.7, 1)).addScaledVector(UP, wall ? rr(0.3, 0.8) : rr(0.14, 0.34)).addScaledVector(_x, wall ? -s * 0.15 : 0).normalize(); _d.copy(_v).multiplyScalar(rr(5, v)); fx.puffs.axis(puff(fx, rnd() < 0.8 ? T.spray : T.drops, _w, _d, wall ? rr(0.8, 1.35) : rr(0.5, 0.85)), _v.x, _v.y, _v.z); }
      e.acc2 += dt * 5 * Q; while (e.acc2 > 1) { e.acc2 -= 1; at(Math.max(0.3, Math.min(front, mid + rr(-7, 9))), (rnd() < 0.5 ? -1 : 1) * W * rr(0.8, 1), 0.1); _d.copy(e.dir).multiplyScalar(rr(3, 6)); puff(fx, T.damp, _w, _d, 0.9); }
    }, end(fx, e) { e.race?.stop(); e.race = null; } },
  /** The mouth of the culvert: it comes out in one piece, falls, and goes to pieces. pos: the mouth, dir: out of it; width 2.4, height 1 (of the mouth), length 4; seconds 2.2. */
  paddle_gush: {
    setup(fx, e) { brief(e, 2.2); lane(e, FWD, 4); e.width ??= 2.4 * e.k; e.h ??= 1; e.seed = rnd() * 9; e.land = undefined; fx.E.floor = -1e4; across(e.dir, _x); for (let i = 0, m = fx.count(12); i < m; i++) { _w.copy(e.pos).addScaledVector(_x, rr(-0.45, 0.45) * e.width); _w.y += rr(-0.4, 0.4) * e.h; cone(e.dir, 0.12, _v); _v.y += 0.15; _v.normalize(); tongueUp(fx, T.spray, _w, _v, rr(7, 13), rr(1.4, 2.2)); } burst(fx, T.spume, 7, e.pos, e.dir, 0.25, 4, 10, 1.9 * e.k, 0.4 * e.width); fx.ctx.cameraRig.shake(0.24 * e.k, { pos: e.pos, radius: 20 }); },
    tick(fx, e, dt) { fx.E.floor = -1e4; across(e.dir, _x); for (let n = every(e, dt, 26 * fx.q * e.lod); n > 0; n--) { const u = rr(0.25, 0.8); _w.copy(e.pos).addScaledVector(e.dir, e.len * u).addScaledVector(_x, rr(-0.55, 0.55) * e.width); _w.y += (e.fall ?? -0.8) * u * u + rr(-0.1, 0.5) * e.h; cone(e.dir, 0.2, _v); _v.y += rr(0.1, 0.5); _v.normalize(); if (rnd() < 0.72) tongueUp(fx, T.spray, _w, _v, rr(4, 9), rr(0.8, 1.5)); else puff(fx, T.spume, _w, _d.copy(_v).multiplyScalar(4), 1.3); } e.acc2 += dt * 5 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; _w.copy(e.pos).addScaledVector(e.dir, e.len * rr(0.5, 1)); _w.y += 0.6; puff(fx, T.damp, _w, _d.copy(e.dir).multiplyScalar(3), 1.3); } } },
  /** The warning at the gear: the rack runs up tooth by tooth. pos: the plate or its post. seconds 0.35. */
  paddle_rattle: { setup(fx, e) { brief(e, 0.35); }, tick(fx, e, dt) { for (let n = every(e, dt, 26 * fx.q); n > 0; n--) { _w.copy(e.pos); _w.x += rr(-0.2, 0.2); _w.z += rr(-0.2, 0.2); _w.y += rr(-0.3, 0.4); sparks(fx, rnd() < 0.5 ? K.flange : K.amber, 3, _w, UP, 1.3, 1, 5); if (rnd() < 0.5) burst(fx, T.drops, 1, _w, DOWN, 1, 0.5, 2, 0.4); if (rnd() < 0.35) burst(fx, T.crustBits, 1, _w, DOWN, 1, 0.5, 2, 0.5); } fx.dot(e.pos, 0.55 * e.k, 1.6 * (0.6 + 0.4 * Math.sin(e.t * 70)), [1, 0.5, 0.1]); } },
  /** Thin jets through the joints of a shut gate. pos: the middle of it at the foot, normal or dir: the dry side; width 4, height 3; until stopped. */
  gate_leak: { setup(fx, e) { e.width ??= 4 * e.k; e.h ??= 3 * e.k; e.seed = rnd() * 9; if (Math.abs(e.dir.y) > 0.9) e.dir.copy(FWD); e.ldir.copy(e.dir); if (e.platform) e.platform.dirToLocal(e.dir, e.ldir); }, tick(fx, e, dt) { if (!near(fx, e.pos, 26)) return; fx.E.floor = -1e4; for (let n = every(e, dt, 9 * fx.q); n > 0; n--) { const j = ri(0, 4); leakAt(e, j, 1, _w); burst(fx, T.drops, 1, _w, UP, 0.9, 0.6, 1.8, 0.35); } } },
  /** Where a lane ends over a drop. pos: the middle of the lip, dir: the way it goes over; width 4, height 6 (of the fall), seconds 2.4. */
  weir_fall: {
    setup(fx, e) { brief(e, 2.4); lane(e, FWD, 1); e.width ??= 4 * e.k; e.h ??= 6 * e.k; e.seed = rnd() * 9; },
    tick(fx, e, dt) { across(e.dir, _x); fx.E.floor = -1e4; const on = Math.min(1, e.t / 0.3); for (let n = every(e, dt, 5 * e.width * fx.q * e.lod * on); n > 0; n--) { _w.copy(e.pos).addScaledVector(_x, rr(-0.5, 0.5) * e.width).addScaledVector(e.dir, rr(0, 1.4)); _v.copy(e.dir).multiplyScalar(0.8); _v.y = rr(-0.4, 0.5); _v.normalize(); if (rnd() < 0.7) tongueUp(fx, T.spray, _w, _v, rr(4, 7), rr(0.9, 1.5)); else puff(fx, T.spume, _w, _d.copy(_v).multiplyScalar(5), 1.4); } e.acc2 += dt * 9 * fx.q * on; while (e.acc2 > 1) { e.acc2 -= 1; _w.copy(e.pos).addScaledVector(_x, rr(-0.5, 0.5) * e.width).addScaledVector(e.dir, 2.6); _w.y -= e.h * rr(0.5, 0.95); puff(fx, T.damp, _w, _d.set(e.dir.x * 1.5, rr(0.6, 1.8), e.dir.z * 1.5), 1.9); } } },
  /** A pound on the move: foam and drops along its walls. pos: the middle of it (it finds the surface and stays on it); width (x) and length (z) of it, seconds 3; rate -1: it falls, else it rises; mouth [x0, x1]: where there is no wall at its -z end (metres from the middle). */
  pound_swirl: { shape(e, o) { if (o.mouth !== undefined) e.mouth = o.mouth; }, setup(fx, e) { brief(e, 3); e.width ??= 8 * e.k; e.len ??= 12 * e.k; e.seed = rnd() * 9; e.sign = e.rate < 0 ? -1 : 1; e.rate = Math.abs(e.rate) || 1; e.pw = waterNear(fx, e.pos); }, tick(fx, e, dt) { const y = e.pw ? levelOf(e.pw) : e.pos.y, W = e.width / 2, L = e.len / 2, cam = fx.ctx.camera.position; fx.E.floor = -1e4; for (let n = every(e, dt, 13 * fx.q * e.lod); n > 0; n--) { // where it laps the walls near whoever looks
        const s = rnd() < 0.5 ? -1 : 1; if (rnd() < L / (L + W)) { _w.set(e.pos.x + s * (W - 0.1), y, Math.max(e.pos.z - L, Math.min(e.pos.z + L, cam.z + rr(-9, 9)))); _v.set(-s * 0.5, 1, 0).normalize(); } else { _w.set(Math.max(e.pos.x - W, Math.min(e.pos.x + W, cam.x + rr(-9, 9))), y, e.pos.z + s * (L - 0.1)); if (s < 0 && inMouth(e, _w.x)) continue; _v.set(0, 1, -s * 0.5).normalize(); } if (!near(fx, _w, 26)) continue; if (rnd() < 0.6) tongueUp(fx, T.spray, _w, _v, rr(0.8, 1.8), rr(0.35, 0.6)); else burst(fx, T.drops, 1, _w, _v, 0.6, 0.6, 1.8, 0.4); } } },
  /** The water goes down a hole. pos over it, radius 3, seconds 4 (the Receiver's suction pipe, a sluice). */
  suction_swirl: { setup(fx, e) { brief(e, 4); e.radius ??= 3 * e.k; e.seed = rnd() * 9; e.pw = waterNear(fx, e.pos); }, tick(fx, e, dt) { fx.E.floor = -1e4; const R = e.radius, y = e.pw ? levelOf(e.pw) : e.pos.y; for (let n = every(e, dt, 9 * fx.q * e.lod); n > 0; n--) { const a = rnd() * 6.283, r = R * rr(0.25, 0.7); _w.set(e.pos.x + Math.cos(a) * r, y + 0.04, e.pos.z + Math.sin(a) * r); _d.set(-Math.sin(a) * 2.6 - Math.cos(a), 0.1, Math.cos(a) * 2.6 - Math.sin(a)); flat(fx, puff(fx, T.bubble, _w, _d, 1.6)); if (rnd() < 0.3) burst(fx, T.drops, 1, _w, UP, 0.7, 0.8, 2, 0.5); } } },

  // ── bodies
  /** Behind somebody who wades. node, or set({pos}) every tick; until stopped. Standing still it is only a ring now and then. */
  wade_wake: { setup(fx, e) { wakeOpen(fx, e, 0.9); }, tick(fx, e, dt) { wake(fx, e, dt, 0); }, end(fx, e) { e.wk?.stop(); e.wk = null; } },
  /** Behind a swimmer: wider, and there are arms in it. */
  swim_wake: { setup(fx, e) { wakeOpen(fx, e, 1.25); }, tick(fx, e, dt) { wake(fx, e, dt, 1); }, end(fx, e) { e.wk?.stop(); e.wk = null; } },
  /** Off somebody who has just come out. node, or pos of the feet and set({pos}); seconds 3; height 1.5. */
  water_drip: { setup(fx, e) { brief(e, 3); e.h ??= 1.5 * e.k; }, tick(fx, e, dt) { const f = Math.max(0, 1 - e.t / e.life); fx.E.floor = -1e4; for (let n = every(e, dt, 34 * f * f * fx.q * e.rate * e.lod); n > 0; n--) { disc(UP, _v).multiplyScalar(0.28 * e.k * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); _w.y += e.h * rr(0.15, 1); fx.puffs.axis(puff(fx, T.bead, _w, _d.set(_v.x, -0.5, _v.z), rr(0.8, 1.5)), 0, 1, 0); if (rnd() < 0.15) { _w.y = e.pos.y + 0.03; burst(fx, T.drops, 1, _w, UP, 0.8, 0.5, 1.3, 0.22); } } } },
  /** What a diver breathes out. pos/node: his helmet, wherever it is: they come up over it. boil: he is coming up (1 s): the water heaves white over his lamp. Until stopped. */
  bubbles: {
    setup(fx, e) { e.seed = rnd() * 9; e.ringT = 0; }, shape(e, o) { if (o.boil !== undefined) { e.boil = !!o.boil; e.boilT = e.t; } },
    tick(fx, e, dt) {
      const w = waterNear(fx, e.pos), y = w ? levelOf(w) : e.pos.y, k = e.k; if (w && y < e.pos.y - 0.4) return; /* nobody is under water any more */ _q.set(e.pos.x, y + 0.03, e.pos.z); fx.E.floor = -1e4; const B = e.boil, u = B ? Math.min(1, (e.t - e.boilT) / 0.6 + 0.35) : 0;
      for (let n = every(e, dt, (B ? 46 : 15) * fx.q * e.lod); n > 0; n--) { disc(UP, _v).multiplyScalar((B ? 0.95 : 0.36) * k * Math.sqrt(rnd())); _w.copy(_q).add(_v); flat(fx, puff(fx, T.bubble, _w, _d.set(_v.x * 0.5, 0, _v.z * 0.5), k * rr(0.7, B ? 2.2 : 1.4))); if (B && rnd() < 0.6 * u) { cone(UP, 0.35, _v); tongueUp(fx, T.spray, _w, _v, rr(1.5, 3.6) * u, rr(0.7, 1.4) * k); } else if (rnd() < 0.10) burst(fx, T.drops, 1, _w, UP, 0.6, 0.6, 1.5, 0.35 * k); }
      if (B) { e.acc2 += dt * 9 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; disc(UP, _v).multiplyScalar(0.5 * k * rnd()); puff(fx, T.spume, _w.copy(_q).add(_v), _d.set(_v.x, rr(0.8, 1.8), _v.z), 1.5 * k); } } if ((e.ringT -= dt) <= 0) { e.ringT = B ? 0.22 : rr(0.5, 0.8); fx.surf.ring(_q, { w, P: e.platform, r: (B ? 1.9 : 0.9) * k, life: B ? 1 : 1.3, alpha: B ? 0.95 : 0.65, n: B ? 2 : 1 }); }
      if (e.rate > 0.75) { const o = glow(fx, T.glow, _q, (B ? 1.7 : 0.95) * k, (B ? 1.1 : 0.42) * (0.85 + 0.15 * Math.sin(e.t * 5)), 1e-4, e.color ?? LAMP); flat(fx, o); } // his lamp under it
    } },
  /** Rings where the feet of a legger press the water. node: the robot (its root, on the water), or set({pos}). radius 0.75 between the feet; until stopped. */
  legger_skate: { setup(fx, e) { e.radius ??= 0.75 * e.k; e.gone = 0; e.foot = 0; e.ringT = 0; }, tick(fx, e, dt) { _d.subVectors(e.pos, e.prev).setY(0); const l = _d.length(); e.gone += l; e.ringT -= dt; const step = e.gone > 0.8, idle = e.ringT <= 0; if (!step && !idle) return; if (step) e.gone = 0; e.ringT = 0.55; const y = levelAt(fx, e.pos); if (!(Math.abs(y - e.pos.y) < 0.9)) return; const a = [0.7, 3.9, 2.4, 5.5][e.foot = (e.foot + 1) % 4]; _w.set(e.pos.x + Math.cos(a) * e.radius, y + 0.02, e.pos.z + Math.sin(a) * e.radius); if (l > 0 && dt > 0) _w.addScaledVector(_d, 0.12 / dt); fx.surf.ring(_w, { r: step ? 1.0 : 0.6, life: step ? 1.2 : 1.0, alpha: step ? 1 : 0.6, n: step ? 2 : 1 }); if (step) { fx.E.floor = -1e4; crown(fx, T.spray, 3, _p.copy(_w), 0.12, 1.7, 0.9, 0.42 * e.k); } } },

  // ── lying there
  /** A wall that has just come out of the water. pos: the middle of it, normal: out of the wall, width along it 6, height 4; seconds: how long until it has run off (8). Lying (normal up): width by length. Until stopped, or `life`. */
  wet_line: { setup(fx, e) { e.width ??= 6 * e.k; e.h ??= 4 * e.k; e.seed = rnd() * 9; e.up = Math.abs(e.dir.y) > 0.7; }, tick(fx, e, dt) { if (e.up || !near(fx, e.pos, 22)) return; across(e.dir, _x); fx.E.floor = e.floor; const f = Math.max(0.12, 1 - e.t / 8); for (let n = every(e, dt, 2.2 * e.width * f * fx.q); n > 0; n--) { _w.copy(e.pos).addScaledVector(_x, rr(-0.5, 0.5) * e.width).addScaledVector(e.dir, 0.05); _w.y += rr(-0.5, 0.45) * e.h; fx.puffs.axis(puff(fx, T.bead, _w, _d.set(0, -1.5, 0), rr(0.8, 1.6)), 0, 1, 0); } } },
  /** A breath of mist on a pound; the mist one sees on the Cut is the environment's. pos: the middle of the water; width and length, or radius 8. Thickest at the far end of what one sees, none in the face. Until stopped. */
  mist_low: { setup(fx, e) { e.pw = waterNear(fx, e.pos); e.width ??= (e.radius ?? 8 * e.k) * 2; e.len ??= (e.radius ?? 8 * e.k) * 2; e.first = Math.min(12, Math.ceil((e.width * e.len) / 34)); }, tick(fx, e, dt) { const cam = fx.ctx.camera.position, d = Math.hypot(Math.max(0, Math.abs(cam.x - e.pos.x) - e.width / 2), Math.max(0, Math.abs(cam.z - e.pos.z) - e.len / 2)); if (d > 60) return; const y = e.pw ? levelOf(e.pw) : e.pos.y; fx.E.floor = -1e4; const area = Math.min(420, e.width * e.len); let n = every(e, dt, (area / 210) * fx.q * e.rate); if (e.first) { n += e.first; } for (; n > 0; n--) { _w.set(e.pos.x + rr(-0.5, 0.5) * Math.max(0.5, e.width - 1.5), y + rr(0.25, 0.75), e.pos.z + rr(-0.5, 0.5) * Math.max(0.5, e.len - 1.5)); if (near(fx, _w, 4)) continue; const o = puff(fx, T.mist, _w, _d.set(rr(-0.14, 0.14), 0, rr(-0.14, 0.14)), rr(0.8, 1.2) * Math.min(1, 0.45 + Math.min(e.width, e.len) / 22)); if (o >= 0 && e.first > 0) fx.puffs.d[o + O.AGE] = fx.puffs.d[o + O.LIFE] * rr(0.1, 0.6); if (e.first > 0) e.first--; } } },
  /** A lamp in damp air, a thin extra: the environment draws the glow of the lamps of the Cut. pos/node: the lamp, color (warm white), radius 1.6. Until stopped. */
  lamp_halo: { setup(fx, e) { e.seed = rnd() * 9; }, tick(fx, e) { const R = (e.radius ?? 1.6) * e.k, c = e.color ?? LAMP, b = e.rate * (0.96 + 0.04 * Math.sin(e.t * 2.1 + e.seed)); fx.dot(e.pos, R, 0.10 * b, c); fx.dot(e.pos, R * 0.34, 0.3 * b, c); } },
  /** Low light on wet mud and slack water. pos: the middle, width 60, length 60; color: its warmth is taken from red against blue. Until stopped. */
  tide_shine: { setup(fx, e) { e.width ??= 60 * e.k; e.len ??= 60 * e.k; e.seed = rnd() * 9; }, tick() {} },

  // ── the end
  /** The chain on the capstan of the sea gate: rust and water out of it at every pawl. pos: the capstan, dir or `to`: where the chain goes; seconds 6. */
  capstan_chain: { setup(fx, e) { brief(e, 6); lane(e, FWD, 5); e.chain = e.given ? fx.chains.spawn({ from: e.pos, to: e.to, sag: 0.02, scale: 1.7, life: e.life }) : null; e.pawl = 0; }, tick(fx, e, dt) { if ((e.pawl -= dt) <= 0) { e.pawl = 0.42; sparks(fx, K.flange, 12, e.pos, UP, 1.5, 1, 5, 1.1); burst(fx, T.crustBits, 4, e.pos, UP, 1.4, 1, 3, 0.8, 0.3); e.chain?.set({ sag: 0.03 }); e.chain?.set({ sag: 0.02 }); } for (let n = every(e, dt, 24 * fx.q * e.lod); n > 0; n--) { _w.copy(e.pos).addScaledVector(e.dir, e.len * rnd()); burst(fx, rnd() < 0.7 ? T.drops : T.oakBits, 1, _w, DOWN, 0.7, 0.4, 1.8, 0.55); } }, end(fx, e) { e.chain?.stop(); e.chain = null; } },
  /**
   * The whole flight comes down past the player: a race with walls of water along it, spray over the quay, and mist after it. pos: where it comes from, `to` or dir and length 60; width 10; seconds 6.
   */
  sea_gate_rush: {
    shape(e, o) { if (o.swell !== undefined) e.swell = o.swell; }, setup(fx, e) { brief(e, 6); e.pawl = 0.6; e.foot = 1; lane(e, FWD, 60); e.width ??= 10 * e.k; e.h ??= 0.7; e.seed = rnd() * 9; e.race = fx.surf.race(e); fx.ctx.cameraRig.shake(0.5, { pos: e.pos, radius: 90 }); },
    tick(fx, e, dt) {
      LOOP.race_foam.tick(fx, e, dt); const r = e.race, cam = fx.ctx.camera.position, W = e.width / 2, front = Math.min(1, r.front) * e.len, mid = Math.max(0, Math.min(front, _s.subVectors(cam, r.a).dot(e.dir))), u = Math.min(1, (e.life - e.t) / 1.2); across(e.dir, _x);
      if ((e.pawl = (e.pawl ?? 0) - dt) <= 0 && u > 0.5) { e.pawl = 0.3; const s = (e.foot = -(e.foot || 1)), l = e.len * (rnd() < 0.6 ? 0.8 : rr(0.35, 0.95)); /* the corners of the gateway throw it back */ for (let i = 0, m = fx.count(7); i < m; i++) { _w.copy(r.a).addScaledVector(e.dir, l + rr(-1.5, 1.5)).addScaledVector(_x, s * W * rr(0.9, 1.05)); _w.y = topOf(r, l); _v.copy(e.dir).multiplyScalar(rr(-0.1, 0.5)).addScaledVector(UP, 1).addScaledVector(_x, -s * rr(0, 0.4)).normalize(); tongueUp(fx, T.spray, _w, _v, rr(6, 11), rr(2.6, 4.4)); } burst(fx, T.drops, 6, _w, UP, 0.5, 5, 10, 1.8, 0.8); }
      e.acc3 += dt * 52 * fx.q * u; while (e.acc3 > 1) { e.acc3 -= 1; const s = rnd() < 0.5 ? -1 : 1, l = Math.max(0.3, Math.min(front, mid + rr(-16, 12))); _w.copy(r.a).addScaledVector(e.dir, l).addScaledVector(_x, s * W * rr(0.8, 1)); _w.y = topOf(r, l); _v.copy(e.dir).multiplyScalar(0.6).addScaledVector(UP, rr(0.7, 1.2)).normalize(); if (rnd() < 0.7) tongueUp(fx, T.spray, _w, _v, rr(6, 11), rr(1.8, 3)); else puff(fx, T.spume, _w, _d.copy(_v).multiplyScalar(rr(4, 7)), 2.4); }
      e.acc4 += dt * 9 * fx.q * u; while (e.acc4 > 1) { e.acc4 -= 1; _w.copy(r.a).addScaledVector(e.dir, Math.max(0.3, Math.min(front, mid + rr(-12, 18)))).addScaledVector(_x, rr(-1, 1) * W); _w.y = r.y + rr(0.8, 2); puff(fx, T.damp, _w, _d.copy(e.dir).multiplyScalar(5), 2.4); } if (rnd() < dt * 5) fx.ctx.cameraRig.shake(0.12 * u, { pos: _p.copy(r.a).addScaledVector(e.dir, mid), radius: 40 });
    }, end(fx, e) { e.race?.stop(); e.race = null; } },
});

/** Is world x in the open mouth of a pound? */ const inMouth = (e, x) => !!e.mouth && x > e.pos.x + e.mouth[0] && x < e.pos.x + e.mouth[1];
/** Joint j of a leaking gate: where it leaves the wood (far 0) or lands (far 1). */
function leakAt(e, j, far, out) { across(e.dir, _x); const h = (j * 0.61803 + e.seed) % 1, x = j < 2 ? (j ? 0.02 : -0.02) : (h - 0.5) * 0.92, y = [0.72, 0.36, 0.5, 0.2, 0.62][j], reach = 0.5 + 1.1 * (1 - y); return out.copy(e.pos).addScaledVector(_x, x * e.width).addScaledVector(e.dir, 0.05 + far * reach).setY(e.pos.y + (far ? 0 : y * e.h)); }

function wakeOpen(fx, e, w) { e.vel ??= new Vector3(); e.vel.set(0, 0, 0); e.ringT = 0; e.stroke = 0; e.radius ??= 0.55 * w * e.k; e.wk = fx.surf.wake(e); }
/** swim 1: arms. */
function wake(fx, e, dt, swim) {
  const w = waterNear(fx, e.pos), y = w ? levelOf(w) : e.pos.y; _d.subVectors(e.pos, e.prev).divideScalar(Math.max(1e-3, dt)).setY(0); if (_d.lengthSq() < 400) e.vel.lerp(_d, Math.min(1, dt * 7)); const v = e.vel.length(), go = Math.min(1, v / 3.5); e.wk.y = y; e.wk.go = go; _q.copy(e.pos).setY(y + 0.02); fx.E.floor = -1e4;
  if ((e.ringT -= dt) <= 0) { e.ringT = go > 0.25 ? 0.34 : 0.95; fx.surf.ring(_q, { w, r: e.radius * (go > 0.25 ? 2.2 : 1.7), life: 1.5, alpha: 0.55 + 0.3 * go, n: 1 }); } if (go < 0.2) return; _s.copy(e.vel).multiplyScalar(1 / v); across(_s, _x);
  for (let n = every(e, dt, 13 * go * fx.q * e.lod); n > 0; n--) { const q = rnd() < 0.5 ? -1 : 1; _w.copy(_q).addScaledVector(_s, rr(0.1, 0.4)).addScaledVector(_x, q * e.radius * rr(0.4, 0.9)); _v.copy(_s).multiplyScalar(0.5).addScaledVector(_x, q * 0.6); _v.y = rr(0.5, 1); _v.normalize(); if (rnd() < 0.6) tongueUp(fx, T.spray, _w, _v, rr(0.9, 2) * (0.6 + go), rr(0.32, 0.55) * e.k); else burst(fx, T.drops, 1, _w, _v, 0.4, 0.8, 2.2, 0.4 * e.k); }
  if (swim && (e.stroke -= dt) <= 0) { e.stroke = 0.62; e.foot = -(e.foot || 1); _w.copy(_q).addScaledVector(_s, 0.75).addScaledVector(_x, e.foot * 0.5); crown(fx, T.spray, 4, _p.copy(_w), 0.12, 1.9, 0.7, 0.55); fx.surf.ring(_w.copy(_q).addScaledVector(_s, 0.75).addScaledVector(_x, e.foot * 0.5), { w, r: 0.9, life: 0.9, alpha: 0.6, n: 1 }); }
}
/** Bodies of falling water; called between lines.begin() and lines.end(). */
export function drawWater(fx, L) {
  for (const e of fx.list) {
    if (!e.on) continue; const sun = 0.35 + 0.65 * (e.sun ?? 1);
    if (e.name === 'paddle_gush') { const f = Math.min(1, e.t / 0.08) * Math.min(1, (e.life - e.t) / 0.4), n = 3, w = e.width; across(e.dir, _x); e.fall = -Math.max(0.5, Math.min(2.4, e.pos.y - (Number.isFinite(e.land) ? e.land : (e.land = Math.max(levelAt(fx, _p.copy(e.pos).addScaledVector(e.dir, e.len * 0.7)), e.floor ?? -1e4))))); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w * 0.9; _a.copy(e.pos).addScaledVector(_x, x); _b.copy(_a).addScaledVector(e.dir, e.len * (1.15 - 0.1 * (i % 2))).addScaledVector(_x, x * 0.5); L.add(LINE.water, _a.x, _a.y, _a.z, _b.x, _b.y + 0.15, _b.z, w * 0.24, w * 0.5, 1, sun, 0.86 * f, e.seed + i * 3.7, 13, -e.fall + 0.15, 0.25); } }
    else if (e.name === 'weir_fall') { const f = Math.min(1, e.t / 0.3) * Math.min(1, (e.life - e.t) / 0.5), n = Math.max(2, Math.round(e.width / 1.5)); across(e.dir, _x); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * e.width, h = (i * 0.618 + e.seed) % 1; _a.copy(e.pos).addScaledVector(_x, x); _b.copy(_a).addScaledVector(e.dir, 3 + 0.8 * h); L.add(LINE.water, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, (e.width / n) * 0.62, (e.width / n) * 1.05, 1, sun, 0.8 * f, e.seed + i * 2.9, 9, e.h, 0.3); } }
    else if (e.name === 'gate_leak') { if (!near(fx, e.pos, 45)) continue; for (let j = 0; j < 5; j++) { leakAt(e, j, 0, _a); leakAt(e, j, 1, _b); const drop = _a.y - _b.y; L.add(LINE.water, _a.x, _a.y, _a.z, _b.x, _a.y, _b.z, 0.012, 0.055, 1.1, sun, 0.75 * Math.min(1, e.rate), e.seed + j * 1.7, 5, drop, 0.05); } }
    else if (e.name === 'sea_gate_rush' && e.race) { const r = e.race, f = Math.min(1, (e.life - e.t) / 0.8), front = Math.min(1, r.front) * e.len; across(e.dir, _x); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const span = e.len / 4, l0 = i * span; if (front < l0 + 2) continue; _a.copy(r.a).addScaledVector(e.dir, l0).addScaledVector(_x, s * e.width * 0.46).setY(topOf(r, l0) + 0.05); _b.copy(_a).addScaledVector(e.dir, Math.min(span * 1.45, front - l0)); L.add(LINE.water, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, 0.35, 0.62, 1, sun, 0.62 * f, e.seed + i * 3 + s, 16, 0, 0.2); } }
  }
}

/** World height of a race l metres from its mouth. As the hazards' own sheet stands (src/convoy/water/surface.js), and a hand over it. */
function topOf(s, l) { const u = Math.min(1, l / 4); return s.y + (s.swell ? s.swell * (0.72 + 0.28 * u * u * (3 - 2 * u)) * (1 - (0.16 * l) / s.L) + 0.1 : Math.min(1, s.h * 2.2) * (0.5 * Math.exp(-l / 8) + 0.14)) + 0.12; }
/** What lies on the water or on a wall that was under it. Pooled; every one follows the surface it is on. */
export class Surface {
  constructor(fx) {
    this.fx = fx; const V = () => new Vector3(); this.uid = 0; this.rings = Array.from({ length: 72 }, () => ({ on: false, id: 0, w: null, P: null, c: V(), lc: V(), y: 0, r: 1, t: 0, life: 1, alpha: 1, n: 1, seed: 0 })); this.patches = Array.from({ length: 10 }, () => ({ on: false, id: 0, w: null, P: null, c: V(), lc: V(), y: 0, r: 1, t: 0, life: 1, seed: 0 }));
    this.races = Array.from({ length: 8 }, () => ({ on: false, id: 0, e: null, gen: 0, P: null, a: V(), la: V(), d: V(), ld: V(), y: 0, L: 1, hw: 1, h: 0.4, swell: 0, gain: 1, t: 0, out: 0, front: 0, seed: 0, w: null, w2: null })); this.wakes = Array.from({ length: 16 }, () => ({ on: false, id: 0, e: null, gen: 0, y: 0, go: 0, out: 0, seed: 0, c: V(), d: V(), r: 0.5 }));
  }
  _slot(L) { let s = L[0], most = -1; for (const q of L) { const v = !q.on ? 9 : q.life ? q.t / q.life : q.out * 0.1; if (v > most) { most = v; s = q; } if (v === 9) break; } s.on = true; s.id = ++this.uid; s.t = 0; s.seed = rnd() * 9; return s; }
  _lay(s, p, P) { s.c.copy(p); s.P = P ?? null; if (s.P && !s.w) s.P.toLocal(p, s.lc); }
  ring(p, { w, P = null, r = 1, life = 1.2, alpha = 1, n = 1 } = {}) { const s = this._slot(this.rings); s.w = w === undefined ? waterNear(this.fx, p) : w; this._lay(s, p, P); s.r = r; s.life = life; s.alpha = alpha; s.n = n; s.y = p.y; return s; }
  /** Foam that a splash leaves lying. */
  patch(p, { w, P = null, r = 1, life = 2 } = {}) { const s = this._slot(this.patches); s.w = w === undefined ? waterNear(this.fx, p) : w; this._lay(s, p, P); s.r = r; s.life = life; s.y = p.y; return s; }
  /** The sheet of a race that belongs to an emitter. `front` runs down the lane as the water does; after stop() the tail follows it. */
  race(e) { const s = this._slot(this.races), id = s.id; s.e = e; s.gen = e.gen; s.P = e.platform; s.a.copy(e.pos); s.d.copy(e.dir).setY(0).normalize(); if (s.P) { s.P.toLocal(s.a, s.la); s.P.dirToLocal(s.d, s.ld); } s.L = e.len; s.hw = e.width / 2; s.h = e.h ?? 0.45; s.swell = e.swell ?? 0; s.out = 0; s.front = e.name === 'sea_gate_rush' ? 9 : 0; /* it has been standing there all along: all of it starts at once */ s.gain = s.front ? 1.6 : 1; s.w = waterNear(this.fx, _p.copy(s.a).addScaledVector(s.d, s.L * 0.5)); this._height(s); s.stop = () => { if (s.id === id) s.e = null; }; return s; }
  /** On its water, where that stands higher than what the lane runs on. */
  _height(s) { s.y = Math.max(s.a.y, s.w && Math.abs(levelOf(s.w) - s.a.y) < 8 ? levelOf(s.w) : -1e4); }
  wake(e) { const s = this._slot(this.wakes), id = s.id; s.e = e; s.gen = e.gen; s.out = 0; s.go = 0; s.r = e.radius; s.y = e.pos.y; s.c.copy(e.pos); s.d.set(0, 0, -1); s.stop = () => { if (s.id === id) s.e = null; }; return s; }
  get live() { let n = 0; for (const L of [this.rings, this.patches, this.races, this.wakes]) for (const s of L) if (s.on) n++; return n; }
  clear() { for (const L of [this.rings, this.patches, this.races, this.wakes]) for (const s of L) { s.on = false; s.e = s.w = s.P = null; } }
  update(dt) {
    for (const L of [this.rings, this.patches]) for (const s of L) if (s.on && ((s.t += dt) > s.life || (s.P && !s.P.enabled) || (s.w && !s.w.platform.enabled))) { s.on = false; s.w = s.P = null; }
    for (const s of this.races) { if (!s.on) continue; s.t += dt; if (s.e && (!s.e.on || s.e.gen !== s.gen)) s.e = null; if (s.P && !s.P.enabled) { s.on = false; continue; } s.front += (dt * HEAD) / s.L; if (s.P) { s.P.toWorld(s.la, s.a); s.P.dirToWorld(s.ld, s.d); } this._height(s); if (!s.e && (s.out += dt) > GONE) s.on = false; }
    for (const s of this.wakes) { if (!s.on) continue; if (s.e && (!s.e.on || s.e.gen !== s.gen)) s.e = null; if (s.e) { s.c.copy(s.e.pos); if (s.go > 0.08) s.d.lerp(_v.copy(s.e.vel).normalize(), Math.min(1, dt * 6)).normalize(); s.show = (s.show ?? 0) + (s.go - (s.show ?? 0)) * Math.min(1, dt * 3); } else if ((s.out += dt) > 0.8) { s.on = false; s.show = 0; } }
  }
  _at(s) { if (s.w) s.y = levelOf(s.w) + 0.02; else if (s.P) { s.P.toWorld(s.lc, s.c); s.y = s.c.y + 0.02; } return _q.set(s.c.x, s.y, s.c.z); }
  draw(tele) {
    const fx = this.fx, X = _x.set(1, 0, 0), Z = _y.set(0, 0, -1), put = (type, c, x, y, hw, hl, a, b, g, t) => { _col[0] = a; _col[1] = b; _col[2] = g; tele.add(type, c, x, y, hw, hl, _col, t); };
    for (const e of fx.list) { if (!e.on) continue; if (e.name === 'pound_swirl') { if (!near(fx, e.pos, 70)) continue; const f = Math.min(1, e.t / 0.35) * Math.min(1, (e.life - e.t) / 0.7); _q.copy(e.pos); if (e.pw) _q.y = levelOf(e.pw) + 0.015; put(14, _q, X, Z, e.width / 2, e.len / 2, f, e.seed, e.sign * (e.mouth ? 1 + Math.round(e.mouth[0] + e.mouth[1] + 64) * 256 + Math.round(e.mouth[1] - e.mouth[0]) : 1), e.t); } else if (e.name === 'suction_swirl') { const f = Math.min(1, e.t / 0.8) * Math.min(1, (e.life - e.t) / 0.8); _q.copy(e.pos); if (e.pw) _q.y = levelOf(e.pw) + 0.025; put(15, _q, X, Z, e.radius, e.radius, f, e.seed, 1, e.t); } else if (e.name === 'tide_shine') put(18, _q.copy(e.pos), X, Z, e.width / 2, e.len / 2, e.rate * Math.min(1, e.t / 2), e.seed, e.color ? Math.min(1, Math.max(0, e.color[0] - e.color[2])) : 0, 0); }
    for (const s of this.races) { if (!s.on) continue; across(s.d, _w); const n = Math.min(9, Math.ceil(Math.min(s.L, s.swell ? 27 : 20) / 3)), one = s.L / n, tail = s.e ? 0 : Math.max(1e-3, (s.out / GONE) * s.L), head = s.front * s.L; for (let i = 0; i < n; i++) { const l = i * one; if (l > head + 4 || l + one < tail - 1) continue; const y0 = topOf(s, l), y1 = topOf(s, l + one); _p.copy(s.a).addScaledVector(s.d, l + one / 2).setY((y0 + y1) / 2); _s.copy(s.d).multiplyScalar(one).setY(y1 - y0).normalize(); put(12, _p, _w, _s, s.hw, Math.hypot(one, y1 - y0) / 2 + 0.01, s.gain * Math.min(1, s.t / (s.gain > 1 ? 1.4 : 0.06)), Math.round(l * 10) * 10 + Math.floor(s.seed), head, tail); } }
    for (const s of this.patches) { if (!s.on) continue; const u = s.t / s.life; this._at(s); put(15, _q, X, Z, s.r * (0.7 + 0.5 * u), s.r * (0.7 + 0.5 * u), 0.62 * (1 - u) * Math.min(1, s.t / 0.12), s.seed, 0.12, s.t); }
    for (const s of this.wakes) { const go = s.show ?? 0; if (!s.on || go < 0.06) continue; const l = 0.9 + 2.3 * go, hw = s.r * (1 + 0.5 * go); _q.copy(s.c).setY(s.y + 0.02).addScaledVector(s.d, 0.38 * s.r - l / 2 + 0.3); across(s.d, _w); put(16, _q, _w, s.d, hw, l / 2, go * Math.max(0, 1 - s.out / 0.8) * 0.9, s.seed, go, 0); }
    for (const s of this.rings) { if (!s.on) continue; const u = s.t / s.life; this._at(s); put(13, _q, X, Z, s.r / 0.92, s.r / 0.92, 0.12 + 0.80 * (1 - (1 - u) * (1 - u)), s.alpha * (1 - u) * (1 - u) * Math.min(1, s.t / 0.04), s.seed, s.n); }
    for (const e of fx.list) if (e.on && e.name === 'wet_line') { const f = Math.min(1, e.t / 0.2) * (isFinite(e.life) ? Math.min(1, (e.life - e.t) / 0.8) : 1); _p.copy(e.pos).addScaledVector(e.dir, 0.03); if (e.up) put(17, _p, X, Z, e.width / 2, (e.len ?? e.width) / 2, f, e.seed, 0, 0); else { across(e.dir, _w); put(17, _p, _w, UP, e.width / 2, e.h / 2, f, e.seed, Math.min(1, e.t / 8), 0); } }
  }
}
export { CLEAR, CRUST, FOAM, FWD, MUD, across, brief, crown, flat, lane, near, onto, tongueUp };
