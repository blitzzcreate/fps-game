// Part seven: the Underwriter. Gas out of a valve, gusts, cloth and seams, ballast seen from above, the fall past the ship, what breaks off her.
// Templates and recipes (same signatures as effects.js), Gas (the bodies of jets, flapping cloth, the dark a block leaves in the town) and drawAir (streaks). What plays by itself is in loft.js, wax in wax.js.
// Up here dust does not hang, it leaves: outside everything goes with the wind (+Z); in the keel it hangs. breeze() says which. Nothing glows but wax and torn metal: gas is lit by the moon and the lamps, and is thin enough to see a robot through.
import { Matrix4, Vector3 } from 'three';
import { cone, disc, perp, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, glow, puff, sparks } from './effects.js';
import { DECAL } from './marks.js';
import { LINE } from './lines.js';
import { AMBER, clods, jets, plates, skirt } from './town.js';
import { lumps, slabs } from './pit.js';
import { ENAMEL, PINK, WAX, WAX_LIGHT } from './wax.js';
import { SHIP, hullAt } from '../world/layout.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), AFT = new Vector3(0, 0, 1);
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _s = new Vector3(), _x = new Vector3(), _y = new Vector3(), _a = new Vector3(), _b = new Vector3(), _m4 = new Matrix4(), _col = [0, 0, 0];
const GAS = [0.9, 0.96, 1.05], SEAM = [0.42, 0.42, 0.41], SILVER = [0.52, 0.54, 0.56], SALT = [0.9, 0.88, 0.85], ALLOY = [[0.5, 0.52, 0.54], [0.36, 0.37, 0.39], [0.62, 0.62, 0.6]];

/**
 * How much of the wind there is at a point of the ship: 0.03 in the keel, where dust hangs, 1 outside. The freight mouth is open to the tail, the trim deck to the sky.
 */
export function breeze(p) {
  if (p.y < 200) return 0.4; /* the town below, or the flats */ const y = p.y - SHIP.axis, r = Math.hypot(p.x, y); if (r > hullAt(p.z) - 1.2 || p.y > 443.5) return 1;
  if (p.z < -80) return Math.min(1, Math.max(0.45, 0.45 + (p.y - 434) * 0.07)); if (p.z > 52) return Math.min(0.75, 0.03 + (p.z - 52) * 0.018); return 0.03;
}

Object.assign(T, {
  // Gas: cold, quick, gone. The body of a jet is a line (Gas), these are what tears off it.
  gasBall: { sheet: S.smoke, size: [0.42, 0.64], grow: [2.2, 3], ease: 1.8, life: [0.3, 0.6], alpha: 0.46, in: 0.05, out: 0.25, outPow: 1.4, tint: GAS, vary: 0.05, drag: 1.4, rise: 0.4, wind: 0.6, turb: 1.8, erode: 0.85, spin: 1.2, soft: 0.6, frame0: [5, 14], frames: 46, floor: false },
  gasRag: { sheet: S.smoke, size: [0.24, 0.42], grow: [1.9, 2.6], ease: 1.6, life: [0.28, 0.5], alpha: 0.4, in: 0.12, out: 0.3, outPow: 1.3, tint: GAS, vary: 0.05, drag: 0.5, rise: 0.3, wind: 0.2, turb: 1.4, erode: 0.95, soft: 0.6, frame0: [10, 22], frames: 38, mode: 1, aspect: [2.2, 3.4], floor: false },
  gasHang: { sheet: S.smoke, size: [0.9, 1.4], grow: [1.8, 2.4], ease: 1.4, life: [1.3, 2.4], alpha: 0.17, in: 0.18, out: 0.35, outPow: 1.3, tint: GAS, vary: 0.05, drag: 0.9, rise: 0.12, wind: 0.9, turb: 0.8, erode: 0.95, spin: 0.25, soft: 0.9, frame0: [12, 24], frames: 38, floor: false, low: 1 },
  gasSpit: { sheet: S.smoke, size: [0.05, 0.09], grow: [4, 6.5], life: [0.16, 0.34], alpha: 0.5, in: 0.05, out: 0.2, outPow: 1.3, tint: GAS, drag: 2.5, wind: 0.3, turb: 1.5, erode: 0.8, spin: 1.5, soft: 0.4, frame0: [8, 18], frames: 40, floor: false },
  /** What sixty years have left in the seams. It sinks where there is no wind. */
  seam: { sheet: S.dust, size: [0.12, 0.22], grow: [2.4, 3.4], ease: 1.8, life: [0.8, 1.5], alpha: 0.24, in: 0.06, out: 0.3, outPow: 1.4, tint: SEAM, vary: 0.1, drag: 1.7, rise: -1.6, wind: 1, turb: 0.7, erode: 0.75, spin: 0.4, soft: 0.8, framePow: 0.8, floor: false },
  /** Scraps of doped cloth. */
  scrap: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.07, 0.15], grow: [1.2, 1.5], life: [0.7, 1.5], alpha: 1, out: 0.75, tint: SILVER, vary: 0.2, drag: 1.6, rise: -2.6, wind: 1, turb: 3.5, spin: 9, floor: false, soft: 0.15 },
  /** Salt in the wind: a haze that is torn away from where it was made. */
  saltHaze: { sheet: S.dust, size: [0.3, 0.5], grow: [2.4, 3.4], ease: 1.8, life: [0.6, 1.2], alpha: 0.5, in: 0.05, out: 0.25, outPow: 1.4, tint: SALT, vary: 0.08, drag: 1.5, rise: -0.6, wind: 1, turb: 1.1, erode: 0.75, spin: 0.5, soft: 0.7, framePow: 0.8, floor: false },
  /** Cloud, a shred at a time. */
  wisp: { sheet: S.smoke, size: [1.6, 2.6], grow: [1.5, 1.9], ease: 1.2, life: [1.4, 2.4], alpha: 0.1, in: 0.3, out: 0.5, outPow: 1.2, tint: GAS, vary: 0.05, drag: 0.8, wind: 1, turb: 0.4, erode: 0.95, soft: 0.9, frame0: [14, 26], frames: 32, mode: 1, aspect: [2, 3.2], floor: false, low: 1 },
  /** A block arrives in a street four hundred metres down. Metres across, and from here a coin. */
  farRing: { sheet: S.dust, size: [2.2, 3.4], grow: [2.4, 3.2], ease: 3, life: [1.5, 2.3], alpha: 0.95, in: 0.02, out: 0.35, outPow: 1.3, tint: SALT, vary: 0.05, drag: 2.2, rise: 0.2, wind: 0.1, turb: 0.3, erode: 0.6, spin: 0.2, soft: 0.3, framePow: 0.8, floor: false },
  /** Along four hundred metres of keel, on the flats. */
  keelDust: { sheet: S.dust, size: [4, 6.5], grow: [2.4, 3.4], ease: 2, life: [4, 7], alpha: 0.75, in: 0.06, out: 0.3, outPow: 1.4, tint: SALT, vary: 0.05, drag: 0.7, rise: 0.25, wind: 0.6, turb: 1, erode: 0.7, spin: 0.1, soft: 1, framePow: 0.85 },
});
/** A rivet falling beside somebody, a splinter of light. */
K.rivetfall = { life: [0.3, 0.6], color: [2.2, 2.4, 2.8], power: [0.8, 1.2], width: 0.011, drag: 0.1, gravity: 0.01, bounce: 0 };

const brief = (e, t) => { if (!isFinite(e.life)) e.life = e.t + t; };
const flat = (fx, p, n, size, emit, life, color) => { const o = glow(fx, T.ring, p, size, emit, life, color); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, n.x, n.y, n.z); } };
/** Where an effect with a lane goes: `to`, else dir, else `def`. Leaves the way in e.dir and the metres in e.len. */
function aimLane(fx, e, def, len) { if (e.given) { _s.subVectors(e.to, e.pos); const l = _s.length(); if (l > 0.1) { e.len = l; e.dir.copy(_s).multiplyScalar(1 / l); } } else if (!e.aimed && !e.out) e.dir.copy(def); e.len ??= len * e.k; e.ldir.copy(e.dir); if (e.platform) e.platform.dirToLocal(e.dir, e.ldir); else if (e.node) e.ldir.copy(e.dir).transformDirection(_m4.copy(e.node.matrixWorld).invert()); }

/** Rags and threads along a jet that is on. up: grit comes with it. */
function blow(fx, e, dt, v) {
  const k = e.k, H = e.reach ?? e.len, W = (e.width ?? 3.4 * k) / 2, front = Math.min(1, 0.2 + e.t / 0.12), E = fx.E; E.air = 0.2; E.floor = -1e4;
  for (let n = every(e, dt, (8 + 0.55 * H) * fx.q * Math.max(0.5, e.lod)); n > 0; n--) { const u = rr(0.03, 0.85) * front; disc(e.dir, _x).multiplyScalar(W * (0.35 + 0.6 * u) * rr(0.55, 1.05)); /* at the edge: the middle stays clear */ _w.copy(e.pos).addScaledVector(e.dir, H * u).add(_x); _d.copy(e.dir).multiplyScalar(v * rr(0.75, 1.15)).addScaledVector(_x, 0.7); const o = puff(fx, T.gasRag, _w, _d, k * (0.8 + 0.9 * u)); fx.puffs.axis(o, e.dir.x, e.dir.y, e.dir.z); }
  if (e.blunt) { e.acc3 += dt * 13 * fx.q; while (e.acc3 > 1) { e.acc3 -= 1; disc(e.dir, _x); _w.copy(e.pos).addScaledVector(e.dir, H - 0.4).addScaledVector(_x, W * rnd() * 0.6); _d.copy(_x).multiplyScalar(rr(3, 8)).addScaledVector(e.dir, -1.5); puff(fx, T.gasBall, _w, _d, 1.2 * k); } }
}
function openJet(fx, e, v, w) { const h = fx.ctx.physics.raycast(_p.copy(e.pos).addScaledVector(e.dir, 1.2), e.dir, e.len, { solidOnly: true, salt: false }); e.blunt = !!h && h.distance + 1.2 < e.len - 1; e.reach = e.blunt ? h.distance + 1.2 : e.len; e.gas = fx.gas.jet(e, e.reach, w, v); }

Object.assign(FX, {
  // ── cells
  /** The rip panel is struck: the same amber star as every plate in the game. */
  panel_ping: (fx, s) => { FX.plate_ping(fx, s); },
  /** And tears off: amber enamel, a flap that beats in the wind, the first gas through the slit. normal: out of the panel. */
  panel_tear: (fx, s) => { const k = s.k, p = s.pos.clone(), n = s.n.clone(), P = s.platform; plates(fx, 2, p, n, 3, 7, 0.22, 0.4, P, [[0.75, 0.32, 0.03], ALLOY[0]]); burst(fx, T.scrap, 9, p, n, 0.8, 2, 7, k, 0.15); sparks(fx, K.amber, 10, p, n, 1, 2, 8, k); burst(fx, T.gasSpit, 8, p, n, 0.4, 5, 12, 1.5 * k, 0.12); burst(fx, T.gasBall, 3, p, n, 0.4, 4, 8, 0.55 * k); perp(n, _x); for (let i = 0; i < 2; i++) fx.gas.flap(_w.copy(p).addScaledVector(_x, i ? 0.2 : -0.2), _s.copy(n).multiplyScalar(0.8).addScaledVector(_x, i ? 0.5 : -0.5), 0.55 * k, 0.11 * k, { P, life: 2.4, beat: 0.12, speed: 34 }); },
  /** The cloth gives: dust jumps out of every seam from the top down, and it goes on trickling for a second. pos: the middle of the cell; width, height, length its size. */
  cell_sag: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, w = (s.o?.width ?? 6 * k) / 2, h = (s.o?.height ?? 5 * k) / 2, l = (s.o?.length ?? 4 * k) / 2, wave = (t, n) => fx.later(t, () => { fx.env(p, P); fx.E.floor = -1e4; for (let i = 0, m = fx.count(n); i < m; i++) { const f = ri(0, 3), a = rr(-1, 1); _w.set(p.x + (f < 2 ? a : f === 2 ? 1 : -1) * w, p.y + h * (1 - 1.7 * Math.min(1, t) * rnd() - 0.2 * rnd()), p.z + (f < 2 ? (f ? 1 : -1) : a) * l); _d.set((_w.x - p.x) * 0.25, rr(-1.4, 0.3), (_w.z - p.z) * 0.25); puff(fx, rnd() < 0.86 ? T.seam : T.scrap, _w, _d, k * rr(0.9, 1.6)); } });
    for (let i = 0; i < 6; i++) wave(0.02 + i * 0.15, 9 - i); fx.ctx.cameraRig.shake(0.1 * k, { pos: p, radius: 12 });
  },
  /** What is left in the air when the valve has shut. from/pos to `to`: along the lane. */
  gas_haze: (fx, s) => { const k = s.k, to = s.o?.to?.isVector3 ? s.o.to : _q.copy(s.pos).addScaledVector(s.d, s.o?.length ?? 4 * k); _b.copy(to); fx.E.floor = -1e4; for (let i = 0, m = fx.count(9); i < m; i++) { _w.lerpVectors(s.pos, _b, (i + rnd()) / m); disc(UP, _v); _w.addScaledVector(_v, 0.7 * k); _d.subVectors(_b, s.pos).normalize().multiplyScalar(rr(1, 4)); puff(fx, T.gasHang, _w, _d, k * rr(0.8, 1.3)); } },

  // ── wind
  /** The dust of a streamer that stands up all of a sudden. */
  streamer_dust: (fx, s) => { const k = s.k; _s.copy(s.d); if (Math.abs(_s.y) > 0.9) _s.copy(AFT); burst(fx, T.seam, 5, s.pos, _s, 0.4, 1.5, 4.5, 0.8 * k, 0.2 * k); burst(fx, T.scrap, 1, s.pos, _s, 0.5, 2, 5, 0.6 * k); },

  // ── ballast
  /** A block lets go of its hook: salt off the edges, and a curtain that the wind takes. pos: the block, scale 1 is one of ten tonnes. */
  ballast_drop: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; fx.E.floor = -1e4; for (let i = 0, m = fx.count(22); i < m; i++) { const a = rr(-0.85, 0.85) * k, f = ri(0, 3); _w.set(p.x + (f < 2 ? a : f === 2 ? 0.85 * k : -0.85 * k), p.y + rr(-0.6, 0.8) * k, p.z + (f < 2 ? (f ? 0.85 : -0.85) * k : a)); _d.set((_w.x - p.x) * 0.8, -rr(0.5, 4), (_w.z - p.z) * 0.8); puff(fx, i % 4 ? T.saltHaze : T.rockGrit, _w, _d, k * (i % 4 ? rr(0.8, 1.3) : 0.8)); } lumps(fx, 5, p, DOWN, 0.6, 1, 4, 1.4, 3, P); sparks(fx, K.flange, 14, _w.copy(p).setY(p.y + 0.9 * k), DOWN, 1.1, 2, 8, 1.1); },
  /**
   * It has arrived in Basin Nine. Seen from the ship: a white ring that jumps open in a dark street without a sound, the lamps round it going out, and after a second and a half only a place where there is no light any more. pos: the street.
   */
  ballast_land: (fx, s) => {
    const k = s.k, p = s.pos.clone(), dim = fx.airLum ?? 0.3; fx.E.reset(); fx.E.air = 1; fx.E.sun = 0.6; for (let i = 0, m = fx.count(20); i < m; i++) { const a = ((i + rnd()) / m) * 6.283, v = rr(26, 38) * k; _w.set(p.x + Math.cos(a) * 3 * k, p.y + rr(9, 12) /* over the roofs, or they cut it to pieces */, p.z + Math.sin(a) * 3 * k); _d.set(Math.cos(a) * v, rr(0, 3), Math.sin(a) * v); puff(fx, T.farRing, _w, _d, k * rr(0.8, 1.2)); } for (let i = 0; i < 4; i++) { disc(UP, _v); _w.set(p.x + _v.x * 2, p.y + 10, p.z + _v.z * 2); _d.set(_v.x * 4, rr(8, 16), _v.z * 4); puff(fx, T.farRing, _w, _d, 1.1 * k); }
    glow(fx, T.glow, _w.copy(p).setY(p.y + 12), 11 * k, 0.5 + 0.5 * dim, 0.3, [1, 0.8, 0.55]); /* the street lamps in its own dust, before they go */ fx.gas.dark(p, 24 * k); for (let i = 0; i < 7; i++) { const a = i * 2.4 + rnd(), r = rr(9, 24) * k, q = new Vector3(p.x + Math.cos(a) * r, p.y + 15, p.z + Math.sin(a) * r); fx.later(0.12 + r * 0.045 + rr(0, 0.12), () => { fx.E.reset(); glow(fx, T.glow, q, 2.6, 2.4, 0.14, [1, 0.66, 0.34]); }); }
  },
  /** One comes down on the skiff's deck: it goes to pieces, and the wind has the rest over the side. pos on the deck. */
  ballast_hit: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; p.y += 0.06; skirt(fx, T.saltHaze, p, 14, 0.7 * k, 7, 1.5 * k); burst(fx, T.saltHaze, 7, _q.copy(p).setY(p.y + 0.7), UP, 0.9, 1.5, 5, 1.9 * k, 0.6); jets(fx, T.rockJet, 9, p, UP, 0.9, 5, 10, 1.6 * k, 0.5); burst(fx, T.rockGrit, 9, p, UP, 0.95, 3, 9, 1.2 * k, 0.6); slabs(fx, 6, _q, UP, 0.95, 3, 7, 0.5, 1.2, P, 0.6); lumps(fx, 12, _q, UP, 0.95, 3, 9, 1.6, 4, P); sparks(fx, K.picks, 26, p, UP, 1, 4, 12, 1.4); sparks(fx, K.crystal, 14, _q, UP, 1, 3, 10, 1.3); glow(fx, T.rays, p, 1.8 * k, 9, 0.08, HOT); fx.light(_q, { color: [1, 0.74, 0.5], peak: 70 * k, radius: 11, life: 0.2 }); if (fx.E.near && fx.E.ground) fx.decals.add(DECAL.salt, 2, s.pos, UP, 2.6 * k, fx.E.ground, { alpha: 0.9, life: 40, tint: SALT }); fx.ctx.cameraRig.shake(0.6 * k, { pos: p, radius: 16 }); },
  /** The block of an adjuster goes, in his arms or where he has thrown it. scale 1: 0.8 m. */
  block_burst: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; burst(fx, T.saltHaze, 8, p, s.n, 1.2, 1.5, 5.5, 1.4 * k, 0.3 * k); jets(fx, T.rockJet, 6, p, s.n, 1.1, 4, 9, 1.2 * k, 0.2); burst(fx, T.rockGrit, 8, p, s.n, 1.2, 3, 8, k, 0.3); slabs(fx, 3, p, s.n, 1, 2.5, 6, 0.35, 0.8, P, 0.2); lumps(fx, 9, p, s.n, 1.1, 3, 8, 1.2, 3, P); sparks(fx, K.crystal, 18, p, s.n, 1.2, 3, 10, 1.2); fx.light(p, { color: [1, 0.85, 0.7], peak: 26 * k, radius: 8, life: 0.14 }); if (fx.E.near && fx.E.ground && s.stamp !== false && p.y - fx.E.floor < 0.8) fx.decals.add(DECAL.salt, 2, _w.set(p.x, fx.E.floor, p.z), UP, 1.8 * k, fx.E.ground, { alpha: 0.85, life: 45, tint: SALT }); fx.ctx.cameraRig.shake(0.28 * k, { pos: p, radius: 14 }); },

  // ── the hull
  /** Metal along the hull or a landing. */
  hull_spark: (fx, s) => { const k = s.k; sparks(fx, K.flange, 16, s.pos, s.d, 0.9, 2, 9, 1.1 * k); sparks(fx, K.guide, 5, s.pos, s.d, 0.7, 3, 10, k); glow(fx, T.rays, s.pos, 0.7 * k, 10, 0.07, HOT); burst(fx, T.seam, 2, s.pos, s.n, 0.9, 0.6, 2, 0.9 * k); fx.light(s.pos, { color: HOT, peak: 16 * k, radius: 7, life: 0.12 }); },
  /** Somebody has gone through the cover. pos: the hole, dir: the way they went. Long strips beat in it for a while. */
  canvas_tear: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform, d = s.d.clone(); fx.E.floor = -1e4; perp(d, _x); _y.crossVectors(d, _x); burst(fx, T.scrap, 16, p, d, 0.7, 2, 9, 1.5 * k, 0.6 * k); burst(fx, T.seam, 9, p, d, 1, 1, 5, 1.6 * k, 0.7 * k); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + rr(-0.3, 0.3); _v.copy(_x).multiplyScalar(Math.cos(a)).addScaledVector(_y, Math.sin(a)); _w.copy(p).addScaledVector(_v, 0.75 * k); _s.copy(d).addScaledVector(_v, -0.35); fx.gas.flap(_w, _s, rr(0.8, 1.5) * k, rr(0.12, 0.22) * k, { P, life: 5, beat: 0.2, speed: 24 }); } },

  // ── what breaks off her
  /** A belly door is blown off its hinges, or shot. normal: away from the hull. */
  door_burst: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform, n = s.n.clone(); glow(fx, T.core, p, 1.4 * k, 30, 0.08, HOT); glow(fx, T.rays, p, 3 * k, 12, 0.1, HOT); glow(fx, T.glow, p, 4 * k, 1.4, 0.2, WAX); sparks(fx, K.flange, 70, p, n, 1.3, 4, 17, 1.6 * k); sparks(fx, K.brass, 20, p, n, 1.2, 3, 12, 1.4 * k); plates(fx, 13, p, n, 4, 12, 0.6, 1.8, P, ENAMEL); burst(fx, T.saltHaze, 11, p, n, 1.1, 2, 8, 2.6 * k, 0.8); jets(fx, T.rockJet, 8, p, n, 0.9, 4, 10, 2 * k, 0.4); lumps(fx, 12, p, n, 1, 2, 8, 2, 5, P); burst(fx, T.billow, 6, p, n, 0.9, 3, 8, 1.4 * k, 0.4); fx.light(p, { color: [1, 0.6, 0.4], peak: 380 * k, radius: 28, life: 0.42 }); fx.ctx.cameraRig.shake(0.55 * k, { pos: p, radius: 50 }); for (let i = 1; i < 7; i++) fx.later(i * rr(0.16, 0.26), () => { fx.env(p, P); sparks(fx, K.flange, 11, p, DOWN, 1.1, 2, 8, 1.3); burst(fx, T.saltHaze, 2, p, DOWN, 0.5, 1, 4, 1.6 * k, 0.6); }); },
  /** A tray of blocks comes down on the deck. pos: middle of it on the deck, radius 2. */
  pan_slam: (fx, s) => { const k = s.k, r = s.o?.radius ?? (s.o?.width ? s.o.width / 2 : 2 * k), p = s.pos.clone(), P = s.platform; p.y += 0.06; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; _v.set(Math.cos(a), 0.3, Math.sin(a)).normalize(); _w.set(p.x + _v.x * r, p.y, p.z + _v.z * r); sparks(fx, K.flange, 6, _w, _v, 0.6, 4, 13, 1.4); if (i % 4 === 0) glow(fx, T.rays, _w, 1.1 * k, 9, 0.08, HOT); } skirt(fx, T.saltHaze, p, 16, r * 0.9, 9, 1.9 * k); burst(fx, T.seam, 8, p, UP, 0.95, 1, 4, 2 * k, r); lumps(fx, 9, _q.copy(p).setY(p.y + 0.5), UP, 0.95, 3, 7, 1.4, 3.4, P); flat(fx, p, UP, r * 0.6, 1.6, 0.3, [1, 0.85, 0.7]); fx.light(_q.setY(p.y + 1), { color: HOT, peak: 90 * k, radius: 14, life: 0.24 }); fx.casings.stir(p, 9, 0.9); fx.ctx.cameraRig.shake(0.65 * k, { pos: p, radius: 34 }); },
  /** One of the four links a pan hangs from parts: forged steel, and the rod sings. */
  link_burst: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; glow(fx, T.core, p, 1.1 * k, 34, 0.08, HOT); glow(fx, T.rays, p, 2.8 * k, 13, 0.1, HOT); glow(fx, T.waxBurst, p, 1.6 * k, 7, 0.14, WAX); sparks(fx, K.flange, 70, p, UP, 2, 4, 18, 1.5 * k); sparks(fx, K.brass, 14, p, UP, 1.8, 3, 11, 1.3 * k); plates(fx, 7, p, UP, 3, 10, 0.3, 0.8, P, ALLOY); jets(fx, T.grease, 6, p, UP, 1.7, 3, 9, 1.3 * k, 0.2); burst(fx, T.smokePuff, 5, p, UP, 1.4, 1, 4, 3 * k); fx.light(p, { color: [1, 0.66, 0.4], peak: 330 * k, radius: 22, life: 0.36 }); fx.ctx.cameraRig.shake(0.5 * k, { pos: p, radius: 36 }); for (const q of [1, -1]) fx.columns.whip(p, _a.set(q * 0.8, 0.5, 0.3).normalize(), 3 * k, P); for (let i = 1; i < 6; i++) fx.later(i * rr(0.12, 0.2), () => { fx.env(p, P); sparks(fx, K.flange, 9, p, DOWN, 1.2, 1, 7, 1.2); }); },
  /** A rigger's line is cut: the rope whips, the reel runs out. pos: where, dir: towards the anchor. */
  line_cut: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; for (const q of [1, -1]) fx.columns.whip(p, _a.copy(s.d).multiplyScalar(q), 2.2 * k, P); sparks(fx, K.flange, 14, p, s.d, 1.6, 2, 8, 1.1 * k); sparks(fx, K.wax, 6, p, s.d, 1.6, 1, 5, k); burst(fx, T.scrap, 4, p, s.d, 1.6, 1, 4, 0.6 * k); glow(fx, T.rays, p, 0.8 * k, 10, 0.07, HOT); fx.light(p, { color: HOT, peak: 14 * k, radius: 7, life: 0.12 }); },

  // ── rounds
  /** Cloth lets a round through: a slit whose lips beat, a pinch of dust, no light. */
  impact_canvas: (fx, s) => { const k = s.k; burst(fx, T.seam, 2, s.pos, s.n, 0.5, 0.8, 2.6, 0.7 * k); burst(fx, T.scrap, 2, s.pos, s.n, 0.7, 1, 4, 0.5 * k); perp(s.n, _x); if (rnd() < 0.75) { const q = rnd() < 0.5 ? 1 : -1; fx.gas.flap(s.pos, _s.copy(s.n).multiplyScalar(0.7).addScaledVector(_x, 0.6 * q).addScaledVector(AFT, 0.4), rr(0.16, 0.3) * k, 0.035 * k, { P: s.platform, life: 2.2, beat: 0.05, speed: 38 }); } if (s.stamp) fx.decals.add(DECAL.metal, 4, s.pos, s.n, rr(0.13, 0.18) * k, s.platform, { tint: [0.16, 0.16, 0.17], aspect: 0.4 }); },
  impact_rope: (fx, s) => { const k = s.k; burst(fx, T.seam, 2, s.pos, s.n, 0.8, 0.6, 2, 0.6 * k); burst(fx, T.scrap, 2, s.pos, s.n, 1, 0.8, 3, 0.4 * k); },
  impact_saltblock: (fx, s) => FX.impact_rocksalt(fx, s),
});

Object.assign(LOOP, {
  /**
   * Gas down a lane: there at once, cold, fast. pos: the valve; `to`, or dir and length (14); width 3.4 m; seconds 1.8. Shortened where something solid stands in it, unless that is where it was going. One keeps seeing what is in it.
   */
  gas_jet: {
    setup(fx, e) { brief(e, 1.8); aimLane(fx, e, AFT, 14); const k = e.k; openJet(fx, e, 1, (e.width ?? 3.4 * k) / 2); fx.E.air = 0.3; fx.E.floor = -1e4; burst(fx, T.gasBall, 9, e.pos, e.dir, 0.35, 5, 17, 1.2 * k, 0.4); burst(fx, T.scrap, 5, e.pos, e.dir, 0.3, 8, 18, k, 0.3); burst(fx, T.rockGrit, 5, _p.copy(e.pos).setY(e.pos.y - 0.5), e.dir, 0.15, 9, 19, 0.5 * k, 0.6); fx.ctx.cameraRig.shake(0.22 * k, { pos: e.pos, radius: 18 }); },
    tick(fx, e, dt) { blow(fx, e, dt, 24); }, end(fx, e) { e.gas?.stop(); e.gas = null; } },
  /** The warning: the valve sings, a needle of white that gets longer. seconds 0.35. */
  gas_whistle: { setup(fx, e) { brief(e, 0.35); aimLane(fx, e, AFT, 3); }, tick(fx, e, dt) { const u = isFinite(e.life) ? Math.min(1, e.t / e.life) : 1, k = e.k; fx.E.air = 0.3; for (let n = every(e, dt, 34 * fx.q * Math.max(0.5, e.lod)); n > 0; n--) { cone(e.dir, 0.02 + 0.05 * u, _v); _d.copy(_v).multiplyScalar(rr(9, 16) * (0.5 + 0.5 * u)); puff(fx, T.gasSpit, e.pos, _d, k * (0.7 + 0.8 * u)); } } },
  /** The same, up through a grating, for four seconds: it takes one along. pos: the valve; length 12, width 3. */
  riser_jet: {
    setup(fx, e) { brief(e, 4); if (!e.given) { e.aimed = true; e.dir.copy(UP); } aimLane(fx, e, UP, 12); openJet(fx, e, 0.8, (e.width ?? 3 * e.k) / 2); fx.E.floor = -1e4; for (let i = 0; i < 12; i++) { disc(UP, _v).multiplyScalar(1.3 * e.k * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); _w.y += 0.5; puff(fx, T.rockGrit, _w, _d.set(_v.x, rr(6, 13), _v.z), 0.6); } fx.ctx.cameraRig.shake(0.16 * e.k, { pos: e.pos, radius: 12 }); },
    tick(fx, e, dt) { blow(fx, e, dt, 15); const w = (e.width ?? 3 * e.k) / 2; e.acc2 += dt * 16 * fx.q * e.lod; while (e.acc2 > 1) { e.acc2 -= 1; _w.set(e.pos.x + rr(-w, w), e.pos.y + 0.4, e.pos.z + rr(-w, w)); puff(fx, rnd() < 0.7 ? T.rockGrit : T.scrap, _w, _d.set(rr(-0.4, 0.4), rr(7, 13), rr(-0.4, 0.4)), rr(0.25, 0.5)); } }, end(fx, e) { e.gas?.stop(); e.gas = null; } },
  /** The cell fills: folds snap out one after the other, a little dust each time. pos, width, height, length as cell_sag; 2.5 s. */
  cell_fill: { setup(fx, e) { brief(e, 2.5); }, tick(fx, e, dt) { const w = (e.width ?? 6 * e.k) / 2, h = (e.h ?? 5 * e.k) / 2, l = (e.len ?? 4 * e.k) / 2; fx.E.floor = -1e4; for (let n = every(e, dt, 9 * fx.q * e.lod); n > 0; n--) { const a = rr(-1, 1), z = rnd() < 0.5 ? 1 : -1; _w.set(e.pos.x + a * w, e.pos.y + rr(-h, h) * 0.9, e.pos.z + z * l); burst(fx, T.seam, 2, _w, _s.set(0, 0.2, z).normalize(), 0.5, 0.8, 2.4, e.k); } } },
  /**
   * Wind across a lane: threads of cloud and salt, faster than anything else in the picture. pos: the middle of the lane on its floor, dir: where it blows, length along it, width across, height 3.2. rate below 0.6: it is only getting up. Drawn in drawAir.
   */
  gust_streak: { setup(fx, e) { brief(e, 1.8); aimLane(fx, e, AFT, 12); e.width ??= 5; e.h ??= 3.2; e.seed = rnd() * 9; }, tick(fx, e, dt) { const full = e.rate >= 0.6; _x.set(-e.dir.z, 0, e.dir.x); fx.E.air = 0; fx.E.floor = -1e4; for (let n = every(e, dt, (full ? 36 : 7) * fx.q); n > 0; n--) { _w.copy(e.pos).addScaledVector(e.dir, -e.len * rr(0.2, 0.6)).addScaledVector(_x, rr(-0.5, 0.5) * e.width); _w.y += rr(0.1, 0.9) * e.h; _d.copy(e.dir).multiplyScalar(full ? rr(15, 21) : rr(6, 9)); const o = puff(fx, rnd() < 0.55 ? T.gasRag : T.saltHaze, _w, _d, full ? 1.3 : 0.7); if (o >= 0) { fx.puffs.d[o + O.ALPHA] *= full ? 0.75 : 0.45; fx.puffs.axis(o, e.dir.x, e.dir.y, e.dir.z); } } } },
  /** Under the skiff's nacelles when she puts in: what lies on the landing runs away from her. pos/node: her deck; radius 3. */
  skiff_wash: { setup(fx, e) { brief(e, 2); }, tick(fx, e, dt) { const r = e.radius ?? 3 * e.k, f = Math.min(1, (e.life - e.t) / 0.6); for (let n = every(e, dt, 20 * fx.q * e.lod * f); n > 0; n--) { const a = rnd() * 6.283; _v.set(Math.cos(a), 0, Math.sin(a)); _w.copy(e.pos).addScaledVector(_v, r * rr(0.8, 1.5)); _w.y += rr(-0.4, 0.2); _d.copy(_v).multiplyScalar(rr(4, 9)); _d.y = rr(-0.5, 0.8); puff(fx, rnd() < 0.7 ? T.seam : T.gasSpit, _w, _d, rr(1, 1.8) * e.k); } } },
  /** Past somebody who falls: the ship goes up. Follows the camera; until stopped. */
  overboard_wind: { setup(fx, e) { e.seed = rnd() * 9; }, tick(fx, e, dt) { const c = fx.ctx.camera.position; fx.E.reset(); fx.E.air = 0; for (let n = every(e, dt, 34 * fx.q); n > 0; n--) { const a = rnd() * 6.283, r = rr(0.9, 3.6); _w.set(c.x + Math.cos(a) * r, c.y - rr(4, 8), c.z + Math.sin(a) * r); _d.set(rr(-0.6, 0.6), rr(3, 9), rr(-0.6, 0.6)); if (rnd() < 0.5) puff(fx, T.scrap, _w, _d, rr(0.6, 1.5)); else sparks(fx, K.rivetfall, 1, _w, UP, 0.02, 5, 9); } } },
  /** The end of the beam goes past: the air behind it. node/pos: a point on it; length along `along` (or dir). */
  beam_wake: { setup(fx, e) { brief(e, 1.2); e.len ??= 6; e.at0 ??= new Vector3(); e.at0.copy(e.pos); e.seed = rnd() * 9; }, tick(fx, e, dt) { axisOf(e, _x); _d.subVectors(e.pos, e.prev).divideScalar(Math.max(1e-3, dt)); const v = Math.min(1, _d.length() / 8); if (v > 0.05) _d.clampLength(0, 14).multiplyScalar(0.5); for (let n = every(e, dt, (4 + 18 * v) * fx.q * e.lod); n > 0; n--) { _w.copy(e.pos).addScaledVector(_x, rr(-0.5, 0.5) * e.len); puff(fx, rnd() < 0.6 ? T.gasSpit : T.seam, _w, _d, rr(1.2, 2.2) * e.k); if (rnd() < 0.2) sparks(fx, K.flange, 1, _w, DOWN, 0.6, 1, 4); } } },
  /** A robot on its line, on its way through the air. node, or from and to: half a second. */
  rigger_swing: { setup(fx, e) { brief(e, 0.6); e.seed = rnd() * 9; (e.at0 ??= new Vector3()).copy(e.pos); }, tick(fx, e, dt) { if (e.given && !e.node) { const u = Math.min(1, e.t / e.life); _p.lerpVectors(e.at0, e.to, u); _p.y -= Math.sin(u * 3.1416) * 0.12 * e.at0.distanceTo(e.to); } else _p.copy(e.pos); (e.look ??= new Vector3()).copy(_p); for (let n = every(e, dt, 16 * fx.q); n > 0; n--) puff(fx, T.gasSpit, _p, _d.set(rr(-0.5, 0.5), rr(-0.5, 0.5), rr(-0.5, 0.5)), 1.2 * e.k); if (rnd() < dt * 10) sparks(fx, K.guide, 3, _p, UP, 1.5, 1, 4); } },
  /** The settling valve: everything the ship still has, out through one hole. pos, dir up, length 26, width 3; until stopped. */
  settle_gas: {
    setup(fx, e) { aimLane(fx, e, UP, 26); e.width ??= 3.6 * e.k; openJet(fx, e, 1.5, e.width / 2); fx.E.floor = -1e4; burst(fx, T.gasBall, 16, e.pos, e.dir, 0.4, 6, 22, 2.2 * e.k, 0.6); skirt(fx, T.gasBall, e.pos, 12, 0.8, 7, 1.3 * e.k); fx.ctx.cameraRig.shake(0.4 * e.k, { pos: e.pos, radius: 26 }); },
    tick(fx, e, dt) { blow(fx, e, dt, 26); e.acc2 += dt * 8 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; fx.E.air = 1; _w.copy(e.pos).addScaledVector(e.dir, e.reach * rr(0.6, 1)); disc(e.dir, _x); _d.copy(e.dir).multiplyScalar(rr(4, 9)).addScaledVector(_x, 2.5); puff(fx, T.stackBall, _w, _d, 1.5 * e.k); } }, end(fx, e) { e.gas?.stop(); e.gas = null; } },
  /** The ship lies down on the flats: salt goes up along the whole of the keel, first where she touches, then everywhere. pos: under the middle of her, dir: along the keel; length 380, width 26; seconds 9. */
  ship_settle: { setup(fx, e) { brief(e, 9); if (!e.aimed || Math.abs(e.dir.y) > 0.5) e.dir.copy(AFT); e.len ??= 380 * e.k; e.width ??= 26 * e.k; }, tick(fx, e, dt) { const u = Math.min(1, e.t / e.life), run = Math.min(1, 0.12 + u * 2.2), f = 1 - u; _x.set(-e.dir.z, 0, e.dir.x); fx.E.floor = e.pos.y; for (let n = Math.min(9, every(e, dt, 74 * f * fx.q)); n > 0; n--) { const q = rnd() < 0.5 ? 1 : -1; _w.copy(e.pos).addScaledVector(e.dir, rr(-0.5, 0.5) * run * e.len).addScaledVector(_x, q * e.width * rr(0.2, 0.5)); _w.y += rr(0.5, 2.5); _d.copy(_x).multiplyScalar(q * rr(5, 15) * (0.4 + 0.6 * f)); _d.y = rr(1, 7); puff(fx, T.keelDust, _w, _d, rr(0.9, 1.7)); } } },
  /** Shreds of cloud that go by near the camera, outside. radius 26. */
  cloud_wisp: { setup(fx, e) { e.seed = rnd() * 9; }, tick(fx, e, dt) { const c = e.node ? e.pos : fx.ctx.camera.position, R = e.radius ?? 26; _s.copy(fx.wind).setY(0); if (_s.lengthSq() < 1) return; _s.normalize(); fx.E.reset(); for (let n = every(e, dt, 2.6 * fx.q * e.rate); n > 0; n--) { const a = rnd() * 6.283, r = rr(9, R); _w.set(c.x + Math.cos(a) * r, c.y + rr(-0.5, 0.4) * r, c.z + Math.sin(a) * r).addScaledVector(_s, -9); if (breeze(_w) < 0.9) continue; const o = puff(fx, T.wisp, _w, _d.copy(fx.wind), rr(0.7, 1.3)); fx.puffs.axis(o, _s.x, _s.y, _s.z); } } },
});
function axisOf(e, out) { out.copy(e.along ?? e.dir); if (Math.abs(out.y) > 0.9 && !e.along) out.set(1, 0, 0); return out.normalize(); }

/**
 * n threads that race through a tube round c, r0 to r1 metres out, `span` metres of it, along unit vector dir at v m/s. g: how bright.
 */
function rush(L, c, dir, n, r0, r1, span, v, len, w, g, time, seed) {
  perp(dir, _x); _y.crossVectors(dir, _x); for (let i = 0; i < n; i++) { const h = (i * 0.61803 + seed) % 1, a = i * 2.39996 + seed, r = r0 + (r1 - r0) * h, ph = ((time * v * (0.8 + 0.4 * h)) / span + ((h * 7.31) % 1)) % 1, f = g * Math.sin(ph * 3.1416); _p.copy(c).addScaledVector(_x, Math.cos(a) * r).addScaledVector(_y, Math.sin(a) * r).addScaledVector(dir, (ph - 0.5) * span); L.add(LINE.streak, _p.x - dir.x * len, _p.y - dir.y * len, _p.z - dir.z * len, _p.x, _p.y, _p.z, w * 0.4, w, f * 0.92, f * 0.97, f * 1.06, h, 0, 0, 0.2); }
}
/** Streaks of moving air; called between lines.begin() and lines.end(). air: {on, dir, speed, kind}, what blows at the player. */
export function drawAir(fx, L, air) {
  const time = fx.uniforms.uTime.value, cam = fx.ctx.camera.position, lum = fx.airLum ?? 0.3, own = !fx.ctx.photo?.active && !fx.ctx.game.cinematic; for (const e of fx.list) {
    if (!e.on) continue; if (e.name === 'gust_streak') { const full = e.rate >= 0.6, f = (full ? 1 : 0.4) * Math.min(1, e.t / 0.15) * Math.min(1, (e.life - e.t) / 0.3), n = Math.round((full ? 26 : 9) * Math.max(0.5, fx.q)), span = e.len + 7; _x.set(-e.dir.z, 0, e.dir.x); for (let i = 0; i < n; i++) { const h = (i * 0.61803 + e.seed) % 1, j = (i * 0.75488 + e.seed) % 1, ph = ((time * (full ? 26 : 11) * (0.8 + 0.4 * h)) / span + ((h * 7.31) % 1)) % 1, l = (full ? 2.6 : 1.1) * (0.7 + h), g = 2.1 * lum * f * Math.sin(ph * 3.1416); _p.copy(e.pos).addScaledVector(e.dir, (ph - 0.5) * span).addScaledVector(_x, (j - 0.5) * e.width); _p.y += 0.08 + h * e.h; L.add(LINE.streak, _p.x - e.dir.x * l, _p.y, _p.z - e.dir.z * l, _p.x, _p.y, _p.z, 0.01, 0.03, g, g, g * 1.06, h, 0, 0, 0.2); } }
    else if (e.name === 'overboard_wind' && own) rush(L, cam, UP, Math.round(40 * Math.max(0.5, fx.q)), 0.7, 5, 16, 34, 2.8, 0.013, Math.min(1.4, 0.5 + lum) * Math.min(1, e.t / 0.08), time, e.seed);
    else if (e.name === 'rigger_swing' && e.look) { const o = e.last ??= new Vector3().copy(e.look), g = 1.2 * lum; if (e.t < 0.06) o.copy(e.look); L.add(LINE.streak, o.x, o.y, o.z, e.look.x, e.look.y, e.look.z, 0.05, 0.26, g, g, g, e.seed, 0, 0, 0.3); o.lerp(e.look, 0.12); }
    else if (e.name === 'beam_wake' || e.name === 'jib_wake') { axisOf(e, _x); const o = e.at0, g = 0.55 * lum; for (const q of [-0.5, 0, 0.5]) { _p.copy(o).addScaledVector(_x, q * e.len); _q.copy(e.pos).addScaledVector(_x, q * e.len); if (_p.distanceToSquared(_q) > 0.04) L.add(LINE.streak, _p.x, _p.y, _p.z, _q.x, _q.y, _q.z, 0.05, 0.35 * e.k, g, g, g * 1.05, q, 0, 0, 0.3); } o.lerp(e.pos, 0.14); }
  }
  if (air?.on && own) rush(L, _a.copy(cam).addScaledVector(air.dir, 1.5), air.dir, Math.round(20 * Math.max(0.5, fx.q)), 0.8, 3.4, 13, air.speed * 2.6 + 8, 1.6, 0.01, 0.8 * lum, time, 0.37);
}

/** Bodies made of a line each: jets, strips of cloth; and the dark a block leaves behind in the town (telegraph type 6). Pooled, no draw call of their own. */
export class Gas {
  constructor(fx) {
    this.fx = fx; const V = () => new Vector3(); this.uid = 0; this.jets = Array.from({ length: 10 }, () => ({ on: false, id: 0, e: null, gen: 0, a: V(), d: V(), H: 10, w: 1, v: 1, t: 0, out: 0, sun: 1, low: 0, dark: false, seed: 0 }));
    this.flaps = Array.from({ length: 40 }, () => ({ on: false, id: 0, P: null, a: V(), la: V(), d: V(), ld: V(), L: 1, w: 0.1, t: 0, life: 1, beat: 0.1, speed: 20, sun: 1, seed: 0 })); this.darks = Array.from({ length: 12 }, () => ({ on: false, id: 0, c: V(), r: 20, t: 0, life: 45, seed: 0 }));
  }
  /** A free one, else the one nearest to its end. */
  _slot(list) { let s = list[0], most = -1; for (const q of list) { const v = q.on ? (q.life ? q.t / q.life : q.t * 0.01) : 9; if (v > most) { most = v; s = q; } } s.on = true; s.id = ++this.uid; s.t = 0; s.seed = rnd() * 9; return s; }
  /** The column that belongs to an emitter: H metres long, w half its width, v: how hard (1). It is there within a tenth of a second; when it stops, its tail runs out after it. */
  jet(e, H, w, v = 1) { const s = this._slot(this.jets), id = s.id; s.e = e; s.gen = e.gen; s.a.copy(e.pos); s.d.copy(e.dir); s.H = H * (e.blunt ? 1.15 : 1); s.w = w; s.v = v; s.out = 0; s.dark = breeze(e.pos) < 0.1; s.low = breeze(e.pos) > 0.4 ? 0.55 : 0; /* outside most of it is in the light, wherever the valve is */ s.sun = Math.max(s.low, e.sun ?? 0); return { stop() { if (s.id === id) s.e = null; } }; }
  /** A strip that beats from its fixed end p towards dir. */
  flap(p, dir, L, w, { P = null, life = 3, beat = 0.15, speed = 24 } = {}) { const s = this._slot(this.flaps); s.P = P; s.a.copy(p); s.d.copy(dir).normalize(); s.L = L; s.w = w; s.life = life * rr(0.8, 1.2); s.beat = beat; s.speed = speed * rr(0.85, 1.15); s.sun = this.fx.E.sun; if (P) { P.toLocal(s.a, s.la); P.dirToLocal(s.d, s.ld); } return s; }
  dark(p, r) { const s = this._slot(this.darks); s.c.copy(p); s.c.y += 18; /* over the roofs: from up here it covers the lamps under it */ s.r = r; }
  get live() { let n = 0; for (const L of [this.jets, this.flaps, this.darks]) for (const s of L) if (s.on) n++; return n; }
  clear() { for (const L of [this.jets, this.flaps, this.darks]) for (const s of L) { s.on = false; s.e = s.P = null; } }
  update(dt) {
    for (const s of this.jets) { if (!s.on) continue; s.t += dt; if (s.e && (!s.e.on || s.e.gen !== s.gen)) s.e = null; if (s.e) { s.a.copy(s.e.pos); s.d.copy(s.e.dir); s.sun = s.dark ? 0 : Math.max(s.e.sun, s.low); } else if ((s.out += dt) > 0.6) s.on = false; }
    for (const s of this.flaps) { if (!s.on) continue; if ((s.t += dt) > s.life || (s.P && !s.P.enabled)) { s.on = false; s.P = null; } else if (s.P) { s.P.toWorld(s.la, s.a); s.P.dirToWorld(s.ld, s.d); } } for (const s of this.darks) if (s.on && (s.t += dt) > s.life) s.on = false;
  }
  draw(L, tele) {
    const g = this.fx.gasGain ?? 1; for (const s of this.jets) {
      if (!s.on) continue; const head = Math.min(1.6, (s.t * 150 + 2) / s.H), cut = s.e ? 0 : Math.max(1e-3, (s.out * 48) / s.H), f = s.e ? 1 : 1 - s.out / 0.6; if (cut >= 1) { s.on = false; continue; } _b.copy(s.a).addScaledVector(s.d, s.H);
      L.add(LINE.gas, s.a.x, s.a.y, s.a.z, _b.x, _b.y, _b.z, s.w * 0.5, s.w * 1.35, 0.86 * g, s.sun, 0.42 * f * s.v, s.seed, head, cut, 0.5); _b.copy(s.a).addScaledVector(s.d, s.H * 0.72); L.add(LINE.gas, s.a.x, s.a.y, s.a.z, _b.x, _b.y, _b.z, s.w * 0.22, s.w * 0.62, 0.95 * g, s.sun, 0.5 * f * s.v, s.seed + 3.7, Math.min(1.6, head / 0.72), Math.min(1, cut / 0.72), 0.3);
    }
    for (const s of this.flaps) { if (!s.on) continue; const f = Math.min(1, (s.life - s.t) / 0.4), l = s.L * Math.min(1, 0.4 + s.t / 0.08); _b.copy(s.a).addScaledVector(s.d, l); L.add(LINE.cloth, s.a.x, s.a.y, s.a.z, _b.x, _b.y, _b.z, s.w, s.w * 0.7, 0.4, s.sun, f, s.seed, s.speed, s.beat, 0.03); }
    for (const s of this.darks) { if (!s.on) continue; const u = Math.min(1, Math.max(0, s.t - 0.45) / 1.2); _col[0] = 0.86 * u * Math.min(1, (s.life - s.t) / 8); _col[1] = 1; _col[2] = s.seed; const r = s.r * (0.6 + 0.4 * u); tele.add(6, s.c, _x.set(1, 0, 0), _y.set(0, 0, -1), r, r, _col, 0); }
  }
}
