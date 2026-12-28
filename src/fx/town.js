// Part four: Basin Nine. Salt falling out of tipped buckets, steam out of grates and off pans, splintered doors, the parted cable, lime and paving.
// Templates, recipes (same signatures as effects.js) and the bodies of falling salt and standing steam (Columns). What the Paymaster needs is in coin.js, what plays by itself in square.js.
// Everything here is white and stands before white walls in a high sun: shape comes from shaded cores, ragged edges and the shadow it throws on the ground, never from brightness.
import { Vector3 } from 'three';
import { cone, disc, floorUnder, inSun, perp, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, glow, puff, sparks } from './effects.js';
import { CHUNKS } from './debris.js';
import { DECAL } from './marks.js';
import { LINE } from './lines.js';
import { CONFIG } from '../core/config.js';
import { BUCKET } from '../world/layout.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), G = CONFIG.gravity;
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _s = new Vector3(), _x = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _col = [0, 0, 0];
const LOAD = [0.8, 0.79, 0.77], /** Salt in its own shadow. */ HEAVY = [0.42, 0.445, 0.5], LIME = [0.74, 0.715, 0.67], STONE = [0.6, 0.57, 0.52], RUST = [0.2, 0.1, 0.055], DOOR = [[0.36, 0.055, 0.03], [0.42, 0.075, 0.04], [0.3, 0.05, 0.03], [0.74, 0.7, 0.62]], CLOD = [1.55, 1.6, 1.66], IRON = [[0.2, 0.2, 0.21], [0.3, 0.13, 0.07], [0.42, 0.4, 0.37]];
const VAPOUR = [0.86, 0.885, 0.92], SHADED = [0.58, 0.61, 0.665], AMBER = [1, 0.5, 0.1], CRATER = [0.62, 0.58, 0.52], DENT = [0.5, 0.48, 0.45];
/** When the salt leaves the tub after the plate was struck, and for how long it runs. */
export const POUR = { at: 0.28, run: 0.42 };
/** What has to be read from across the square is drawn a little larger there. */
const bold = (fx, p) => 1 + 0.45 * Math.min(1, Math.max(0, (fx.ctx.camera.position.distanceTo(p) - 14) / 26));

Object.assign(T, {
  /** The body of the burst: dense, heavy, it opens at once and sinks back. */
  loadCloud: { sheet: S.dust, size: [0.7, 0.95], grow: [1.9, 2.4], ease: 4, life: [0.75, 1.25], alpha: 1, in: 0.02, out: 0.45, outPow: 1.2, tint: LOAD, vary: 0.07, drag: 3.6, rise: -4.5, wind: 0.5, turb: 0.8, erode: 0.55, spin: 0.35, soft: 0.6, framePow: 0.75 },
  /** Thrown out flat along the street. */
  loadSkirt: { sheet: S.dust, size: [0.36, 0.55], grow: [2.6, 3.4], ease: 2.8, life: [0.6, 1.05], alpha: 0.9, in: 0.02, out: 0.3, outPow: 1.4, tint: LOAD, vary: 0.07, drag: 4.2, rise: -1.5, wind: 0.6, turb: 0.8, erode: 0.65, spin: 0.5, soft: 0.6, framePow: 0.8 },
  loadHang: { sheet: S.dust, size: [1, 1.4], grow: [1.9, 2.4], ease: 1.8, life: [1.8, 2.8], alpha: 0.34, in: 0.12, out: 0.3, outPow: 1.4, tint: LOAD, vary: 0.05, drag: 1.4, rise: 0.25, wind: 0.8, turb: 0.8, erode: 0.7, spin: 0.15, soft: 1, frame0: [8, 18], frames: 44, low: 1 },
  loadJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.55, 0.85], grow: [1.9, 2.5], ease: 2.6, life: [0.32, 0.6], alpha: 1, out: 0.4, tint: LOAD, vary: 0.08, drag: 2.2, rise: -13, wind: 0.2, mode: 1, aspect: 1.5, floor: false, soft: 0.3 },
  loadGrit: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.2, 0.36], grow: [1.9, 2.7], life: [0.4, 0.75], alpha: 1, out: 0.55, tint: LOAD, vary: 0.1, drag: 1.2, rise: -15, wind: 0.2, floor: false, soft: 0.2 },
  /** What the falling salt loses on its way. */
  shed: { sheet: S.dust, size: [0.3, 0.5], grow: [2, 2.8], ease: 2, life: [0.3, 0.6], alpha: 0.45, in: 0.08, out: 0.3, outPow: 1.4, tint: LOAD, vary: 0.06, drag: 1.2, rise: -9, wind: 0.8, turb: 1, erode: 0.75, spin: 0.6, soft: 0.6, framePow: 0.8 },
  lime: { sheet: S.dust, size: [0.13, 0.22], grow: [2.8, 3.8], ease: 2.6, life: [0.7, 1.3], alpha: 0.7, in: 0.03, out: 0.25, outPow: 1.5, tint: LIME, vary: 0.08, drag: 3.4, rise: 0.05, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  limeJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.12, 0.2], grow: [1.9, 2.6], ease: 3, life: [0.2, 0.36], alpha: 0.95, out: 0.35, tint: LIME, drag: 3, rise: -6, wind: 0.3, mode: 1, aspect: 1.5, floor: false, soft: 0.2 },
  limeBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.08, 0.15], grow: [1.8, 2.6], life: [0.35, 0.65], alpha: 1, out: 0.5, tint: [0.62, 0.59, 0.54], drag: 1.4, rise: -11, wind: 0.3, floor: false, soft: 0.15 },
  paveDust: { sheet: S.dust, size: [0.11, 0.18], grow: [2.6, 3.6], ease: 2.6, life: [0.6, 1.1], alpha: 0.5, in: 0.03, out: 0.25, outPow: 1.5, tint: STONE, vary: 0.1, drag: 3.4, rise: 0.05, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  sawdust: { sheet: S.dust, size: [0.09, 0.15], grow: [2.6, 3.4], ease: 2.6, life: [0.5, 0.9], alpha: 0.5, in: 0.03, out: 0.25, outPow: 1.5, tint: [0.42, 0.31, 0.19], vary: 0.1, drag: 3.4, rise: 0.05, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  chip: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.07, 0.13], grow: [1.8, 2.6], life: [0.3, 0.6], alpha: 1, out: 0.5, tint: [0.4, 0.27, 0.14], drag: 1.4, rise: -10, wind: 0.3, floor: false, soft: 0.15 },
  // Steam in the sun: billows with a shaded underside, a dark heart low in the column, thin rags that tear off.
  billow: { sheet: S.smoke, size: [0.5, 0.72], grow: [2.2, 3], ease: 1.7, life: [0.62, 1.05], alpha: 0.78, in: 0.1, out: 0.3, outPow: 1.4, tint: VAPOUR, vary: 0.06, drag: 1.9, rise: 1.4, wind: 0.8, turb: 1.6, erode: 0.8, spin: 0.8, soft: 0.7, frame0: [5, 14], frames: 46, floor: false },
  heart: { sheet: S.smoke, size: [0.5, 0.7], grow: [1.5, 2], ease: 1.6, life: [0.35, 0.6], alpha: 0.62, in: 0.15, out: 0.4, tint: SHADED, vary: 0.1, drag: 1.2, rise: 1, wind: 0.4, turb: 1.4, erode: 0.7, spin: 1.2, soft: 0.6, frame0: [8, 18], frames: 38, floor: false },
  rag: { sheet: S.smoke, size: [0.8, 1.2], grow: [1.9, 2.5], ease: 1.4, life: [1, 1.7], alpha: 0.4, in: 0.15, out: 0.25, outPow: 1.4, tint: VAPOUR, vary: 0.05, drag: 1.3, rise: 0.7, wind: 0.9, turb: 1.4, erode: 0.95, spin: 0.35, soft: 0.8, frame0: [12, 24], frames: 38, floor: false, low: 1 },
  /** Along the ground round a grate, where the jet pushes the air away. */
  creep: { sheet: S.smoke, size: [0.4, 0.6], grow: [2.6, 3.4], ease: 2.2, life: [0.6, 1.1], alpha: 0.5, in: 0.08, out: 0.25, outPow: 1.4, tint: VAPOUR, vary: 0.06, drag: 3, rise: 0.6, wind: 0.7, turb: 1, erode: 0.9, spin: 0.5, soft: 0.6, frame0: [10, 20], frames: 42 },
  /** Off a pan of brine: it lies on the surface, then curls up in ropes. */
  pan: { sheet: S.smoke, size: [0.55, 0.9], grow: [2.2, 3], ease: 1.3, life: [1.9, 2.9], alpha: 0.3, in: 0.2, out: 0.3, outPow: 1.3, tint: VAPOUR, vary: 0.06, drag: 1.2, rise: 0.75, wind: 0.75, turb: 0.9, erode: 0.95, spin: 0.3, soft: 0.9, frame0: [8, 20], frames: 42, floor: false, low: 1 },
  drift: { sheet: S.smoke, size: [2, 2.8], grow: [1.7, 2.1], ease: 1.2, life: [4.5, 6.5], alpha: 0.17, in: 0.25, out: 0.45, outPow: 1.2, tint: VAPOUR, vary: 0.05, drag: 0.7, rise: 0.03, wind: 0.9, turb: 0.5, erode: 0.9, spin: 0.08, soft: 0.8, frame0: [16, 26], frames: 36, low: 1 },
  /** Far off, over the roofs. */
  stackBall: { sheet: S.smoke, size: [0.8, 1.2], grow: [3.4, 4.6], ease: 1.7, life: [1.7, 2.6], alpha: 0.85, in: 0.05, out: 0.3, outPow: 1.3, tint: VAPOUR, vary: 0.05, drag: 1.5, rise: 0.9, wind: 0.9, turb: 1.2, erode: 0.75, spin: 0.3, soft: 0.8, framePow: 0.8, floor: false },
  milk: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.14, 0.24], grow: [1.8, 2.6], life: [0.3, 0.55], alpha: 0.85, out: 0.5, tint: [0.66, 0.72, 0.72], drag: 1.6, rise: -9, wind: 0.2, floor: false, soft: 0.2 },
});
K.amber = { life: [0.2, 0.55], color: [18, 9, 1.4], power: [0.5, 1.5], width: 0.0095, drag: 1.4, gravity: 13, bounce: 0.45 };

// ── building blocks
/** Lumps of salt or lime: stones in another colour. */
const clods = (fx, n, p, dir, spread, v0, v1, k0, k1, platform, color = CLOD, life = 7) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); fx.debris.spawn('stone', p, _d, { platform, size: rr(k0, k1), spin: 14, color, life: life * rr(0.7, 1.2) }); } };
const jets = (fx, t, n, p, dir, spread, v0, v1, k, r = 0) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); const s = k * rr(0.75, 1.25); _w.copy(p).addScaledVector(_v, r + 0.3 * s * (Array.isArray(t.size) ? t.size[1] : t.size)); fx.puffs.axis(puff(fx, t, _w, _d, s), _v.x, _v.y, _v.z); } };
/** A ring of dust shot out along the ground from radius r. */
const skirt = (fx, t, p, n, r, v, k, lift = 0.14) => { for (let i = 0, m = fx.count(n); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a), rr(0.02, lift), Math.sin(a)); _w.copy(p).addScaledVector(_d, r); _w.y = p.y + 0.12; _d.multiplyScalar(v * rr(0.65, 1.2)); const o = puff(fx, t, _w, _d, k * rr(0.8, 1.25)); if (o >= 0 && t === T.loadSkirt && i % 3 === 0) fx.tint(o, HEAVY); } };
const plates = (fx, n, p, dir, v0, v1, k0, k1, platform, colors) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, 0.9, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); _d.y += 1.6; fx.debris.spawn(CHUNKS[ri(0, 3)], p, _d, { platform, size: rr(k0, k1), spin: 13, color: colors[ri(0, colors.length - 1)] }); } };
/** The panel (door, shopfront, thin wall) at a point: left in PANEL as middle, half width, half height. */
const PANEL = { c: new Vector3(), hw: 0.7, hh: 1.2 };
function panelAt(fx, p, n, P, o) {
  PANEL.c.copy(p); PANEL.hw = (o?.width ?? 1.6) / 2; PANEL.hh = (o?.height ?? 2.4) / 2; if (!P?.colliders) return PANEL; P.toLocal(p, _c); let best = 1.7;
  for (const c of P.colliders) { if (c.kind !== 'panel') continue; const a = c.aabb, dx = Math.max(0, a.min.x - _c.x, _c.x - a.max.x), dy = Math.max(0, a.min.y - _c.y, _c.y - a.max.y), dz = Math.max(0, a.min.z - _c.z, _c.z - a.max.z), d = Math.hypot(dx, dy, dz); if (d >= best) continue; best = d; P.toWorld(c.center, PANEL.c); PANEL.hw = Math.max(c.half.x, c.half.z); PANEL.hh = c.half.y; } return PANEL;
}
/** A random point of that panel in _w; n is the way through it. edge: on its frame. */
function onPanel(n, edge) { _x.set(n.z, 0, -n.x); if (_x.lengthSq() < 0.01) _x.set(1, 0, 0); _x.normalize(); let u = rr(-1, 1), v = rr(-1, 1); if (edge) { if (rnd() < 0.55) v = rr(0.9, 1.02); else u = u < 0 ? -1 : 1; } return _w.copy(PANEL.c).addScaledVector(_x, u * PANEL.hw).addScaledVector(UP, v * PANEL.hh); }

/** Two tonnes of salt arrive. pos on the ground; caught: on something in the air (the Paymaster) instead, where it bursts sideways and runs off. */
function saltBurst(fx, s, caught = false) {
  const k = s.k * bold(fx, s.pos), P = s.platform, p = s.pos.clone(); fx.E.slow = 1.1; const mid = p.clone().setY(p.y + 0.35 * k);
  skirt(fx, T.loadSkirt, p, caught ? 12 : 18, 0.9 * k, caught ? 7 : 11, 1.35 * k, 0.24);
  for (let i = 0, m = fx.count(caught ? 6 : 9); i < m; i++) { disc(UP, _v).multiplyScalar(0.85 * k * Math.sqrt(rnd())); _w.copy(mid).add(_v); _d.copy(_v).multiplyScalar(rr(1.4, 2.8)); _d.y = rr(2.4, 8) * Math.sqrt(k) * (1 - 0.35 * _v.length()); const o = puff(fx, T.loadCloud, _w, _d, k * rr(1.05, 1.5)); if (o >= 0 && i % 2) fx.tint(o, HEAVY); }
  jets(fx, T.loadJet, caught ? 7 : 11, p, UP, 0.8, 6, 12, 1.25 * k, 0.3); burst(fx, T.loadGrit, 9, mid, UP, 0.8, 3.5, 9, k, 0.5 * k); burst(fx, T.loadHang, 3, mid, UP, 0.8, 0.6, 1.8, 1.2 * k, 0.8 * k); clods(fx, caught ? 6 : 9, mid, UP, 0.9, 2.5, 6.5, 1.4, 3.8, P); fx.E.slow = 1;
  if (caught) { fx.columns.shade(p, 0, 0); return; } fx.columns.shade(p, 3.7 * k, 0.62, 2); if (fx.E.near) { fx.decals.add(DECAL.salt, 2, p, UP, 4.4 * k, fx.E.ground, { alpha: 0.95, life: 50, tint: LOAD }); fx.decals.add(DECAL.salt, 2, p, UP, 2.8 * k, fx.E.ground, { life: 50 }); }
}

Object.assign(FX, {
  /**
   * The load of a bucket: a column that falls and bursts on the street. pos: where the hanger holds the cable (or, with `top`, where the salt leaves); `at`: where it lands; `time`: seconds until then, counted
   * from the shot; both are worked out when left out. land(pos, caught) of what fx.columns.drop() returns makes it arrive now.
   */
  salt_dump: (fx, s) => { fx.columns.drop(s.pos, s.o?.at ?? null, { platform: s.platform, k: s.k, time: s.o?.time, top: s.o?.top, key: s.o?.bucket ?? null }); },
  /** Only the arrival. */
  salt_land: (fx, s) => saltBurst(fx, s, !!s.o?.caught),
  salt_puff: (fx, s) => { const k = s.k; burst(fx, T.loadSkirt, 4, s.pos, s.n, 0.8, 0.8, 3, 0.7 * k, 0.15 * k); burst(fx, T.loadGrit, 3, s.pos, s.n, 0.7, 1.5, 4, 0.6 * k); },
  plaster_puff: (fx, s) => { const k = s.k; burst(fx, T.lime, 3, s.pos, s.n, 0.8, 0.5, 2, 1.1 * k, 0.12 * k); if (rnd() < 0.7) burst(fx, T.limeBits, 2, s.pos, s.n, 0.7, 1, 2.8, 0.7 * k); },
  /** The amber release plate rings: a bright star, amber sparks, a ring that jumps out. */
  plate_ping: (fx, s) => {
    const k = s.k; glow(fx, T.core, s.pos, 0.4 * k, 30, 0.06, AMBER); glow(fx, T.rays, s.pos, 1.3 * k, 13, 0.09, AMBER); glow(fx, T.glow, s.pos, 1.5 * k, 1.3, 0.14, AMBER); const o = glow(fx, T.ring, s.pos, 0.17 * k, 6, 0.24, AMBER); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, s.n.x, s.n.y, s.n.z); }
    sparks(fx, K.amber, 20, s.pos, s.n, 1.2, 3, 11, 1.1 * k); sparks(fx, K.chip, 4, s.pos, s.n, 1, 2, 6, k); burst(fx, T.rust, 2, s.pos, s.n, 1, 0.6, 2, 0.9 * k); fx.light(s.pos, { color: AMBER, peak: 30 * k, radius: 7, life: 0.12 });
  },
  /** The cable parts at a support: dir is the way the loose end goes. Both ends whip back, the sheave grinds, wires fly. */
  cable_snap: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; sparks(fx, K.flange, 60, p, UP, 2, 4, 17, 1.4 * k); sparks(fx, K.chip, 9, p, UP, 1.6, 3, 8, 1.2 * k); glow(fx, T.core, p, 0.8 * k, 34, 0.07, HOT); glow(fx, T.rays, p, 2.4 * k, 12, 0.09, HOT); glow(fx, T.glow, p, 2.8 * k, 1, 0.14, HOT); fx.light(p, { color: [1, 0.7, 0.42], peak: 170 * k, radius: 16, life: 0.16 });
    burst(fx, T.rust, 7, p, UP, 2, 1, 4, 2.1 * k, 0.2); plates(fx, 3, p, UP, 2, 6, 0.2, 0.45, P, IRON); const dir = _s.set(s.d.x, 0, s.d.z); if (dir.lengthSq() < 0.05) dir.set(0, 0, -1); dir.normalize(); for (const q of [1, -1]) fx.columns.whip(p, _a.copy(dir).multiplyScalar(q), 3.4 * k, P);
    fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 26 }); fx.start('spark_shower', { pos: p, dir: DOWN, platform: P, scale: 0.9 * k, life: 1.1 });
  },
  /** The slack comes down between two supports: `from`/pos and `to`. The rope swings down and lies for a while; dust and sparks where it slaps the ground. */
  cable_fall: (fx, s) => {
    const P = s.platform, a = s.pos.clone(), b = s.o?.to?.isVector3 ? s.o.to.clone() : a.clone().addScaledVector(_s.set(s.d.x, 0, s.d.z).lengthSq() > 0.05 ? _s.normalize() : _s.set(0, 0, -1), 12); fx.columns.rope(a, b, P, s.o?.delay ?? 0); const L = a.distanceTo(b), n = Math.min(7, Math.max(3, Math.round(L / 3)));
    for (let i = 0; i < n; i++) { const c = new Vector3().lerpVectors(a, b, (i + 0.5) / n), g = floorUnder(fx.ctx.physics, c, 16).y; if (c.y - g > 14 || c.y - g < 0.3) continue; const t = (s.o?.delay ?? 0) + Math.sqrt((2 * (c.y - g)) / G) + rr(0, 0.05); c.y = g + 0.06; fx.later(t, () => { fx.env(c, P); burst(fx, T.paveDust, 3, c, UP, 0.9, 1, 3.4, 1.6, 0.5); if (i % 2) sparks(fx, K.flange, 9, c, UP, 0.9, 2, 8); }); }
  },
  /** A bucket hits the ground: iron, and what was left of its load. */
  bucket_crash: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; p.y += 0.1; skirt(fx, T.loadSkirt, p, 14, 0.8 * k, 6.5, 1.05 * k); burst(fx, T.loadCloud, 4, _q.copy(p).setY(p.y + 0.4), UP, 0.9, 1, 3.4, 0.9 * k, 0.5 * k); burst(fx, T.loadGrit, 5, p, UP, 0.8, 3, 8, 0.9 * k);
    sparks(fx, K.flange, 40, p, UP, 1.05, 4, 13, 1.3 * k); sparks(fx, K.chip, 8, p, UP, 1, 3, 8, 1.2 * k); glow(fx, T.rays, p, 1.7 * k, 10, 0.07, HOT); glow(fx, T.glow, p, 2 * k, 0.9, 0.11, HOT); plates(fx, 6, _q.setY(p.y + 0.3), UP, 3, 7.5, 0.4, 0.9, P, IRON); clods(fx, 6, _q, UP, 0.9, 2, 6, 1.2, 2.8, P); fx.columns.shade(s.pos, 1.8 * k, 0.4, 1);
    fx.light(_q, { color: HOT, peak: 70 * k, radius: 11, life: 0.12 }); if (fx.E.near) fx.decals.add(DECAL.metal, 4, s.pos, UP, 1.7 * k, fx.E.ground, { alpha: 0.8, life: 60 }); fx.ctx.cameraRig.shake(0.25 * k, { pos: p, radius: 20 });
  },
  /** Something heavy comes through a door. pos: the panel, dir: the way through; its size is looked up. Works for ceilings (dir down) and walls as well. */
  panel_breach: (fx, s) => {
    const k = s.k, P = s.platform, n = s.d.clone(), flat = Math.abs(n.y) > 0.7; panelAt(fx, s.pos, n, flat ? null : P, s.o); const c = PANEL.c.clone(), hw = PANEL.hw * k, hh = PANEL.hh, out = n.clone().addScaledVector(UP, flat ? 0 : 0.28).normalize(), foot = _b.copy(c).setY(fx.E.floor > -1e3 ? fx.E.floor + 0.1 : c.y - hh).clone(), area = Math.min(2, (hw * hh * 4) / 4.4), spot = () => (flat ? _w.copy(c).add(disc(UP, _x).multiplyScalar(1.2 * k * rnd())) : onPanel(n, false)); fx.E.sun = Math.max(0.35, fx.E.sun);
    for (let i = 0; i < (flat ? 0 : 2); i++) { onPanel(n, false).addScaledVector(n, 0.2); _d.copy(out).multiplyScalar(rr(6, 9)); _d.x += rr(-1, 1); _d.z += rr(-1, 1); _d.y += rr(0.5, 2); fx.debris.spawn('leaf', _w, _d, { platform: P, size: rr(0.75, 0.95) * Math.min(1.1, k), spin: 5, color: DOOR[i] }); }
    for (let i = 0, m = fx.count(9 * area); i < m; i++) { spot().addScaledVector(n, 0.15); _q.copy(_w); cone(out, 0.4, _v); _d.copy(_v).multiplyScalar(rr(4.5, 11)); fx.debris.spawn(i % 3 ? 'splinter' : 'plank', _q, _d, { platform: P, size: rr(0.6, 1.1), spin: 13, color: DOOR[ri(0, 3)], life: 11 }); }
    clods(fx, 9 * area, c, out, 0.55, 3.5, 9, 1.2, 3.4, P, [1.35, 1.32, 1.26], 9);
    for (let i = 0, m = fx.count(10 * area); i < m; i++) { spot(); cone(out, 0.4, _v); _d.copy(_v).multiplyScalar(rr(2.5, 8.5)); _q.copy(_w); puff(fx, T.lime, _q, _d, k * rr(3, 4.4)); } /* blown through the opening */ for (let i = 0, m = fx.count(4 * area); i < m; i++) { spot(); _d.copy(n).multiplyScalar(rr(-1.6, 0.8)); _d.y = rr(-0.4, 0.5); _q.copy(_w); puff(fx, T.lime, _q, _d, k * rr(2.6, 3.6)); } // and what falls out of the frame
    jets(fx, T.limeJet, 6 * area, c, out, 0.4, 5, 11, 3.2 * k, 0.4); burst(fx, T.slivers, 9 * area, c, out, 0.55, 5, 12, 0.9 * k, 0.6 * hw); burst(fx, T.limeBits, 6 * area, c, out, 0.6, 3, 9, 1.8 * k, 0.6 * hw); sparks(fx, K.metal, 14, c, out, 0.8, 4, 12); if (!flat) skirt(fx, T.lime, foot, 9, 0.4, 3.6, 2.4 * k); if (fx.E.near && fx.E.ground) fx.decals.add(DECAL.salt, 2, foot.addScaledVector(n, 0.8), UP, 2.6 * k, fx.E.ground, { alpha: 0.85, life: 60, tint: LIME });
  },
  brine_splash: (fx, s) => { const k = s.k; jets(fx, T.limeJet, 3, s.pos, UP, 0.4, 2, 4.5, 1.5 * k); burst(fx, T.milk, 6, s.pos, UP, 0.7, 2, 5, 1.1 * k, 0.15); burst(fx, T.creep, 3, s.pos, UP, 0.7, 0.8, 2.4, 0.8 * k, 0.2); },
  /** The wheel of a trolley, or of the cable, grinds: a short tail of sparks that falls. */
  trolley_spark: (fx, s) => { const k = s.k; sparks(fx, K.flange, 13, s.pos, DOWN, 1.1, 1.5, 7, 1.1 * k); sparks(fx, K.chip, 2, s.pos, UP, 1, 1.5, 4, k); glow(fx, T.rays, s.pos, 0.6 * k, 11, 0.06, HOT); glow(fx, T.glow, s.pos, 0.7 * k, 1.2, 0.08, HOT); if (rnd() < 0.5) burst(fx, T.rust, 1, s.pos, DOWN, 0.8, 0.4, 1.4, 0.8 * k); fx.light(s.pos, { color: HOT, peak: 9 * k, radius: 5, life: 0.08 }); },

  // White walls take a round softly: a jet of lime, crumbs, a grey crater. Paving is hard: chips and a little fire. Wood throws splinters.
  impact_plaster: (fx, s) => { const k = s.k; burst(fx, T.lime, 3, s.pos, s.n, 0.35, 1.2, 4.2, 1.05 * k); jets(fx, T.limeJet, 2, s.pos, s.n, 0.2, 2.2, 4.6, 1.1 * k); burst(fx, T.limeBits, 4, s.pos, s.n, 0.6, 2, 5.5, k); if (rnd() < 0.4) clods(fx, 1, s.pos, s.n, 0.7, 1.5, 4, 0.5, 1, s.platform, [1.35, 1.32, 1.26], 6); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.22, 0.34) * k, s.platform, { tint: CRATER }); },
  impact_paving: (fx, s) => { const k = s.k; glow(fx, T.core, s.pos, 0.09 * k, 14, 0.04, HOT); burst(fx, T.paveDust, 2, s.pos, s.n, 0.35, 1.2, 4, k); jets(fx, T.limeJet, 1, s.pos, s.n, 0.2, 2, 4, 0.9 * k); burst(fx, T.limeBits, 3, s.pos, s.n, 0.6, 2, 5.5, 0.8 * k); sparks(fx, K.fine, 3, s.pos, s.n, 0.8, 2, 7, 0.8 * k); if (rnd() < 0.3) clods(fx, 1, s.pos, s.n, 0.7, 1.5, 4, 0.4, 0.8, s.platform, [1, 0.96, 0.9], 6); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.2, 0.3) * k, s.platform, { tint: DENT }); },
  impact_wood: (fx, s) => { const k = s.k; burst(fx, T.sawdust, 2, s.pos, s.n, 0.4, 1, 3.4, 1.1 * k); burst(fx, T.chip, 4, s.pos, s.n, 0.55, 2, 6, k); burst(fx, T.slivers, 1, s.pos, s.n, 0.5, 2.5, 5, 0.38 * k); if (rnd() < 0.35 * k) { cone(s.n, 0.6, _v); _d.copy(_v).multiplyScalar(rr(2, 4.5)); fx.debris.spawn('splinter', s.pos, _d, { platform: s.platform, size: rr(0.22, 0.42), spin: 16, color: [1, 0.86, 0.66], life: 7 }); } if (s.stamp) fx.decals.add(DECAL.metal, 4, s.pos, s.n, rr(0.16, 0.22) * k, s.platform, { tint: [0.75, 0.5, 0.3] }); },
});

/** Loops that make sense for a moment only end by themselves unless told how long. */
const brief = (e, t) => { if (!isFinite(e.life)) e.life = e.t + t; };
Object.assign(LOOP, {
  /** Salt slides over the lip of a tub while it goes over: hangs on the bucket's platform or node. */
  bucket_tip: {
    setup(fx, e) { brief(e, 0.6); burst(fx, T.rust, 3, _p.copy(e.pos).setY(e.pos.y), UP, 1, 0.4, 1.6, 0.9 * e.k); sparks(fx, K.metal, 7, _p, UP, 1.4, 1.5, 6, e.k); },
    tick(fx, e, dt) { const u = e.t / e.life; for (let n = every(e, dt, 34 * fx.q * (0.4 + u)); n > 0; n--) { _w.set(e.pos.x + rr(-0.7, 0.7) * e.k, e.pos.y - BUCKET.drop - rr(0, 0.5), e.pos.z + rr(0.5, 0.95) * e.k); _d.set(rr(-0.3, 0.3), -rr(0.5, 2.5), rr(0.2, 1)); puff(fx, rnd() < 0.6 ? T.loadGrit : T.shed, _w, _d, 0.6 * e.k); } } },
  /**
   * A burst out of a grate: scale 1 is 1.3 m wide and 6 m high. rate below 0.6 is the warning: it hisses and spits. dir: usually up. The body is one line (Columns), billows tear off it, a skirt creeps along the
   * ground and it throws a shadow.
   */
  steam_column: {
    setup(fx, e) { e.steam = null; e.cloud = 0; },
    tick(fx, e, dt) {
      const k = e.k, on = e.rate >= 0.6, H = (e.len ?? 6) * k, near = fx.ctx.camera.position.distanceToSquared(e.pos) < 4900;
      if (!on) { for (let n = every(e, dt, 15 * fx.q); n > 0; n--) { disc(UP, _v).multiplyScalar(0.8 * k * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); _d.set(_v.x * 0.6, rr(1.2, 4.2), _v.z * 0.6); puff(fx, T.creep, _w, _d, rr(0.35, 0.65) * k); } if (rnd() < dt * 9) burst(fx, T.milk, 1, e.pos, UP, 0.4, 2, 5, 0.7 * k, 0.4); return; }
      if (!e.steam) { e.steam = fx.columns.steam(e, H); skirt(fx, T.creep, e.pos, 12, 0.7 * k, 6.5, 1.15 * k); burst(fx, T.limeBits, 6, e.pos, UP, 0.3, 5, 11, 1.2 * k, 0.4); fx.ctx.cameraRig.shake(0.14 * k, { pos: e.pos, radius: 13 }); } const up = Math.min(1, 0.3 + e.t / 0.2);
      for (let n = every(e, dt, 17 * fx.q * Math.max(0.55, e.lod)); n > 0; n--) { const f = rr(0.12, 0.8) * up; cone(e.dir, 0.05, _v); _w.copy(e.pos).addScaledVector(_v, H * f); disc(e.dir, _x).multiplyScalar((0.35 + 0.65 * f) * k * rr(0.3, 0.9)); _w.add(_x); _d.copy(_v).multiplyScalar(rr(6, 10) * (1.1 - 0.5 * f) * Math.sqrt(k)).addScaledVector(_x, 1.3); puff(fx, T.billow, _w, _d, k * (0.85 + 0.75 * f)); }
      e.acc2 += dt * 8 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; cone(e.dir, 0.02, _v); _w.copy(e.pos).addScaledVector(_v, H * rr(0.06, 0.3) * up); _d.copy(_v).multiplyScalar(rr(5, 8)); puff(fx, T.heart, _w, _d, k); }
      e.acc3 += dt * 6 * fx.q * e.lod; while (e.acc3 > 1) { e.acc3 -= 1; _w.copy(e.pos).addScaledVector(e.dir, H * rr(0.75, 1.05) * up); _d.set(rr(-1.2, 1.2), rr(0.6, 2), rr(-1.2, 1.2)); puff(fx, T.rag, _w, _d, 1.1 * k); }
      if (near) { e.acc4 += dt * 11 * fx.q; while (e.acc4 > 1) { e.acc4 -= 1; skirt(fx, T.creep, e.pos, 1, 0.8 * k, 3.4, 0.85 * k); } }
    }, end(fx, e) { e.steam?.stop(); e.steam = null; } },
  /** Over a pan of hot brine: extent (half sizes) or width and length or radius. Several pans share one budget. */
  brine_steam: {
    tick(fx, e, dt) {
      const hw = e.width ? e.width / 2 : e.radius ?? 1.5 * e.k, hl = e.len ? e.len / 2 : hw, area = Math.min(70, hw * hl * 4); _s.set(e.dir.x, 0, e.dir.z); if (e.node || _s.lengthSq() < 0.1) _s.set(0, 0, -1); _s.normalize(); fx.pans += 1;
      for (let n = every(e, dt, (2.2 + 0.13 * area) * fx.q * e.lod * Math.min(1, 2.4 / Math.max(1, fx.pansNow))); n > 0; n--) { const x = rr(-hw, hw) * 0.92, z = rr(-hl, hl) * 0.92; _w.set(e.pos.x + _s.x * z - _s.z * x, e.pos.y + rr(0.15, 0.5), e.pos.z + _s.z * z + _s.x * x); _d.set(rr(-0.2, 0.2), rr(0.1, 0.5), rr(-0.2, 0.2)); const o = puff(fx, T.pan, _w, _d, rr(0.8, 1.25)); if (o >= 0 && rnd() < 0.3) fx.tint(o, SHADED); }
      if (fx.ctx.camera.position.distanceToSquared(e.pos) < 900) { e.acc2 += dt * 5 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; _w.set(e.pos.x + rr(-hw, hw) * 0.9, e.pos.y + 0.04, e.pos.z + rr(-hl, hl) * 0.9); burst(fx, T.milk, 1, _w, UP, 0.3, 0.8, 1.8, 0.45); } }
    } },
  /** Low drifts that cross a place of `radius` metres with the wind. */
  steam_drift: { tick(fx, e, dt) { const R = e.radius ?? 16 * e.k; for (let n = every(e, dt, 2.6 * fx.q * e.rate); n > 0; n--) { disc(UP, _v).multiplyScalar(R * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); _w.y += rr(0.7, 1.8); _w.x -= fx.wind.x * 2; _w.z -= fx.wind.z * 2; _d.copy(fx.wind).multiplyScalar(0.8); const o = puff(fx, T.drift, _w, _d, rr(0.8, 1.2)); if (o >= 0 && rnd() < 0.3) fx.tint(o, SHADED); } } },
  /** A safety valve lifts, over the roofs: a hard shot of steam that climbs and leans with the wind. */
  stack_vent: {
    setup(fx, e) { brief(e, 1.5); e.steam = fx.columns.steam(e, 7 * e.k, 0.55); },
    tick(fx, e, dt) { const k = e.k, f = 1 - 0.55 * (e.t / e.life); for (let n = every(e, dt, 9 * fx.q); n > 0; n--) { cone(e.dir, 0.03, _v); _w.copy(e.pos).addScaledVector(_v, rr(2.5, 5) * k * f); _d.copy(_v).multiplyScalar(rr(7, 11) * f * Math.sqrt(k)); puff(fx, T.stackBall, _w, _d, 0.85 * k); } }, end(fx, e) { e.steam?.stop(); e.steam = null; } },
  /** The works whistle: a thin white blade that beats, and the cloud above it. */
  whistle_steam: {
    setup(fx, e) { brief(e, 6); e.steam = fx.columns.steam(e, 4.5 * e.k, 0.28); },
    tick(fx, e, dt) { const k = e.k, beat = 0.7 + 0.3 * Math.sin(e.t * 21); for (let n = every(e, dt, 13 * fx.q * beat); n > 0; n--) { cone(e.dir, 0.02, _v); _w.copy(e.pos).addScaledVector(_v, rr(1.6, 3.6) * k); _d.copy(_v).multiplyScalar(rr(6, 9) * Math.sqrt(k)); puff(fx, T.billow, _w, _d, 0.95 * k); } e.acc2 += dt * 3.5 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; _w.copy(e.pos).addScaledVector(e.dir, 4 * k); _d.set(rr(-0.6, 0.6), rr(1.5, 3), rr(-0.6, 0.6)); puff(fx, T.rag, _w, _d, 1.3 * k); } }, end(fx, e) { e.steam?.stop(); e.steam = null; } },
  /** Before a panel gives way: two thuds shake dust and crumbs out of its frame. pos: the panel, dir/normal: the way it will come through, time: 0.6. */
  breach_dust: {
    setup(fx, e) { brief(e, 0.6); e.dir.setY(0); if (e.dir.lengthSq() < 0.05) e.dir.set(0, 0, -1); e.dir.normalize(); e.ldir.copy(e.dir); e.platform?.dirToLocal?.(e.dir, e.ldir); e.beat = 0; },
    tick(fx, e, dt) {
      const want = e.t > e.life * 0.58 ? 2 : e.t > e.life * 0.08 ? 1 : 0, k = e.k; panelAt(fx, e.pos, e.dir, e.platform, null); const drop = (t, v, s) => { onPanel(e.dir, true).addScaledVector(e.dir, rr(0.12, 0.3)); _q.copy(_w); _d.copy(e.dir).multiplyScalar(rr(0.4, 1.4) * v); _d.y -= rr(0.2, 1.4); puff(fx, t, _q, _d, s * k); };
      if (e.beat < want) { e.beat = want; const h = want === 2 ? 1.35 : 1; for (let i = 0, m = fx.count(10 * h); i < m; i++) drop(T.lime, 1.6 * h, rr(1, 1.55) * h); for (let i = 0, m = fx.count(6 * h); i < m; i++) drop(T.limeBits, 1.8, 1.2); clods(fx, 2 * h, onPanel(e.dir, true).clone().addScaledVector(e.dir, 0.25), e.dir, 0.8, 0.6, 2, 0.5, 1.2, e.platform, [1.35, 1.32, 1.26], 5); jets(fx, T.limeJet, 3, PANEL.c, e.dir, 0.3, 1.5, 3.4, 1.5 * h, 0.2); }
      for (let n = every(e, dt, 22 * fx.q); n > 0; n--) drop(rnd() < 0.5 ? T.lime : T.limeBits, 0.5, 0.8);
    } },
});

/**
 * Bodies made of one line each: loads of salt on their way down, steam that stands, ropes that fall, and the shadows they all throw (one quad each, drawn with the telegraphs). Pooled, no draw call of their own.
 */
export class Columns {
  constructor(fx) {
    this.fx = fx; const V = () => new Vector3(); this.uid = 0;
    this.loads = Array.from({ length: 8 }, () => ({ on: false, id: 0, key: null, P: null, x: 0, z: 0, top: 0, floor: 0, t: 0, T: 1, k: 1, seed: 0, sun: 1, hit: false, tHit: 0, at: V(), acc: 0, acc2: 0, y0: 0, y1: 0 }));
    this.jets = Array.from({ length: 14 }, () => ({ on: false, id: 0, e: null, a: V(), d: V(), H: 6, w: 1, k: 1, t: 0, out: 0, sun: 1, floor: -1e4, seed: 0 }));
    this.ropes = Array.from({ length: 16 }, () => ({ on: false, whip: false, a: V(), b: V(), v: V(), t: 0, L: 1, ga: 0, gb: 0, gm: 0, wait: 0, life: 7, sun: 1, seed: 0 })); this.shades = Array.from({ length: 16 }, () => ({ on: false, c: V(), r: 1, a: 0.5, t: 0, life: 1, seed: 0 }));
  }
  get live() { let n = 0; for (const L of [this.loads, this.jets, this.ropes]) for (const s of L) if (s.on) n++; return n; }
  _slot(L) { let s = L[0]; for (const q of L) { if (!q.on) { s = q; break; } if (q.t > s.t) s = q; } s.on = true; s.id = ++this.uid; s.t = 0; s.seed = rnd() * 9; return s; }

  // ── salt
  /** A bucket lets go. pos: the point on the cable that carries it (the tub hangs below), or with `top` the height the salt leaves from. at: landing point or null. key: whoever will call land(). */
  drop(pos, at, { platform = null, k = 1, time, top, key = null } = {}) {
    const fx = this.fx, s = this._slot(this.loads); s.P = platform; s.key = key; s.k = k; s.hit = false; s.tHit = 0; s.acc = s.acc2 = 0; s.x = at?.x ?? pos.x; s.z = at?.z ?? pos.z; s.top = top ?? pos.y - BUCKET.drop - 0.5; if (at) s.floor = at.y; else { _p.set(s.x, s.top - BUCKET.h - 0.1, s.z); s.floor = floorUnder(fx.ctx.physics, _p, 40).y; if (s.top - s.floor < 0.8) s.top = s.floor + 0.8; }
    s.T = time ?? POUR.at + Math.sqrt((2 * Math.max(0.2, s.top - s.floor - 0.4)) / G); s.at.set(s.x, s.floor, s.z); s.y0 = s.y1 = s.top; s.sun = inSun(fx.ctx.physics, _p.set(s.x, s.floor + 0.4, s.z), fx.sunDir) ? 1 : 0.1; return s;
  }
  /** The load of this bucket has arrived, says the one who knows. False when it was not on its way. */
  land(key, pos, caught) { for (const s of this.loads) if (s.on && key && s.key === key && !s.hit) { if (pos) s.at.copy(pos); this._hit(s, caught); return true; } return false; }
  _hit(s, caught) { const fx = this.fx; s.hit = true; s.tHit = s.t; s.key = null; s.floor = s.at.y; fx.spawn('salt_land', { pos: s.at, platform: s.P, scale: s.k, caught }); }
  _load(s, dt) {
    const fx = this.fx, u = s.t - POUR.at; if (u < 0) return; const v = u - POUR.run; s.y1 = s.hit ? s.floor : Math.max(s.floor, s.top - (G * u * u) / 2); s.y0 = v > 0 ? s.top - (G * v * v) / 2 : s.top;
    if (!s.hit && s.t >= s.T + (s.key ? 0.12 : 0)) this._hit(s, false); // nobody said so: it lands by the clock
    if (s.y0 <= s.floor + 0.15 || s.t > 4) { s.on = false; return; } const E = fx.E.reset(); E.floor = s.floor; E.sun = s.sun; if (s.sun < 0.5) E.sun = 0.12;
    s.acc += dt * 20 * fx.q; while (s.acc > 1) { s.acc -= 1; _w.set(s.x + rr(-0.75, 0.75) * s.k, s.y0 + (s.y1 - s.y0) * rnd(), s.z + rr(-0.75, 0.75) * s.k); _d.set(rr(-0.5, 0.5), -rr(3, 7), rr(-0.5, 0.5)); puff(fx, T.shed, _w, _d, s.k); }
    if (s.hit) { s.acc2 += dt * 30 * fx.q; while (s.acc2 > 1) { s.acc2 -= 1; _p.set(s.x + rr(-0.4, 0.4), s.floor + 0.3, s.z + rr(-0.4, 0.4)); if (rnd() < 0.5) jets(fx, T.loadJet, 1, _p, UP, 0.7, 3, 6.5, 0.8 * s.k); else burst(fx, T.loadSkirt, 1, _p, UP, 0.95, 2, 5, s.k); } } // the rest pours into its own cloud
  }

  // ── steam
  /** The body of a jet that belongs to an emitter. H metres high, w: width at the foot over 1.3 m. */
  steam(e, H, w = 1) { const s = this._slot(this.jets), id = s.id; s.e = e; s.gen = e.gen; s.H = H; s.w = w; s.k = e.k; s.out = 0; s.a.copy(e.pos); s.d.copy(e.dir); s.sun = e.sun; s.floor = e.floor; return { stop() { if (s.id === id) { s.e = null; s.out = Math.max(s.out, 1e-3); } } }; }

  // ── rope
  whip(p, dir, L, P) { const s = this._slot(this.ropes); s.whip = true; s.a.copy(p); s.v.copy(dir); s.L = L; s.wait = 0; s.life = 0.75; s.sun = Math.max(0.12, this.fx.E.sun); return s; }
  rope(a, b, P, wait) { const s = this._slot(this.ropes), f = this.fx.ctx.physics; s.whip = false; s.a.copy(a); s.b.copy(b); s.wait = wait; s.life = 16; s.L = a.distanceTo(b); s.ga = floorUnder(f, a, 20).y + 0.05; s.gb = floorUnder(f, b, 20).y + 0.05; s.gm = floorUnder(f, _p.lerpVectors(a, b, 0.5), 20).y + 0.05; s.sun = inSun(f, _p.setY(s.gm + 0.3), this.fx.sunDir) ? 1 : 0.15; return s; }

  /** The shadow of a cloud: a soft patch that goes with it. */
  shade(p, r, a, life = 1.5) { if (!(r > 0)) return; const f = this.fx.ctx.physics; if (!inSun(f, _p.copy(p).setY(p.y + 0.5), this.fx.sunDir)) return; const s = this._slot(this.shades); s.c.copy(p); s.r = r; s.a = a; s.life = life; }

  update(dt) {
    for (const s of this.loads) if (s.on) { s.t += dt; this._load(s, dt); }
    for (const s of this.jets) { if (!s.on) continue; s.t += dt; if (s.e && (!s.e.on || s.e.gen !== s.gen)) { s.e = null; s.out = 1e-3; } if (s.e) { s.a.copy(s.e.pos); s.d.copy(s.e.dir); s.sun = s.e.sun; s.floor = s.e.floor; s.k = s.e.k; } else if ((s.out += dt) > 0.45) s.on = false; }
    for (const s of this.ropes) if (s.on && (s.t += dt) > s.life + s.wait) s.on = false; for (const s of this.shades) if (s.on && (s.t += dt) > s.life) s.on = false;
  }
  /** Shadow of a body standing between two heights over the ground at x, z. */
  _cast(tele, x, z, g, y0, y1, hw, a, seed) { const S = this.fx.sunDir, up = Math.max(0.25, S.y), ox = -S.x / up, oz = -S.z / up; let l = Math.hypot(ox, oz); const h0 = Math.max(0, y0 - g), h1 = Math.max(0, y1 - g), len = ((h0 - h1) * l) / 2; if (l < 0.02) { l = 1; _s.set(0, 0, 1); } else _s.set(ox / l, 0, oz / l); const m = (h0 + h1) / 2; _p.set(x + ox * m, g + 0.03, z + oz * m); _x.set(_s.z, 0, -_s.x); _col[0] = a; _col[1] = Math.min(1, hw / Math.max(hw, len)); _col[2] = seed; tele.add(6, _p, _x, _s, hw, len + hw * 0.8, _col, 0); }
  draw(L, tele) {
    for (const s of this.shades) if (s.on) { const u = s.t / s.life; _col[0] = s.a * Math.min(1, s.t / 0.08) * (1 - u) ** 1.2; _col[1] = 1; _col[2] = s.seed; _p.copy(s.c); _p.y += 0.03; _p.x -= this.fx.sunDir.x * 0.6; _p.z -= this.fx.sunDir.z * 0.6; const r = s.r * (0.8 + 0.5 * Math.sqrt(u)); tele.add(6, _p, _x.set(1, 0, 0), _s.set(0, 0, -1), r, r, _col, 0); }
    for (const s of this.loads) { if (!s.on || s.t < POUR.at) continue; const len = s.y0 - s.y1; if (len > 0.25) { const fast = Math.min(1, len / 4), w = s.k * (1.35 - 0.2 * fast) * bold(this.fx, s.at); L.add(LINE.salt, s.x, s.y0 + 1, s.z, s.x, s.y1 - (s.hit ? 1.1 : 0.75), s.z, w * 0.85, w * 1.15, 0.84, s.sun, 1, s.seed, 0, 0, 0.25); } if (s.sun > 0.5) this._cast(tele, s.x, s.z, s.floor, s.y0, s.y1, 0.85 * s.k, 0.62, s.seed); }
    for (const s of this.jets) {
      if (!s.on) continue; const up = Math.min(1, s.t / 0.16), f = s.e ? 1 : 1 - s.out / 0.45, H = s.H * (0.25 + 0.75 * up) * (0.6 + 0.4 * f), W = this.fx.wind, w = s.w * s.k; _b.copy(s.a).addScaledVector(s.d, H); _b.x += W.x * H * 0.03; _b.z += W.z * H * 0.03; _a.copy(s.a).addScaledVector(s.d, -0.05);
      L.add(LINE.steam, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, w * 0.62, w * 1.75, 0.84, s.sun, 0.96 * f * f, s.seed, 15, 0, 0.35); L.add(LINE.steam, _a.x, _a.y, _a.z, _a.x + (_b.x - _a.x) * 0.62, _a.y + (_b.y - _a.y) * 0.62, _a.z + (_b.z - _a.z) * 0.62, w * 0.42, w * 0.8, 0.74, s.sun, 0.9 * f * f, s.seed + 4.1, 23, 0, 0.2);
      if (s.sun > 0.5 && s.floor > -1e3 && s.a.y - s.floor < 2) this._cast(tele, s.a.x, s.a.z, s.floor, _b.y, s.a.y, w * 1.15, 0.42 * f, s.seed);
    }
    for (const s of this.ropes) {
      if (!s.on || s.t < s.wait) continue; const t = s.t - s.wait, time = t * 9;
      if (s.whip) { const u = t / s.life, l = s.L * (1 - 0.35 * u), n = 6; _p.copy(s.a); perp(s.v, _x); for (let i = 1; i <= n; i++) { const q = i / n, w = Math.sin(q * 5 - time * 1.6 + s.seed) * q * 1.1 * (1 - u); _w.copy(s.a).addScaledVector(s.v, l * q * (1 - 0.5 * u)).addScaledVector(_x, w * 0.6); _w.y += w - q * q * (0.4 + 5 * u * u); L.add(LINE.rope, _p.x, _p.y, _p.z, _w.x, _w.y, _w.z, 0.026, 0.026, 0.2, 1, Math.min(1, (1 - u) * 4), i, 0, 0, 0.02); _p.copy(_w); } continue; }
      const n = 14, fall = (G * t * t) / 2, end = Math.min(1, (s.life - t) / 0.8), amp = Math.max(0, 1 - t * 0.8); for (let i = 0; i <= n; i++) { const q = i / n, g = q < 0.5 ? s.ga + (s.gm - s.ga) * q * 2 : s.gm + (s.gb - s.gm) * (q * 2 - 1); _w.lerpVectors(s.a, s.b, q); _x.set(s.b.z - s.a.z, 0, s.a.x - s.b.x).normalize(); _w.addScaledVector(_x, (Math.sin(q * 5 + s.seed) + 0.4 * Math.sin(q * 11 + s.seed * 2)) * Math.min(0.4, t * 0.6)); _w.y = Math.max(g, _w.y - fall * (0.75 + 0.25 * Math.sin(q * 3.14)) + Math.sin(q * 9 - time) * 0.35 * amp * Math.min(1, t * 4)); if (i) L.add(LINE.rope, _p.x, _p.y, _p.z, _w.x, _w.y, _w.z, 0.021, 0.021, 0.2, s.sun, end, i, 0, 0, 0.02); _p.copy(_w); }
    }
  }
  clear() { for (const L of [this.loads, this.jets, this.ropes, this.shades]) for (const s of L) { s.on = false; s.key = s.e = s.P = null; } }
}
export { AMBER, clods, jets, plates, skirt };
