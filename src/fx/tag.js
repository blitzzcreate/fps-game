// Part eight: the Receiver. Starboard green (#00d68f), the only one in the game: the labels it prints in light, the tags it fires, what burns under them, its lamp; and what its grab, its jib, its cocks, pumps and drum throw about.
// What keeps the green apart: a med kit's cross is a yellower green, the player's coil is cyan and has a white heart. This one has no red in it at all and never goes white: the line and mark shaders know the ratio (`star`), and what one looks at for longer than a flash stays at a radiance of about 1: at 2 it burns out to white at night.
import { Vector3 } from 'three';
import { cone, disc, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, glow, puff, sparks } from './effects.js';
import { DECAL } from './marks.js';
import { clods, jets, plates, skirt } from './town.js';
import { dropLight, keepLight } from './foundry.js';
import { CRUST, across, brief, crown, flat, levelAt, near, tongueUp } from './water.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _x = new Vector3(), _y = new Vector3(), _col = [0, 0, 0];
/** #00d68f, brightest channel 1. */
export const STARBOARD = [0, 1, 0.409];
const LIGHT = [0.02, 1, 0.45], TAR = [[0.05, 0.05, 0.052], [0.14, 0.15, 0.15], [0.32, 0.31, 0.28]];
export const TAG_TRAIL = { life: 0.45, step: 0.4, w0: 0.02, w1: 0.12, alpha: 0.3, hot: 0, color: [0.10, 0.34, 0.24] };

Object.assign(T, {
  starBurst: { sheet: S.glow, cell: C.burst, cells: 4, size: 0.4, grow: 1.25, life: [0.07, 0.13], alpha: 0, tint: STARBOARD, emit: 2.4, drag: 0, wind: 0, floor: false, soft: 0.05, out: 0.2, ride: 1, pop: 0.2 },
  /** The flame of a burning tag: low, quick, green to the tip. */
  starLick: { sheet: S.glow, cell: C.lick, cells: 4, size: [0.07, 0.13], grow: [1.3, 1.8], life: [0.16, 0.32], alpha: 0.25, tint: STARBOARD, emit: [1, 1.5], in: 0.15, out: 0.3, drag: 1, rise: 2, wind: 0, floor: false, mode: 1, aspect: [1.9, 2.8], soft: 0.08 },
  /** Ash of a ticket: scraps that glow at the edge. */
  scrapGreen: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.03, 0.06], grow: 1, life: [0.7, 1.5], alpha: 1, out: 0.6, tint: [0.02, 0.30, 0.14], emit: 1.3, drag: 1.4, rise: 0.9, wind: 0.6, turb: 2.2, spin: 6, floor: false, soft: 0.05 },
});
K.star = { life: [0.2, 0.55], color: [0, 3.2, 1.31], power: [0.5, 1.4], width: 0.010, drag: 1.6, gravity: 9, bounce: 0.3 };

/** Rust, tar and salt off old iron. */ const shed = (fx, p, n, k, r = 0.4) => { burst(fx, T.crust, n, p, DOWN, 0.9, 0.4, 1.8, 1.2 * k, r); burst(fx, T.crustBits, n * 1.5, p, DOWN, 0.9, 0.5, 2, 0.9 * k, r); };
/** A jet out of a broken pipe for a while: n pulses, weaker and weaker. */
function bleed(fx, p, P, dir, n, k, dt = 0.12) { for (let i = 0; i < n; i++) fx.later(0.05 + i * dt * rr(0.8, 1.2), () => { fx.env(p, P); fx.E.floor = -1e4; const q = 1 - i / (n + 1); for (let j = 0; j < 3; j++) { cone(dir, 0.10, _v); tongueUp(fx, T.spray, p, _v, rr(5, 10) * q, rr(1, 1.9) * k); } burst(fx, T.spume, 1, p, dir, 0.2, 3 * q, 6 * q, 1.3 * k); if (i % 3 === 0) burst(fx, T.damp, 1, p, dir, 0.5, 1, 3, 1.4 * k); }); }

Object.assign(FX, {
  /** One tag on its way, for whoever wants to see it without a projectile. dir, length 16. */
  tag_slug: (fx, s) => { _p.copy(s.pos).addScaledVector(s.d, s.o?.length ?? 16); fx.lines.tracer(s.pos, _p, { speed: 30, tail: 1.6, width: 0.07, color: [0, 2, 0.818] }); },
  /** The printer spits: no fire, a flick of green and a scrap or two. */
  muzzle_tag: (fx, s) => { const k = s.k; glow(fx, T.starBurst, s.pos, 0.5 * k, 2.8, 0.08, STARBOARD); glow(fx, T.glow, s.pos, 1.1 * k, 1.1, 0.1, STARBOARD); sparks(fx, K.star, 6, s.pos, s.d, 0.3, 3, 10, k); burst(fx, T.scrapGreen, 2, s.pos, s.d, 0.5, 1, 4, k); fx.light(s.pos, { color: LIGHT, peak: 30 * k, radius: 9, life: 0.12 }); },
  /** Where one lands. */
  tag_splat: (fx, s) => { const k = s.k; glow(fx, T.starBurst, s.pos, 0.6 * k, 2.4, 0.11, STARBOARD); sparks(fx, K.star, 11, s.pos, s.n, 1, 2, 7, k); burst(fx, T.scrapGreen, 3, s.pos, s.n, 0.8, 1, 3, k); fx.light(s.pos, { color: LIGHT, peak: 18 * k, radius: 6, life: 0.16 }); },
  /** The grab comes down, or a lot is put down. pos on the floor (or on water: it finds out); radius 2. */
  grab_slam: (fx, s) => {
    const k = s.k, r = s.o?.radius ?? 2 * k, p = s.pos.clone(), P = s.platform, wet = levelAt(fx, p) > p.y - 0.4; fx.ctx.cameraRig.shake(0.7, { pos: p, radius: 34 }); if (wet) { FX.splash_big(fx, { ...s, pos: p.clone(), k: 0.7 + r * 0.45 }); sparks(fx, K.flange, 14, p, UP, 1.2, 3, 10, 1.3); return; } p.y += 0.06;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; _v.set(Math.cos(a), 0.32, Math.sin(a)).normalize(); _w.set(p.x + _v.x * r * 0.85, p.y, p.z + _v.z * r * 0.85); sparks(fx, K.flange, 6, _w, _v, 0.6, 4, 13, 1.4); if (i % 5 === 0) glow(fx, T.rays, _w, 1.1, 9, 0.08, HOT); }
    skirt(fx, T.crust, p, 16, r * 0.8, 8, 3 * k); jets(fx, T.crustJet, 9, p, UP, 0.95, 4, 8, 1.8 * k, r * 0.6); crown(fx, T.spray, 9, p, r * 0.9, 3.4, 1.1, 0.9 * k); /* the quay is wet */ clods(fx, 7, _q.copy(p).setY(p.y + 0.2), UP, 0.95, 3, 8, 0.8, 2.2, P, CRUST, 6); flat(fx, glow(fx, T.ring, p, r * 0.6, 1.4, 0.26, [1, 0.88, 0.74])); fx.light(_q.setY(p.y + 1), { color: HOT, peak: 70 * k, radius: 12, life: 0.2 }); if (fx.E.near && fx.E.ground) fx.decals.add(DECAL.salt, 2, s.pos, UP, r * 1.5, fx.E.ground, { tint: [0.72, 0.71, 0.68], alpha: 0.85, life: 40 }); fx.casings.stir(p, r + 5, 0.9);
  },
  /** A sea-cock is shot off: bronze, and the sea goes into the hull, or out of it. normal: away from the hull. */
  cock_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, n = s.n.clone(); glow(fx, T.core, p, 1.1 * k, 30, 0.08, HOT); glow(fx, T.rays, p, 2.6 * k, 12, 0.1, HOT); glow(fx, T.starBurst, p, 1.7 * k, 2.4, 0.16, STARBOARD); sparks(fx, K.brass, 44, p, n, 1.2, 4, 15, 1.5 * k); sparks(fx, K.star, 16, p, n, 1.2, 3, 9, 1.2 * k); plates(fx, 8, p, n, 4, 11, 0.3, 0.85, P, [[0.42, 0.27, 0.10], ...TAR]); shed(fx, p, 5, 1.4 * k, 0.8); crown(fx, T.spray, 8, p, 0.3, 4, 1, 1.5 * k);
    fx.light(p, { color: [1, 0.72, 0.42], peak: 300 * k, radius: 22, life: 0.38 }); fx.ctx.cameraRig.shake(0.45 * k, { pos: p, radius: 40 }); bleed(fx, p, P, _v.copy(n).setY(n.y - 0.15).normalize().clone(), 16, 1.2 * k); for (let i = 1; i < 5; i++) fx.later(i * rr(0.18, 0.3), () => { fx.env(p, P); sparks(fx, K.brass, 7, p, n, 1.1, 2, 8, 1.2); });
  },
  /** The lamp behind the lens goes out: glass, and the only green light on the water with it. */
  lamp_green_die: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; glow(fx, T.starBurst, p, 1.4 * k, 2.8, 0.18, STARBOARD); glow(fx, T.glow, p, 2.6 * k, 1.6, 0.4, STARBOARD); sparks(fx, K.star, 22, p, s.n, 1.6, 1.5, 7, 1.2 * k); sparks(fx, K.glassy, 16, p, s.n, 1.4, 2, 8, 1.1 * k); clods(fx, 5, p, DOWN, 1.3, 0.5, 3, 0.4, 1, P, [0.5, 1, 0.78], 6); fx.light(p, { color: LIGHT, peak: 90 * k, radius: 18, life: 0.5 }); for (let i = 1; i < 4; i++) fx.later(0.3 + i * i * 0.13, () => { fx.env(p, P); glow(fx, T.glow, p, (1.5 - 0.3 * i) * k, 0.9, 0.09, STARBOARD); sparks(fx, K.star, 3, p, DOWN, 1, 0.5, 2, 0.8); }); fx.later(0.5, () => { fx.env(p, P); burst(fx, T.smokePuff, 3, p, UP, 0.5, 0.3, 1, 1.4 * k); }); },
});
/** Of one's own pump: fire and iron as in the mine, and here the sea out of the broken main. */
const dryPump = FX.pump_burst; FX.pump_burst = (fx, s) => { dryPump(fx, s); if (fx.ctx.convoy.train !== 8) return; const p = s.pos.clone(), k = s.k; p.y += 0.9 * k; fx.env(p, s.platform); crown(fx, T.spray, 12, p, 0.5 * k, 6, 0.6, 2 * k); burst(fx, T.spume, 6, p, UP, 0.8, 2, 6, 2 * k, 0.4); sparks(fx, K.star, 18, p, UP, 1.4, 3, 9, 1.2 * k); bleed(fx, p, s.platform, UP, 14, 1.4 * k); };

Object.assign(LOOP, {
  /**
   * A label of light on a thing: this one is taken next. node or pos: where it hangs (its middle); normal: out of the thing, or it turns to whoever looks; size 0.9 (its height), id or number: what is printed on it; seconds 8. It is printed from the top down, and one sees it for as long as it hangs; stop() tears it off.
   */
  tag_label: { shape(e, o) { if (o.size !== undefined) e.size = 1; /* which is the scale already */ const id = o.number ?? o.id; if (id !== undefined) { const n = parseInt(`${id}`.replace(/\D/g, ''), 10); if (n >= 0) e.no = n; } }, setup(fx, e) { brief(e, 8); e.no ??= ri(114, 899); e.size ??= 0.9; e.facing = e.out || e.aimed; }, tick(fx, e, dt) { const u = Math.min(1, e.t / 0.35); if (u < 1 && rnd() < dt * 40) sparks(fx, K.star, 2, _w.copy(e.pos).setY(e.pos.y + (0.5 - u) * e.size), UP, 1.4, 0.5, 2.5, 0.8); fx.dot(e.pos, 1.5 * e.size * e.k, 0.30 * u, STARBOARD); }, end(fx, e) { if (!near(fx, e.pos, 60)) return; fx.env(e.pos, e.platform); burst(fx, T.scrapGreen, 4, e.pos, UP, 1.2, 0.4, 1.6, 1, 0.25); sparks(fx, K.star, 4, e.pos, UP, 1.4, 0.6, 2.6, 0.8); } },
  /** It has stuck, and burns: stay out of the ring. pos, normal (up); radius 1; seconds 3. */
  tag_burn: {
    setup(fx, e) { brief(e, 3); e.radius ??= e.k; e.seed = rnd() * 9; if (!e.out && !e.aimed) e.dir.copy(UP); e.ldir.copy(e.dir); if (e.platform) e.platform.dirToLocal(e.dir, e.ldir); },
    tick(fx, e, dt) { const g = Math.min(1, e.t / 0.12) * Math.min(1, (e.life - e.t) / 0.5), r = e.radius; for (let n = every(e, dt, 26 * Math.min(2, r) * g * fx.q * Math.max(0.5, e.lod)); n > 0; n--) { disc(e.dir, _x); _w.copy(e.pos).addScaledVector(_x, r * (rnd() < 0.5 ? rr(0.66, 0.84) : 0.8 * Math.sqrt(rnd()))).addScaledVector(e.dir, 0.10); _v.copy(e.dir).multiplyScalar(0.35).addScaledVector(UP, 0.8); _v.x += rr(-0.15, 0.15); _v.z += rr(-0.15, 0.15); _v.normalize(); fx.puffs.axis(puff(fx, T.starLick, _w, _d.copy(_v).multiplyScalar(rr(0.4, 1.1)), rr(0.8, 1.5)), _v.x, _v.y, _v.z); if (rnd() < 0.12) puff(fx, T.scrapGreen, _w, _d.set(rr(-0.4, 0.4), rr(0.5, 1.4), rr(-0.4, 0.4)), 1); } keepLight(fx, e, _p.copy(e.pos).addScaledVector(e.dir, 0.6), LIGHT, 13 * g * Math.min(1.5, r), 4 + 1.5 * r, 0.3); }, end(fx, e) { dropLight(fx, e, 0.3); } },
  /** What the jib drags through the air at 1.2 m: water and rust off its lattice. node/pos: the middle of it, `along` its axis and length 8, or width: it lies across the way it goes; seconds 4, or stop(). The streaks are those of `beam_wake`. */
  jib_wake: { setup(fx, e) { brief(e, 4); e.wide = e.width !== undefined && !e.along; if (e.wide) { e.len = e.width; across(Math.abs(e.dir.y) < 0.9 ? e.dir : _v.set(0, 0, 1), e.alongV); e.along = e.alongV; } e.len ??= 8; (e.at0 ??= new Vector3()).copy(e.pos); e.seed = rnd() * 9; }, tick(fx, e, dt) { _x.copy(e.along ?? e.dir); if (!e.along && Math.abs(_x.y) > 0.9) _x.set(1, 0, 0); _x.normalize(); _d.subVectors(e.pos, e.prev).divideScalar(Math.max(1e-3, dt)); const v = Math.min(1, _d.length() / 8); if (e.wide && v > 0.1) { across(_d, e.alongV); _x.copy(e.alongV); } _d.clampLength(0, 14).multiplyScalar(0.55); fx.E.floor = e.floor; for (let n = every(e, dt, (16 + 20 * v) * fx.q * e.lod); n > 0; n--) { _w.copy(e.pos).addScaledVector(_x, rr(-0.5, 0.5) * e.len); const q = rnd(); if (q < 0.55) puff(fx, T.drops, _w, _d, rr(0.6, 1.1)); else if (q < 0.8) puff(fx, T.crust, _w, _d, 1.3); else puff(fx, T.crustBits, _w, _d, 0.8); if (rnd() < 0.12) sparks(fx, K.flange, 2, _w, DOWN, 0.6, 1, 4); } } },
  /** It takes something: dust where that stood, water off it on the way up. node or pos (set({pos})), radius 1; seconds 2.5. */
  lot_lift: { setup(fx, e) { brief(e, 2.5); e.radius ??= e.k; const p = _q.copy(e.pos); if (e.floor > -1e3 && p.y - e.floor < 3) p.y = e.floor + 0.06; skirt(fx, T.crust, p, 12, e.radius * 0.8, 3.5, 2.2 * e.k); clods(fx, 4, p, UP, 0.9, 1, 3.5, 0.5, 1.2, e.platform, CRUST, 5); shed(fx, e.pos, 3, e.k, e.radius * 0.7); }, tick(fx, e, dt) { const f = 1 - e.t / e.life; fx.E.floor = -1e4; for (let n = every(e, dt, 34 * f * fx.q * e.lod); n > 0; n--) { _w.copy(e.pos); _w.x += rr(-1, 1) * e.radius * 0.8; _w.z += rr(-1, 1) * e.radius * 0.8; _w.y -= 0.35 * e.radius; const q = rnd(); if (q < 0.7) fx.puffs.axis(puff(fx, T.bead, _w, _d.set(0, -0.6, 0), rr(1.4, 2.6)), 0, 1, 0); else puff(fx, q < 0.85 ? T.crustBits : T.crust, _w, _d.set(0, -0.5, 0), 0.9); } } },
  /** The deck lets go of what stood on it: a race along one side of it. As `race_foam`, thinner, and it goes over the edge at the end. pos, `to` or dir and length 26; width 4; seconds 2.2. */
  scupper_race: { setup(fx, e) { e.h ??= 0.28; LOOP.race_foam.setup(fx, e); _p.copy(e.pos).addScaledVector(e.dir, e.len); fx.start('weir_fall', { pos: _p.clone(), dir: e.dir, platform: e.platform, width: e.width, height: 4, seconds: e.life }); }, tick: (fx, e, dt) => LOOP.race_foam.tick(fx, e, dt), end: (fx, e) => LOOP.race_foam.end(fx, e) },
});

/** The winding drum: the brake burns on it. pos/node: the drum, dir: out of the house; until stopped. In the mine `drum_sparks` stays what it was: the picks of Number One. */
const dryDrum = LOOP.drum_sparks; LOOP.drum_sparks = { ...dryDrum, setup(fx, e) { e.brake = fx.ctx.convoy.train === 8; if (!e.brake) dryDrum.setup?.(fx, e); else if (!e.aimed && !e.out) e.dir.set(0, 0.2, 1).normalize(); }, tick(fx, e, dt) { if (!e.brake) return dryDrum.tick(fx, e, dt); const k = e.k; for (let n = every(e, dt, 34 * fx.q * e.rate); n > 0; n--) sparks(fx, rnd() < 0.65 ? K.flange : K.guide, 2, _w.copy(e.pos).addScaledVector(UP, rr(-0.5, 0.5) * k), e.dir, 0.5, 4, 13, 1.2 * k); if (rnd() < dt * 22) { glow(fx, T.rays, e.pos, rr(0.5, 1) * k, 9, 0.05, HOT); if (rnd() < 0.5) burst(fx, T.smokeThin, 1, e.pos, UP, 0.5, 0.5, 1.6, 2 * k); } if (rnd() < dt * 9) fx.light(e.pos, { color: HOT, peak: 26 * k, radius: 9, life: 0.1 }); } };

/** Labels and burning tags are flat marks (telegraph types 19 and 20); between tele.begin() and tele.end(). */
export function drawTags(fx, tele) {
  const cam = fx.ctx.camera.position; for (const e of fx.list) {
    if (!e.on) continue; if (e.name === 'tag_label') {
      const u = Math.min(1, e.t / 0.35), last = Math.min(1, (e.life - e.t) / 0.25), d = cam.distanceTo(e.pos), h = (e.size / 2) * e.k * (1 + 0.6 * Math.min(1, Math.max(0, d - 14) / 30)) /* it has to be read from across the basin */; if (e.facing) _v.copy(e.dir).setY(0); else _v.subVectors(cam, e.pos).setY(0); if (_v.lengthSq() < 1e-4) _v.set(0, 0, 1); _v.normalize(); _x.set(_v.z, 0, -_v.x);
      _p.copy(e.pos).addScaledVector(_v, 0.06); _col[0] = last * (0.92 + 0.08 * Math.sin(e.t * 31)) * (u < 1 ? 1.3 : 1); _col[1] = e.no % 1000; _col[2] = u; tele.add(19, _p, _x, UP, h * 0.66, h, _col, 0);
    } else if (e.name === 'tag_burn') { const g = Math.min(1, e.t / 0.12) * Math.min(1, (e.life - e.t) / 0.5), r = e.radius / 0.8; _v.copy(e.dir); if (Math.abs(_v.y) > 0.7) { _x.set(1, 0, 0); _y.set(0, 0, -1); } else { across(_v, _x); _y.copy(UP); } _p.copy(e.pos).addScaledVector(_v, 0.03); _col[0] = g; _col[1] = e.seed; _col[2] = e.t; tele.add(20, _p, _x, _y, r, r, _col, 0); }
  }
}
export { LIGHT as STAR_LIGHT, bleed, shed };
