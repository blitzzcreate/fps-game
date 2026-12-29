// Part nine: the ice works. Ice that runs, cracks, melts and skins over, rime, rock salt out of the hoppers, rounds into ice, rime, whitewashed brick and cork, what holds a body and what a frozen one goes to pieces into, breath and thaw.
// Templates and recipes (same signatures as effects.js) and Frost: the marks that lie on ice and walls (telegraph types 21 to 29, drawn in icegl.js). What plays by itself is in works.js, the Trustee's purple in stamp.js.
// A hard white morning. Rime is blue-white and has a blue shade in it, ice is dark and clear, and the salt is brown-pink: that is how one tells them apart at thirty metres. Nothing white stands up higher than the knee for longer than it takes to land.
import { Vector3 } from 'three';
import { cone, disc, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, glow, puff, sparks } from './effects.js';
import { DECAL } from './marks.js';
import { LINE } from './lines.js';
import { clods, jets, plates, skirt } from './town.js';
import { across, brief, crown, flat, lane, levelAt, near, tongueUp } from './water.js';
import './tag.js'; import './air.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), FWD = new Vector3(0, 0, -1), _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _x = new Vector3(), _y = new Vector3(), _n = new Vector3(), _l = new Vector3(), _col = [0, 0, 0];
export const TRAIN = 9, nine = (fx) => fx.ctx.convoy.train === TRAIN;
/** Rime in the light and in its own shade; clear ice; the rock salt of the works, dry, and wet or in shade; whitewash and the brick under it; cork. Linear. */
/** Thin rime lets the low sun through: brighter than any white wall, or a puff of it would be smoke. */ const LIT = [1.42, 1.62, 1.88], CHIP = [1.1, 1.26, 1.42];
export const RIME = [0.82, 0.90, 1.0], BLUE = [0.50, 0.74, 1.12], ICE = [0.46, 0.70, 0.86], SALT9 = [0.66, 0.40, 0.33], DIRT9 = [0.32, 0.17, 0.135], WASH = [0.78, 0.77, 0.74], BRICK9 = [0.42, 0.15, 0.09], CORK = [0.17, 0.092, 0.046], PINK = [1.9, 1.12, 0.98], CLEAR = [1.1, 1.35, 1.5];

Object.assign(T, {
  /** Rime knocked off something: a soft white puff that falls, and its blue underside. */
  rimePuff: { sheet: S.dust, size: [0.13, 0.21], grow: [2.4, 3.3], ease: 2.6, life: [0.4, 0.8], alpha: 0.42, in: 0.02, out: 0.15, outPow: 1.5, tint: LIT, vary: 0.05, drag: 3.2, rise: -1.4, wind: 0.5, turb: 0.8, erode: 0.9, spin: 0.5, soft: 0.6, framePow: 0.8 },
  rimeShade: { sheet: S.dust, size: [0.12, 0.19], grow: [2.1, 2.8], ease: 2.6, life: [0.35, 0.7], alpha: 0.4, in: 0.02, out: 0.2, outPow: 1.4, tint: BLUE, vary: 0.08, drag: 3.2, rise: -2.2, wind: 0.5, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.6, framePow: 0.8 },
  rimeHang: { sheet: S.dust, size: [0.5, 0.8], grow: [1.9, 2.5], ease: 1.8, life: [1.1, 1.9], alpha: 0.2, in: 0.12, out: 0.3, outPow: 1.4, tint: LIT, vary: 0.05, drag: 1.4, rise: -0.15, wind: 0.8, turb: 0.7, erode: 0.7, spin: 0.2, soft: 0.9, frame0: [8, 18], frames: 44, low: 1 },
  /** Crushed ice thrown in tongues. */
  iceJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.12, 0.2], grow: [1.9, 2.6], ease: 3, life: [0.18, 0.36], alpha: 0.95, out: 0.35, tint: CHIP, vary: 0.05, drag: 2.8, rise: -8, wind: 0.2, mode: 1, aspect: 1.6, floor: false, soft: 0.12 },
  iceBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.06, 0.12], grow: [1.7, 2.4], life: [0.35, 0.7], alpha: 1, out: 0.55, tint: ICE, vary: 0.25, drag: 1.1, rise: -12, wind: 0.1, floor: false, soft: 0.08 },
  /** Air so cold that it falls: it runs along the floor. */
  coldAir: { sheet: S.smoke, size: [0.32, 0.5], grow: [2.4, 3.2], ease: 1.8, life: [0.8, 1.4], alpha: 0.26, in: 0.12, out: 0.25, outPow: 1.4, tint: [0.95, 1.14, 1.42], vary: 0.05, drag: 2.2, rise: -0.7, wind: 0.6, turb: 0.8, erode: 0.85, spin: 0.5, soft: 0.6, frame0: [10, 20], frames: 42 },
  /** What a warm machine gives off in this air. */
  coldSteam: { sheet: S.smoke, size: [0.16, 0.26], grow: [4, 5.6], ease: 1.6, life: [1, 1.8], alpha: 0.42, in: 0.1, out: 0.22, outPow: 1.4, tint: [1.2, 1.3, 1.45], vary: 0.05, drag: 1.7, rise: 1.5, wind: 0.8, turb: 1.4, erode: 0.9, spin: 0.7, soft: 0.8, frame0: [8, 20], frames: 42, floor: false },
  coldHeart: { sheet: S.smoke, size: [0.16, 0.24], grow: [3, 4], ease: 1.6, life: [0.6, 1.1], alpha: 0.38, in: 0.1, out: 0.3, tint: [0.62, 0.77, 1.02], vary: 0.08, drag: 1.6, rise: 1.1, wind: 0.7, turb: 1.4, erode: 0.85, spin: 0.9, soft: 0.7, frame0: [8, 18], frames: 38, floor: false },
  /** Fog that stands off a dark lead. */
  seaSmoke: { sheet: S.smoke, size: [1.4, 2.4], grow: [1.5, 2], ease: 1.2, life: [4, 6.5], alpha: 0.13, in: 0.25, out: 0.4, outPow: 1.3, tint: [1.1, 1.22, 1.4], vary: 0.05, drag: 0.6, rise: 0.10, wind: 1, turb: 0.35, erode: -2.8, spin: 0.08, soft: 0.8, frame0: [8, 24], frames: 30, floor: false, low: 1 },
  breath: { sheet: S.smoke, size: [0.018, 0.028], grow: [5, 6.5], ease: 1.9, life: [0.8, 1.2], alpha: 0.10, in: 0.12, out: 0.2, outPow: 1.5, tint: [1.15, 1.25, 1.4], drag: 2.6, rise: 0.12, wind: 0.5, turb: 0.3, erode: -1.6, spin: 0.4, soft: 0.5, frame0: [12, 22], frames: 36, floor: false },
  // The load of a hopper: rock salt, brown and pink, coarse; it bounces rather than billows.
  gritCloud: { sheet: S.dust, size: [0.5, 0.72], grow: [1.9, 2.4], ease: 3.6, life: [0.6, 1], alpha: 0.88, in: 0.02, out: 0.4, outPow: 1.2, tint: SALT9, vary: 0.1, drag: 3.6, rise: -5, wind: 0.4, turb: 0.8, erode: 0.62, spin: 0.35, soft: 0.6, framePow: 0.75 },
  gritSkirt: { sheet: S.dust, size: [0.26, 0.4], grow: [2.4, 3.1], ease: 2.8, life: [0.45, 0.85], alpha: 0.75, in: 0.02, out: 0.3, outPow: 1.4, tint: SALT9, vary: 0.1, drag: 4.4, rise: -2, wind: 0.5, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.6, framePow: 0.8 },
  gritJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.34, 0.55], grow: [1.8, 2.4], ease: 2.6, life: [0.28, 0.5], alpha: 1, out: 0.4, tint: SALT9, vary: 0.1, drag: 2.2, rise: -14, wind: 0.1, mode: 1, aspect: 1.5, floor: false, soft: 0.2 },
  gritBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.09, 0.17], grow: [1.7, 2.4], life: [0.35, 0.75], alpha: 1, out: 0.6, tint: SALT9, vary: 0.25, drag: 1, rise: -15, wind: 0.1, floor: false, soft: 0.1 },
  washDust: { sheet: S.dust, size: [0.1, 0.17], grow: [2.6, 3.4], ease: 2.6, life: [0.6, 1.1], alpha: 0.6, in: 0.03, out: 0.25, outPow: 1.5, tint: WASH, vary: 0.06, drag: 3.4, rise: -0.1, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  corkBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.07, 0.15], grow: [1.7, 2.4], life: [0.5, 1], alpha: 1, out: 0.55, tint: CORK, vary: 0.3, drag: 2.4, rise: -7, wind: 0.5, turb: 1, floor: false, soft: 0.1 },
  corkDust: { sheet: S.dust, size: [0.1, 0.16], grow: [2.6, 3.4], ease: 2.6, life: [0.6, 1.1], alpha: 0.5, in: 0.03, out: 0.25, outPow: 1.5, tint: [0.26, 0.155, 0.085], vary: 0.1, drag: 3.4, rise: 0.05, wind: 0.6, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
});
/** Ice that catches the sun as it flies; diamond dust, which hangs and winks; cold off a runner. */
K.glint = { life: [0.25, 0.8], color: [5.2, 6.4, 8], power: [0.3, 1.4], width: 0.0075, drag: 1.4, gravity: 13, bounce: 0.35 };
K.diamond = { life: [1.6, 3.4], color: [2.8, 3.1, 3.6], power: [0.3, 1.6], width: 0.0045, drag: 0.8, gravity: 0, bounce: 0 };

// ── marks
/**
 * What grows, cracks and melts on ice, floors and walls. lay(type, pos, {...}) returns a slot whose `u` runs from 0 to 1 in `grow` seconds and which fades out over its last `out` seconds; end(slot, seconds) lets it go sooner. Kept in the space of its platform. wipe() takes away what lay on ice that is gone.
 */
export class Frost {
  constructor(fx) { this.fx = fx; const V = () => new Vector3(), slot = () => ({ on: false, id: 0, type: 24, P: null, c: V(), lc: V(), x: V(), y: V(), hw: 1, hl: 1, t: 0, life: 1, grow: 0.3, out: 0.5, alpha: 1, d: 0, seed: 0, r0: 0, ice: true, shine: 1, tail: 0, far: 60 }); this.uid = 0; this.marks = Array.from({ length: 72 }, slot); /** Lines cut by runners: many, small, and they never push out anything else. */ this.cuts = Array.from({ length: 96 }, slot); this.next = 0; }
  get live() { let n = 0; for (const s of this.marks) if (s.on) n++; for (const s of this.cuts) if (s.on) n++; return n; }
  clear() { for (const L of [this.marks, this.cuts]) for (const s of L) { s.on = false; s.P = null; } }
  /** n: out of the surface; dir: where the pattern's +y goes; hw, hl: half sizes (r for both). */
  lay(type, pos, { P = null, n = UP, dir = null, r = 1, hw = r, hl = hw, life = 2, grow = 0.3, out = 0.6, alpha = 1, d = 0, r0 = 0, delay = 0, seed = rnd() * 9, ice = true, lift = 0.02, far = 60 } = {}) {
    let s; if (type === 25) { s = this.cuts[this.next]; this.next = (this.next + 1) % this.cuts.length; } else { s = this.marks[0]; let most = -1; for (const q of this.marks) { const v = q.on ? q.t / q.life : 9; if (v > most) { most = v; s = q; } if (v === 9) break; } }
    s.on = true; s.id = ++this.uid; s.type = type; s.P = P; s.y.copy(dir ?? (Math.abs(n.y) > 0.7 ? FWD : UP)); s.y.addScaledVector(n, -s.y.dot(n)); if (s.y.lengthSq() < 1e-4) s.y.set(1, 0, 0).addScaledVector(n, -n.x); s.y.normalize(); s.x.crossVectors(s.y, n).normalize(); s.c.copy(pos).addScaledVector(n, lift); if (P) P.toLocal(s.c, s.lc); s.hw = hw; s.hl = hl; s.t = -delay; s.life = life; s.grow = Math.max(0.01, grow); s.out = Math.max(0.01, out); s.alpha = alpha; s.d = d; s.r0 = r0; s.seed = seed; s.ice = ice; s.shine = 1; s.tail = 0; s.far = far; return s;
  }
  /** It goes now, in so many seconds (or: it lasts so much longer, then goes). */ end(s, id, out = 0.5, hold = 0) { if (!s || !s.on || s.id !== id) return; s.out = Math.max(0.01, out); s.life = Math.min(s.life, Math.max(0, s.t) + hold + out); }
  /** Move a mark that follows something. */ move(s, id, pos, lift = 0.02) { if (!s?.on || s.id !== id) return; s.c.copy(pos); s.c.y += lift; if (s.P) s.P.toLocal(s.c, s.lc); }
  wipe(P, gone) { for (const L of [this.marks, this.cuts]) for (const s of L) if (s.on && s.ice && s.type !== 26 && s.type !== 23 && s.type !== 21) { P.toLocal(s.c, _l); if (gone(_l.x, _l.y, _l.z)) s.on = false; } }
  update(dt) { for (const L of [this.marks, this.cuts]) for (const s of L) if (s.on && ((s.t += dt) > s.life || (s.P && !s.P.enabled))) { s.on = false; s.P = null; } }
  draw(tele) {
    const cam = this.fx.ctx.camera.position, a = tele; for (const L of [this.marks, this.cuts]) for (const s of L) {
      if (!s.on || s.t < 0) continue; if (s.P) s.P.toWorld(s.lc, s.c); const big = Math.max(s.hw, s.hl), D = cam.distanceTo(s.c); if (D > (s.type === 25 ? 38 : s.far) + big) continue; const g = Math.min(1, s.t / s.grow), u = 1 - (1 - g) * (1 - g), f = Math.min(1, Math.max(0, (s.life - s.t) / s.out)), al = s.alpha * f; let p0 = u, p1 = s.seed, p2 = al, p3 = s.d;
      switch (s.type) { case 21: p0 = g; break; case 25: p0 = al * Math.min(1, s.t / 0.06); p2 = s.d; break; case 26: p0 = g; break; case 27: p0 = s.r0 + (s.hw / 1.02 - s.r0) * g; p1 = al * (1 - 0.35 * g); p2 = s.seed; break; case 28: p0 = al * Math.min(1, s.t / 0.04); p2 = (0.16 + 0.84 * Math.exp(-s.t * 1.1)) * s.shine; p3 = u; break; case 29: p0 = al; p2 = Math.max(0, 1 - s.t / s.life); break; default: }
      _col[0] = p0; _col[1] = p1; _col[2] = p2; a.add(s.type, s.c, s.x, s.y, s.hw, s.hl, _col, p3);
    }
  }
}

// ── building blocks
/** Rime off something: puffs, blue ones among them, chips, a few glints. */
export function flakes(fx, p, n, k = 1, r = 0, dir = UP, spread = 0.9) { burst(fx, T.rimePuff, n * 0.6, p, dir, spread, 0.6, 2.4, k, r); burst(fx, T.rimeShade, n * 0.45, p, dir, spread, 0.4, 1.8, k, r); burst(fx, T.iceBits, n, p, dir, spread, 1, 3.6, 0.8 * k, r); sparks(fx, K.glint, n * 1.8, p, dir, Math.min(2, spread * 1.3), 1, 5, k); }
/** Pieces of ice as solid things. */
export function shards(fx, n, p, dir, spread, v0, v1, k0, k1, platform, kind = 'ice', life = 5) { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); fx.debris.spawn(kind, p, _d, { platform, size: rr(k0, k1), spin: kind === 'pane' ? 4 : 12, color: ICECOL[ri(0, 2)], life: life * rr(0.7, 1.2) }); } }
const ICECOL = [[1, 1.06, 1.08], [1.25, 1.28, 1.3], [0.8, 0.92, 0.98]];
/** Put p on what is under it, if that is close. */
const down = (fx, p, lift = 0.02) => { if (fx.E.floor > -1e3 && p.y - fx.E.floor < 2.5) p.y = fx.E.floor + lift; return p; };
/** Is a sheet's own ice, dark and clear, under p? Glaze and rime are white. */
const overWater = (fx, p) => !!fx.ctx.physics.ice?.at?.(p)?.solid;
/** A star of cracks: white in clear ice, blue-grey in white. */
const starDecal = (fx, s, r) => { if (!s.stamp) return; const deep = overWater(fx, s.pos); fx.decals.add(DECAL.glass, 2, s.pos, s.n, r * 1.35, s.platform, { tint: deep ? [1.15, 1.2, 1.25] : [0.40, 0.54, 0.68], life: 60 }); fx.decals.add(DECAL.salt, 2, s.pos, s.n, r * (deep ? 0.56 : 0.44), s.platform, { tint: deep ? [1.15, 1.25, 1.35] : [0.46, 0.60, 0.74], alpha: 0.9, life: 60 }); };
const P0 = (fx, s) => s.platform ?? fx.E.ground;
/** The load arrives. pos on the ground, r: the circle. */
function gritLand(fx, s, water) {
  const k = s.k, r = (s.o?.radius ?? 2.4) * 0.9, p = s.pos.clone(), P = s.platform, mid = p.clone().setY(p.y + 0.3); if (water) { FX.splash_big(fx, { ...s, k: 1.3 * k }); burst(fx, T.gritJet, 5, p, UP, 0.7, 3, 7, k, 0.6); clods(fx, 6, mid, UP, 0.9, 2, 6, 1, 2.6, P, PINK, 4); return; }
  for (let i = 0, m = fx.count(8); i < m; i++) { disc(UP, _v).multiplyScalar(r * 0.5 * Math.sqrt(rnd())); _w.copy(mid).add(_v); _d.copy(_v).multiplyScalar(rr(1, 2)); _d.y = rr(1.8, 5); const o = puff(fx, T.gritCloud, _w, _d, k * rr(0.9, 1.3)); if (o >= 0 && i % 3 === 0) fx.tint(o, DIRT9); }
  skirt(fx, T.gritSkirt, p, 15, r * 0.35, 6.5, 1.25 * k, 0.22); jets(fx, T.gritJet, 9, p, UP, 0.85, 4, 9, 1.05 * k, 0.4); burst(fx, T.gritBits, 14, mid, UP, 0.95, 3, 8.5, 1.1 * k, 0.6); clods(fx, 14, mid, UP, 0.95, 2, 6.5, 1, 3.2, P, PINK, 7); fx.columns.shade(p, r * 1.15, 0.5, 1.3); fx.ctx.cameraRig.shake(0.34 * k, { pos: p, radius: 22 }); fx.casings.stir(p, r + 1.5, 0.7);
}

Object.assign(FX, {
  // ── plates and mains
  /** The gauge plate on a main: the amber star of every plate, and a ring of frost that jumps out of it. */
  cold_ping: (fx, s) => { FX.plate_ping(fx, s); const k = s.k; sparks(fx, K.glint, 10, s.pos, s.n, 1.2, 1.5, 6, k); burst(fx, T.rimePuff, 3, s.pos, s.n, 0.9, 0.6, 2, 0.8 * k); fx.frost.lay(24, s.pos, { P: P0(fx, s), n: s.n, r: 0.62 * k, life: 1.6, grow: 0.25, out: 0.7, ice: false }); },
  /** The square plate on a hopper: the same star, and salt that jumps out of the seams. */
  hopper_ping: (fx, s) => { FX.plate_ping(fx, s); const k = s.k; burst(fx, T.gritBits, 7, s.pos, DOWN, 0.9, 0.5, 2.5, 0.8 * k, 0.25); burst(fx, T.gritSkirt, 2, s.pos, s.n, 0.8, 0.4, 1.6, 0.6 * k); },
  /** The flap under a hopper falls open. pos: the door. */
  hopper_door: (fx, s) => { const k = s.k; sparks(fx, K.flange, 16, s.pos, DOWN, 1.3, 1.5, 7, 1.1 * k); burst(fx, T.rust, 3, s.pos, DOWN, 1, 0.6, 2, 1.2 * k, 0.5); burst(fx, T.gritSkirt, 5, s.pos, DOWN, 0.8, 1, 3.4, 1.1 * k, 0.5); burst(fx, T.iceBits, 6, s.pos, DOWN, 1, 0.6, 2.6, k, 0.7); shards(fx, 3, s.pos, DOWN, 0.9, 0.5, 2, 0.25, 0.5, s.platform, 'icicle', 3); },
  /** Salt on what it lands on: radius 2.4. On water a splash. */
  grit_scatter: (fx, s) => gritLand(fx, s, fx.E.surface === 'water' && levelAt(fx, s.pos) > s.pos.y - 0.4),
  /** Salt on ice: it hisses. Steam that is not steam, low, and spitting water. */
  salt_hiss: (fx, s) => { const k = s.k, r = (s.o?.radius ?? 2.2) * 0.8, p = down(fx, s.pos.clone()), P = s.platform; for (let j = 0; j < 4; j++) fx.later(j * 0.17, () => { fx.env(p, P); for (let i = 0, m = fx.count(4); i < m; i++) { disc(UP, _v); _w.copy(p).addScaledVector(_v, r * Math.sqrt(rnd())); _w.y += 0.1; puff(fx, i % 2 ? T.coldHeart : T.coldSteam, _w, _d.copy(_v).multiplyScalar(0.7).setY(rr(0.5, 1.3)), 0.9 * k); if (i % 2) burst(fx, T.drops, 2, _w, UP, 0.7, 1, 3, 0.45 * k); } }); },

  // ── sheets
  /** One crack goes through the ice: pos the middle, radius 2.5. */
  freeze_crack: (fx, s) => { const k = s.k, r = s.o?.radius ?? 2.5 * k, p = down(fx, s.pos.clone()); fx.frost.lay(22, p, { P: P0(fx, s), r, life: 4, grow: 0.16, out: 1.6, alpha: 0.95 }); sparks(fx, K.glint, 8, p, UP, 1.1, 1, 4, k); jets(fx, T.iceJet, 2, p, UP, 0.8, 1.5, 3.4, 0.7 * k); },
  /** A hole breaks open: slabs tip, water jumps, open cracks round the rim. radius 2.4. */
  hole_break: (fx, s) => {
    const k = s.k, r = s.o?.radius ?? 2.4 * k, p = down(fx, s.pos.clone()), P = P0(fx, s), y = levelAt(fx, p); if (y > p.y - 3) p.y = y + 0.02; for (const [R, l, open] of [[r * 2.2, 6, 1], [r * 2.7, 3, 0]]) fx.frost.lay(22, p, { P, r: R, life: l, grow: 0.14, out: 1.6, d: (open ? 1 : 0) + (r * 0.98) / R * 0.9, ice: false }); /* only outside the hole */
    crown(fx, T.spray, 13, p, r * 0.55, 4.6, 0.5, 1.5 * k); crown(fx, T.drops, 10, p, r * 0.6, 4, 0.7, 1.1 * k); for (let i = 0, m = fx.count(8); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _w.set(p.x + Math.cos(a) * r * 0.8, p.y + 0.1, p.z + Math.sin(a) * r * 0.8); _n.set(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize(); shards(fx, 1, _w, _n, 0.3, 2, 4.4, 0.7, 1.5, P, i % 2 ? 'pane' : 'ice', 4); jets(fx, T.iceJet, 1, _w, _n, 0.3, 2.5, 5.5, 1.3 * k); }
    burst(fx, T.iceBits, 12, p, UP, 0.8, 2, 6, 1.2 * k, r * 0.5); sparks(fx, K.glint, 18, p, UP, 1, 2, 7, k); fx.columns.shade(p, r * 1.3, 0.35, 1); fx.surf.ring(p, { P, r: r * 0.95, life: 1.8, alpha: 1, n: 3 }); fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 20 });
  },
  /** It skins over: frost from the rim to the middle. */
  hole_skin: (fx, s) => { const k = s.k, r = s.o?.radius ?? 2.4 * k, p = down(fx, s.pos.clone()), P = P0(fx, s); fx.frost.lay(24, p, { P, r: r * 1.25, life: 3.4, grow: 0.45, out: 1.8 }); for (let i = 0, m = fx.count(9); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _w.set(p.x + Math.cos(a) * r, p.y + 0.08, p.z + Math.sin(a) * r); _d.set(-Math.cos(a) * 1.8, 0.4, -Math.sin(a) * 1.8); puff(fx, i % 3 ? T.rimePuff : T.rimeShade, _w, _d, 0.9 * k); } sparks(fx, K.glint, 10, p, UP, 1.2, 1, 3.5, k); },

  // ── held, and let go
  /** Out of the ice: the collar goes to pieces. */
  ice_break: (fx, s) => { const k = s.k, p = down(fx, s.pos.clone(), 0.25 * k); shards(fx, 9, p, UP, 1, 1.6, 4.8, 0.45 * k, 1 * k, s.platform); jets(fx, T.iceJet, 6, p, UP, 0.95, 2.5, 5.5, 1.1 * k, 0.2 * k); flakes(fx, p, 5, 1.1 * k, 0.3 * k); fx.frost.lay(22, _q.copy(p).setY(p.y - 0.23 * k), { P: P0(fx, s), r: 1.5 * k, life: 4, grow: 0.08, out: 1.5 }); },
  /** A frozen robot goes to pieces: ice with iron in it. No fire. */
  shatter: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, c = p.clone().setY(p.y + 0.7 * k); shards(fx, 16, c, UP, 1.5, 2, 6.5, 0.6 * k, 1.5 * k, P); jets(fx, T.iceJet, 10, c, UP, 1.5, 3.5, 8, 1.6 * k, 0.25 * k); burst(fx, T.iceBits, 16, c, UP, 1.5, 2.5, 7.5, 1.4 * k, 0.4 * k); burst(fx, T.rimePuff, 6, c, UP, 1.6, 0.8, 3, 1.7 * k, 0.4 * k); burst(fx, T.rimeShade, 6, c, UP, 1.6, 0.6, 2.4, 1.7 * k, 0.4 * k); sparks(fx, K.glint, 34, c, UP, 1.7, 3, 10, 1.3 * k);
    FX.debris_robot(fx, { ...s, pos: c, k: 0.8 * k }); glow(fx, T.rays, c, 0.9 * k, 6, 0.07, [0.7, 0.9, 1]); fx.columns.shade(down(fx, _q.copy(p)), 1.5 * k, 0.4, 1.1); fx.frost.lay(24, down(fx, p.clone()), { P: P0(fx, s), r: 1.9 * k, life: 7, grow: 0.12, out: 2.5 }); fx.light(c, { color: [0.6, 0.85, 1], peak: 30 * k, radius: 7, life: 0.12 }); fx.ctx.cameraRig.shake(0.16 * k, { pos: p, radius: 12 });
  },
  /** A needle lets go of its pipe and breaks on the floor. */
  icicle_fall: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; fx.debris.spawn('icicle', p, _d.set(0, -0.3, 0), { platform: P, size: rr(0.8, 1.3) * k, spin: 0.6, color: ICECOL[1], life: 1.6 }); burst(fx, T.iceBits, 2, p, DOWN, 0.8, 0.3, 1, 0.5 * k); const g = fx.E.floor, h = p.y - g; if (g > -1e3 && h > 0.4 && h < 14) fx.later(Math.sqrt((2 * h) / 16), () => { const q = p.clone().setY(g + 0.05); fx.env(q, P); jets(fx, T.iceJet, 3, q, UP, 0.8, 1.6, 3.6, 0.7 * k); shards(fx, 4, q, UP, 0.9, 1, 3, 0.18 * k, 0.4 * k, P, 'ice', 3); sparks(fx, K.glint, 6, q, UP, 1, 1, 4, k); }); },
  rime_puff: (fx, s) => flakes(fx, s.pos, 4, s.k, 0.15 * s.k, s.n, 0.8),
  /** One breath, in front of a mouth: pos, dir. The player's; robots have none. */
  breath: (fx, s) => { for (let i = 0; i < 3; i++) { _w.copy(s.pos).addScaledVector(s.d, 0.05 * i); _d.copy(s.d).multiplyScalar(0.75 + 0.3 * i); _d.y -= 0.05; const o = puff(fx, T.breath, _w, _d, s.k * (0.8 + 0.25 * i)); if (o >= 0) fx.puffs.d[o + O.AGE] = -0.07 * i; } },

  // ── rounds. Ice does not spark: it stars and spits; rime gives a soft blue-white cough; whitewash over brick is white first and red after; cork swallows them
  impact_ice: (fx, s) => { if (fx.ctx.physics.ice?.footing?.(s.pos) === 'grit') return FX.impact_grit(fx, s); const k = s.k, dim = s.o?.dim ?? 1; glow(fx, T.core, s.pos, 0.09 * k, 12 * dim, 0.035, [0.75, 0.9, 1]); jets(fx, T.iceJet, 3, s.pos, s.n, 0.35, 2.8, 6, 0.85 * k); burst(fx, T.iceBits, 5, s.pos, s.n, 0.65, 2.4, 6.5, 0.8 * k); burst(fx, T.rimeShade, 1, s.pos, s.n, 0.4, 0.8, 2.2, 0.7 * k); sparks(fx, K.glint, 7 * dim + 1, s.pos, s.n, 0.85, 2.5, 9, k); if (rnd() < 0.4 * dim) shards(fx, 1, s.pos, s.n, 0.7, 2, 4.5, 0.14, 0.3, s.platform, 'ice', 3); starDecal(fx, s, rr(0.42, 0.66) * k); },
  impact_rime: (fx, s) => { const k = s.k, dim = s.o?.dim ?? 1; burst(fx, T.rimePuff, 3, s.pos, s.n, 0.4, 1, 3.4, 0.95 * k); burst(fx, T.rimeShade, 2, s.pos, s.n, 0.5, 0.7, 2.6, 0.95 * k); jets(fx, T.iceJet, 1, s.pos, s.n, 0.25, 2, 4.2, 0.8 * k); burst(fx, T.iceBits, 3, s.pos, s.n, 0.7, 1.6, 4.6, 0.6 * k); sparks(fx, K.glint, 5 * dim, s.pos, s.n, 1, 1.5, 6, 0.9 * k); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.26, 0.38) * k, s.platform, { tint: [0.34, 0.39, 0.45], life: 60 }); },
  impact_cork: (fx, s) => { const k = s.k; burst(fx, T.corkBits, 6, s.pos, s.n, 0.55, 1.4, 4.4, k); burst(fx, T.corkDust, 2, s.pos, s.n, 0.4, 0.8, 2.6, 0.9 * k); if (rnd() < 0.5) burst(fx, T.rimePuff, 1, s.pos, s.n, 0.6, 0.5, 1.6, 0.6 * k); if (s.stamp) fx.decals.add(DECAL.metal, 4, s.pos, s.n, rr(0.15, 0.2) * k, s.platform, { tint: [0.24, 0.15, 0.09], life: 60 }); },
  /** Rock salt that lies on ice. */
  impact_grit: (fx, s) => { const k = s.k; jets(fx, T.gritJet, 2, s.pos, s.n, 0.35, 2, 4.6, 0.4 * k); burst(fx, T.gritBits, 6, s.pos, s.n, 0.7, 2, 5.5, 0.6 * k); burst(fx, T.gritSkirt, 1, s.pos, s.n, 0.4, 0.8, 2.4, 0.6 * k); sparks(fx, K.fine, 2, s.pos, s.n, 0.8, 2, 6, 0.7 * k); if (rnd() < 0.4) clods(fx, 1, s.pos, s.n, 0.7, 1.5, 4, 0.5, 1, s.platform, PINK, 4); },

  // ── robots
  /** The coat comes off in sheets. */
  rime_shed: (fx, s) => { const k = s.k, c = s.pos.clone(), P = s.platform; for (let j = 0; j < 3; j++) fx.later(j * 0.09, () => { fx.env(c, P); for (let i = 0; i < 6; i++) { const a = rnd() * 6.283; _w.set(c.x + Math.cos(a) * 0.62 * k, c.y + rr(-0.6, 0.9) * k, c.z + Math.sin(a) * 0.62 * k); _n.set(Math.cos(a), -0.1, Math.sin(a)); burst(fx, i % 2 ? T.rimePuff : T.rimeShade, 1, _w, _n, 0.5, 0.6, 2, 1.5 * k); shards(fx, 1, _w, _n, 0.5, 0.8, 2.6, 0.2 * k, 0.46 * k, P, 'pane', 3); burst(fx, T.iceBits, 2, _w, _n, 0.7, 0.8, 3, k); } }); sparks(fx, K.glint, 22, c, UP, 1.8, 1.5, 6, 1.2 * k); fx.columns.shade(down(fx, _q.copy(c)), 1.3 * k, 0.32, 1); },
  /** The tank on a sealer's back bursts: brine and cold, inwards. */
  tank_burst_cold: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; glow(fx, T.core, p, 0.9 * k, 26, 0.06, [0.8, 0.93, 1]); glow(fx, T.rays, p, 2 * k, 9, 0.09, [0.7, 0.9, 1]); jets(fx, T.iceJet, 14, p, s.n, 1.3, 5, 11, 2.3 * k, 0.3); burst(fx, T.spray, 7, p, s.n, 1.3, 4, 9, 1.8 * k); burst(fx, T.rimePuff, 9, p, UP, 1.7, 1.5, 5, 2.4 * k, 0.4 * k); burst(fx, T.rimeShade, 9, p, UP, 1.7, 1.2, 4.4, 2.4 * k, 0.4 * k); burst(fx, T.rimeHang, 3, p, UP, 1.4, 0.5, 1.6, 1.6 * k, 0.5); sparks(fx, K.brass, 24, p, s.n, 1.4, 4, 13, 1.3 * k); sparks(fx, K.glint, 30, p, UP, 1.8, 3, 11, 1.4 * k); plates(fx, 6, p, s.n, 4, 9, 0.3, 0.7, P, [[0.30, 0.13, 0.06], [0.16, 0.17, 0.18], [0.42, 0.27, 0.10]]);
    const f = down(fx, _q.copy(p)).clone(); fx.frost.lay(24, f, { P: P0(fx, s), r: 3.2 * k, life: 9, grow: 0.35, out: 3 }); fx.columns.shade(f, 2.4 * k, 0.5, 1.4); fx.light(p, { color: [0.65, 0.88, 1], peak: 130 * k, radius: 14, life: 0.24 }); fx.ctx.cameraRig.shake(0.4 * k, { pos: p, radius: 24 });
  },
});
/** On the works the walls are whitewashed: white first, red after. In the casthouse they stay firebrick. */
const fireBrick = FX.impact_brick; FX.impact_brick = (fx, s) => { if (!nine(fx)) return fireBrick(fx, s); const k = s.k; glow(fx, T.core, s.pos, 0.08 * k, 12, 0.04, HOT); burst(fx, T.washDust, 3, s.pos, s.n, 0.35, 1.2, 4, k); jets(fx, T.brickJet, 2, s.pos, s.n, 0.2, 2, 4.2, 0.9 * k); burst(fx, T.brickBits, 4, s.pos, s.n, 0.6, 2, 5.5, k); sparks(fx, K.fine, 2, s.pos, s.n, 0.8, 2, 6, 0.8 * k); if (rnd() < 0.4) clods(fx, 1, s.pos, s.n, 0.7, 1.5, 4, 0.5, 1.1, s.platform, [1.2, 0.42, 0.28], 6); if (s.stamp) { fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.26, 0.36) * k, s.platform, { tint: BRICK9 }); } };
/** A block of ice, where the airship had blocks of ballast. pos: its middle. */
const dryBlock = FX.block_burst; FX.block_burst = (fx, s) => { if (!nine(fx)) return dryBlock(fx, s); const k = s.k, p = s.pos.clone(), P = s.platform; shards(fx, 16, p, s.n, 1.4, 2, 7, 0.8 * k, 2 * k, P, 'ice', 7); jets(fx, T.iceJet, 10, p, s.n, 1.4, 4, 9, 1.9 * k, 0.3); burst(fx, T.iceBits, 14, p, UP, 1.4, 3, 8, 1.5 * k, 0.4 * k); burst(fx, T.rimePuff, 5, p, UP, 1.5, 1, 3.4, 1.8 * k, 0.4 * k); burst(fx, T.rimeShade, 6, p, UP, 1.5, 0.8, 3, 1.8 * k, 0.4 * k); sparks(fx, K.glint, 30, p, s.n, 1.6, 3, 10, 1.3 * k); fx.columns.shade(down(fx, _q.copy(p)), 1.7 * k, 0.42, 1.1); fx.frost.lay(22, down(fx, p.clone()), { P: P0(fx, s), r: 2.2 * k, life: 6, grow: 0.1, out: 2 }); fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 14 }); };

// ── loops
/** Marks and ends that belong to an emitter; e is pooled, so every setup starts from nothing. */
const own = (e, s) => { e.mark = s; e.markId = s?.id ?? 0; return s; };
const drop = (fx, e, out, hold = 0) => { fx.frost.end(e.mark, e.markId, out, hold); e.mark = null; };
/** Metres it went since the last tick, and which way, in _d. */
const went = (e) => { _d.subVectors(e.pos, e.prev).setY(0); const l = _d.length(); if (l > 1e-4) _d.multiplyScalar(1 / l); return l > 3 ? 0 : l; };
/** Ice off something that slides: to both sides and back. dir: where it goes. */
export function shave(fx, p, dir, v, k = 1) { across(dir, _x); const s = rnd() < 0.5 ? -1 : 1; _v.copy(dir).multiplyScalar(0.35).addScaledVector(_x, s * rr(0.3, 0.9)).addScaledVector(UP, rr(0.35, 0.8)).normalize(); const q = rnd(); _w.copy(p); if (q < 0.55) { _d.copy(_v).multiplyScalar(rr(0.25, 0.55) * v); fx.puffs.axis(puff(fx, T.iceJet, _w, _d, k * rr(0.5, 1)), _v.x, _v.y, _v.z); } else if (q < 0.85) puff(fx, T.iceBits, _w, _d.copy(_v).multiplyScalar(rr(0.3, 0.6) * v), 0.7 * k); else puff(fx, T.rimeShade, _w, _d.copy(_v).multiplyScalar(0.2 * v), 0.7 * k); if (rnd() < 0.35) sparks(fx, K.glint, 2, p, _v, 0.5, 0.3 * v, 0.8 * v, k); }

Object.assign(LOOP, {
  /** Ice runs across a sheet. from/pos: the middle of the edge it starts from, `to`: the middle of the far one (or dir, length 10); width 10; seconds 0.6. What it leaves (a web of white that goes clear) stays 2 s longer. */
  freeze_front: {
    setup(fx, e) { brief(e, 0.6); lane(e, FWD, 10); e.width ??= 10 * e.k; const T0 = e.life; _p.copy(e.pos).addScaledVector(e.dir, e.len / 2); e.pw = null; fx.frost.lay(21, _p, { P: e.platform, dir: e.dir, hw: e.width / 2, hl: e.len / 2, life: T0 + 2.2, grow: T0, out: 1.7, d: 7, lift: 0.03, ice: false, far: 90 }); },
    tick(fx, e, dt) {
      const L = e.len * Math.min(1, e.t / e.life), W = e.width / 2, cam = fx.ctx.camera.position; across(e.dir, _x); const at = _s0.subVectors(cam, e.pos).dot(_x), side = _x.clone(); fx.E.floor = e.pos.y;
      for (let n = every(e, dt, 6 * Math.min(24, e.width) * fx.q * e.lod); n > 0; n--) { const x = Math.max(-W, Math.min(W, rnd() < 0.6 ? at + rr(-7, 7) : rr(-W, W))); _p.copy(e.pos).addScaledVector(e.dir, L + rr(-0.5, 0.2)).addScaledVector(side, x); _p.y += 0.06; _v.copy(e.dir).multiplyScalar(0.8).addScaledVector(UP, rr(0.3, 0.9)).normalize(); _d.copy(_v).multiplyScalar(rr(2, 5)); const q = rnd(); if (q < 0.45) fx.puffs.axis(puff(fx, T.iceJet, _p, _d, rr(0.8, 1.5)), _v.x, _v.y, _v.z); else puff(fx, q < 0.7 ? T.rimePuff : q < 0.9 ? T.rimeShade : T.iceBits, _p, _d.multiplyScalar(0.6), 1.2); if (q < 0.3) sparks(fx, K.glint, 2, _p, _v, 0.6, 2, 7, 1); }
    } },
  /** Frost runs along a main. from/pos, `to` or dir and length 6: its ends; radius 0.45: how thick it is; seconds 0.35. */
  header_frost: { setup(fx, e) { brief(e, 0.35); lane(e, FWD, 6); e.radius ??= 0.45 * e.k; }, tick(fx, e, dt) { const u = Math.min(1, e.t / e.life), a = e.along ? e.along : e.dir; across(e.dir, _x); for (let n = every(e, dt, (16 + 5 * e.len) * fx.q * e.lod); n > 0; n--) { const h = rnd() < 0.6 ? u : u * rnd(), g = rnd() * 6.283; _w.copy(e.pos).addScaledVector(a, e.len * h).addScaledVector(_x, Math.cos(g) * e.radius).addScaledVector(UP, Math.sin(g) * e.radius); _d.set(_x.x * Math.cos(g), 0.3 + 0.5 * Math.sin(g), _x.z * Math.cos(g)); const q = rnd(); if (q < 0.3) { _v.copy(_d).normalize(); fx.puffs.axis(puff(fx, T.iceJet, _w, _d.multiplyScalar(1.6), 0.8), _v.x, _v.y, _v.z); } else if (q < 0.7) puff(fx, q < 0.5 ? T.rimePuff : T.rimeShade, _w, _d, 0.75); else puff(fx, q < 0.85 ? T.coldAir : T.iceBits, _w, _d, 0.7); if (q < 0.4) sparks(fx, K.glint, 2, _w, _d, 1, 0.6, 2.6, 0.9); } } },
  /** The salt on its way. pos: the door, `to` where it lands (or straight down); radius 2.4: its circle; seconds 0.5 until it is there. It pours on into its own heap for a moment. The arrival is grit_scatter. */
  salt_column: { setup(fx, e) { const T0 = isFinite(e.life) ? e.life : 0.5; e.life = T0 + 0.3; e.fall = T0; e.radius ??= 2.4 * e.k; e.seed = rnd() * 9; if (!e.given) { e.to.copy(e.pos).setY(e.floor > -1e3 ? e.floor : e.pos.y - 4); if (e.platform) e.platform.toLocal(e.to, e.lto); } e.sun = 1; }, tick(fx, e, dt) { pour(e); fx.E.floor = e.to.y; for (let n = every(e, dt, 34 * fx.q * e.lod); n > 0; n--) { const u = rnd(); _w.set(e.to.x + rr(-0.8, 0.8), e.y1 + (e.y0 - e.y1) * u, e.to.z + rr(-0.8, 0.8)); _d.set(rr(-0.7, 0.7), -rr(4, 8), rr(-0.7, 0.7)); puff(fx, rnd() < 0.45 ? T.gritSkirt : T.gritBits, _w, _d, 0.9); } } },
  /** A circle that is about to go: it turns dark and wet. radius 2.4, seconds 0.8; width and length: a rectangle. */
  melt_dark: { setup(fx, e) { brief(e, 0.8); const box = e.width !== undefined, r = e.radius ?? 2.4 * e.k; if (levelAt(fx, e.pos) < -1e6 && e.floor > -1e3 && Math.abs(e.pos.y - e.floor) < 1.5) e.pos.y = e.floor; e.hw = box ? e.width / 2 : r; e.hl = box ? (e.len ?? e.width) / 2 : r; own(e, fx.frost.lay(26, e.pos, { P: e.platform, hw: e.hw, hl: e.hl, life: e.life + 0.3, grow: e.life, out: 0.3, d: box ? 1 : 0, lift: 0.025, ice: false, far: 80 })); }, tick(fx, e, dt) { for (let n = every(e, dt, 4 * Math.min(12, e.hw * e.hl) * fx.q * e.lod); n > 0; n--) { _w.copy(e.pos); _w.x += rr(-0.8, 0.8) * e.hw; _w.z += rr(-0.8, 0.8) * e.hl; _w.y += 0.03; if (rnd() < 0.7) flat(fx, puff(fx, T.bubble, _w, _d.set(0, 0, 0), rr(0.8, 1.6))); else puff(fx, T.coldAir, _w, _d.set(0, 0.4, 0), 0.8); } }, end(fx, e) { drop(fx, e, 0.25); } },

  // ── bodies on ice
  /** A collar of ice round whatever is caught. node, or pos of the feet; radius 0.42; height 0.5. Until stopped, or `seconds`: then it breaks (ice_break), unless told off with set({rate: 0}) first. */
  ice_hold: { setup(fx, e) { e.radius ??= 0.42 * e.k; e.h ??= 0.5 * e.k; e.seed = rnd() * 99; own(e, fx.frost.lay(24, e.pos, { P: e.platform ?? fx.E.ground, r: 1.5 * e.k, life: 60, grow: 0.3, out: 1.2 })); flakes(fx, _p.copy(e.pos).setY(e.pos.y + 0.2), 6, 1.1 * e.k, e.radius); jets(fx, T.iceJet, 5, _p, UP, 0.7, 2, 4.4, e.k, e.radius); }, tick(fx, e, dt) { if (rnd() < dt * 5 * fx.q) { const a = rnd() * 6.283; _w.set(e.pos.x + Math.cos(a) * e.radius, e.pos.y + rr(0.1, e.h), e.pos.z + Math.sin(a) * e.radius); puff(fx, rnd() < 0.5 ? T.coldAir : T.rimePuff, _w, _d.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), 0.7); } }, end(fx, e) { drop(fx, e, 1.4, 1); if (e.rate > 0 && near(fx, e.pos, 55)) { fx.env(e.pos, e.platform); FX.ice_break(fx, { pos: e.pos, n: UP, d: UP, k: e.k, platform: e.platform, o: null }); } } },
  /** Two lines cut into the ice behind something that slides. node, or set({pos}) every tick; width 0.36 between them (0: one line); until stopped. Only on ice. */
  slide_score: { setup(fx, e) { e.width ??= 0.36 * e.k; e.gone = 0; (e.at0 ??= new Vector3()).copy(e.pos); }, tick(fx, e) { _p.subVectors(e.pos, e.at0).setY(0); const l = _p.length(); if (l < 0.55) return; if (l < 4) score(fx, e.at0, e.pos, e.width, 9); e.at0.copy(e.pos); } },
  /** Ice off a runner or a boot. node or pos, dir: where it goes (or it sees for itself); speed 8; seconds 0.45. */
  skid_spray: { setup(fx, e) { brief(e, 0.45); e.v0 ??= 8; }, tick(fx, e, dt) { const l = went(e), v = l > 0 && dt > 0 ? Math.min(14, l / dt) : e.v0; _q.copy(l > 0 && !e.aimed ? _d : _d.copy(e.dir).setY(0).lengthSq() > 0.05 ? _d.normalize() : _d.set(0, 0, -1)); for (let n = every(e, dt, 42 * fx.q * e.lod * Math.min(1, v / 5)); n > 0; n--) shave(fx, _p.copy(e.pos).setY(e.pos.y + 0.04), _q, v, e.k); } },
  /** A block of ice that slides: crushed ice at its foot, two lines behind it. node; width 1; until stopped. */
  block_slide: { setup(fx, e) { e.width ??= 1 * e.k; (e.at0 ??= new Vector3()).copy(e.pos); }, tick(fx, e, dt) { const l = went(e), v = dt > 0 ? l / dt : 0; if (v > 0.6) { _q.copy(_d); for (let n = every(e, dt, 26 * fx.q * e.lod * Math.min(1, v / 4)); n > 0; n--) { across(_q, _x); _p.copy(e.pos).addScaledVector(_x, rr(-0.5, 0.5) * e.width).addScaledVector(_q, 0.4 * e.k); _p.y += 0.05; shave(fx, _p, _q, v * 0.7, 0.9 * e.k); } } _p.subVectors(e.pos, e.at0).setY(0); const g = _p.length(); if (g > 0.7) { if (g < 4) score(fx, e.at0, e.pos, e.width * 0.9, 8); e.at0.copy(e.pos); } } },
  /** A sealer's lance. pos/node: the nozzle, dir; length 8, spread 0.42 rad half angle; seconds 1. A sheet of white threads one can see through, frost where it falls. */
  spray_fan: {
    setup(fx, e) { brief(e, 1); e.len ??= 8 * e.k; e.spread ??= 0.42; e.seed = rnd() * 9; _d.copy(e.dir).setY(0); if (_d.lengthSq() < 0.05) _d.copy(FWD); _d.normalize(); const y = e.floor > -1e3 && e.pos.y - e.floor < 3 ? e.floor : e.pos.y - 1.2; _p.copy(e.pos).setY(y).addScaledVector(_d, e.len / 2); own(e, fx.frost.lay(24, _p, { P: e.platform ?? fx.E.ground, dir: _d, hw: Math.tan(e.spread) * e.len, hl: e.len / 2, life: e.life + 5, grow: 0.5, out: 2.6, d: 2, alpha: 0.9 })); },
    tick(fx, e, dt) { for (let n = every(e, dt, 40 * fx.q * e.lod); n > 0; n--) { cone(e.dir, 0.02, _v); const a = rr(-1, 1) * e.spread, c = Math.cos(a), s = Math.sin(a), x = _v.x * c - _v.z * s; _v.z = _v.x * s + _v.z * c; _v.x = x; _w.copy(e.pos).addScaledVector(_v, rr(0.2, 0.75) * e.len * Math.min(1, e.t / 0.2)); _w.y -= 0.6 * rnd(); _d.copy(_v).multiplyScalar(rr(5, 9)); const q = rnd(); if (q < 0.4) fx.puffs.axis(puff(fx, T.iceJet, _w, _d, 1.1), _v.x, _v.y, _v.z); else puff(fx, q < 0.6 ? T.rimeShade : q < 0.8 ? T.rimePuff : T.iceBits, _w, _d.multiplyScalar(0.6), 1.2); if (q < 0.25) sparks(fx, K.glint, 2, _w, _v, 0.4, 3, 9, 1); } } },
  /** The coat grows on a sealer: frost out of the air onto it. node or pos (its middle); radius 0.8, height 1.6; seconds 1. */
  rime_coat: { setup(fx, e) { brief(e, 1); e.radius ??= 0.8 * e.k; e.h ??= 1.6 * e.k; }, tick(fx, e, dt) { for (let n = every(e, dt, 34 * fx.q * e.lod); n > 0; n--) { const a = rnd() * 6.283, r = e.radius * rr(1.2, 1.9); _w.set(e.pos.x + Math.cos(a) * r, e.pos.y + rr(-0.5, 0.5) * e.h, e.pos.z + Math.sin(a) * r); _d.set(-Math.cos(a) * r * 1.6, rr(-0.3, 0.3), -Math.sin(a) * r * 1.6); const o = puff(fx, rnd() < 0.5 ? T.rimePuff : T.rimeShade, _w, _d, 0.8 * e.k); if (o >= 0) fx.puffs.d[o + O.LIFE] = 0.42; if (rnd() < 0.5) sparks(fx, K.glint, 1, _w, _d.normalize(), 0.3, 1, 3, 0.9); } } },

  // ── air
  /** Warm machines in this air. pos/node, dir up; rate; until stopped. */
  vent_steam: { tick(fx, e, dt) { if (!near(fx, e.pos, 70)) return; const k = e.k; for (let n = every(e, dt, 8 * fx.q * e.lod); n > 0; n--) { cone(e.dir, 0.12, _v); _w.copy(e.pos).addScaledVector(_v, 0.1 * k); puff(fx, rnd() < 0.36 ? T.coldHeart : T.coldSteam, _w, _d.copy(_v).multiplyScalar(rr(0.8, 1.7) * Math.sqrt(k)), k); } } },
  /** Fog off a lead or a hole: width and length, or radius 3; it leans with the wind. Until stopped. */
  sea_smoke: { setup(fx, e) { e.width ??= (e.radius ?? 3 * e.k) * 2; e.len ??= (e.radius ?? 3 * e.k) * 2; }, tick(fx, e, dt) { if (!near(fx, e.pos, 90)) return; for (let n = every(e, dt, Math.min(7, 0.8 + (e.width * e.len) / 26) * fx.q * e.lod); n > 0; n--) { _w.set(e.pos.x + rr(-0.5, 0.5) * e.width, e.pos.y + rr(0.15, 0.5), e.pos.z + rr(-0.5, 0.5) * e.len); if (near(fx, _w, 3)) continue; puff(fx, T.seaSmoke, _w, _d.set(rr(-0.15, 0.15), 0.12, rr(-0.15, 0.15)), Math.min(1, 0.4 + Math.min(e.width, e.len) / 9)); } } },
  /** Ice crystals in clear air, winking. pos or node (or wherever the camera is: `follow: true`); radius 9; until stopped. */
  diamond_dust: { shape(e, o) { if (o.follow !== undefined) e.follow = !!o.follow; }, setup(fx, e) { e.radius ??= 9 * e.k; e.follow ??= false; }, tick(fx, e, dt) { const R = e.radius, c = e.follow ? fx.ctx.camera.position : e.pos; if (!near(fx, c, 40)) return; fx.E.reset(); for (let n = every(e, dt, 2.2 * R * fx.q * e.rate); n > 0; n--) { _w.set(c.x + rr(-1, 1) * R, c.y + rr(-0.25, 0.5) * R, c.z + rr(-1, 1) * R); sparks(fx, K.diamond, 1, _w, DOWN, 1.4, 0.05, 0.25, 1); } }, end(fx, e) { e.follow = undefined; } },

  // ── noon
  /** Drops off an edge. pos: its middle, width 2 along `along` (or across dir), height 3: how far they fall; until stopped. */
  thaw_drip: { setup(fx, e) { e.width ??= 2 * e.k; e.h ??= e.floor > -1e3 ? Math.max(0.3, e.pos.y - e.floor) : 3; }, tick(fx, e, dt) { if (!near(fx, e.pos, 34)) return; edgeOf(e); fx.E.floor = -1e4; for (let n = every(e, dt, 5 * e.width * fx.q * e.rate); n > 0; n--) { _w.copy(e.pos).addScaledVector(_x, rr(-0.5, 0.5) * e.width); const o = puff(fx, T.bead, _w, _d.set(0, -0.3, 0), rr(0.9, 1.5)); if (o >= 0) { fx.puffs.axis(o, 0, 1, 0); fx.puffs.d[o + O.LIFE] = Math.min(1.1, Math.sqrt((2 * e.h) / 14)); } if (rnd() < 0.3) { _w.y -= e.h - 0.03; burst(fx, T.drops, 1, _w, UP, 0.8, 0.6, 1.5, 0.28); } } } },
  /** Meltwater runs off an edge in threads and down the wall under it. pos: the middle of the edge, normal/dir out of the wall, width 3, height 3; until stopped. */
  thaw_run: { setup(fx, e) { e.width ??= 3 * e.k; e.h ??= e.floor > -1e3 ? Math.max(0.5, Math.min(12, e.pos.y - e.floor)) : 3; e.seed = rnd() * 9; if (Math.abs(e.dir.y) > 0.7) { e.dir.set(0, 0, 1); e.ldir.copy(e.dir); if (e.platform) e.platform.dirToLocal(e.dir, e.ldir); if (e.node) e.ldir.copy(e.dir); } e.wet = fx.start('wet_line', { pos: _p.copy(e.pos).setY(e.pos.y - e.h / 2).clone(), normal: e.dir.clone(), width: e.width, height: e.h, platform: e.platform }); }, tick(fx, e, dt) { if (!near(fx, e.pos, 40)) return; across(e.dir, _x); fx.E.floor = -1e4; for (let n = every(e, dt, 9 * e.width * fx.q * e.rate * e.lod); n > 0; n--) { const j = ri(0, 5), x = (((j * 0.618 + e.seed) % 1) - 0.5) * e.width; _w.copy(e.pos).addScaledVector(_x, x + rr(-0.05, 0.05)).addScaledVector(e.dir, 0.08); _w.y -= rnd() * e.h * 0.5; fx.puffs.axis(puff(fx, T.bead, _w, _d.set(0, -2, 0), rr(1.4, 2.6)), 0, 1, 0); if (rnd() < 0.35) { _w.y = e.pos.y - e.h + 0.04; burst(fx, T.drops, 1, _w, UP, 0.8, 0.8, 2, 0.4); } } }, end(fx, e) { e.wet?.stop(); e.wet = null; } },
  /** Frost creeps over a thing in a cutscene: the pot, the cup, the cloth. pos, normal; radius 0.5; seconds 3 to cover it. It stays until stopped, then goes in half a second. */
  frost_creep: { setup(fx, e) { const g = isFinite(e.life) ? e.life : 3; e.life = Infinity; e.radius ??= 0.5 * e.k; own(e, fx.frost.lay(24, e.pos, { P: e.platform, n: e.dir, r: e.radius, life: 600, grow: g, out: 0.5, ice: false, lift: 0.006 })); e.grown = g; }, tick(fx, e, dt) { if (e.node && e.mark?.on && e.mark.id === e.markId) { e.mark.c.copy(e.pos).addScaledVector(e.dir, 0.006); if (e.mark.P) e.mark.P.toLocal(e.mark.c, e.mark.lc); } if (e.t < e.grown && rnd() < dt * 26 * fx.q) { const u = Math.min(1, e.t / e.grown) * e.radius; disc(e.dir, _x); _w.copy(e.pos).addScaledVector(_x, u * rr(0.7, 1)).addScaledVector(e.dir, 0.01); sparks(fx, K.diamond, 1, _w, e.dir, 1, 0.05, 0.3, 0.8); if (rnd() < 0.25) puff(fx, T.rimePuff, _w, _d.copy(e.dir).multiplyScalar(0.15), 0.22 * Math.min(2, e.radius / 0.5)); } }, end(fx, e) { drop(fx, e, 0.5); } },
  /** The main stop valve is turned: rime cracks off the wheel, then it weeps. pos/node: the wheel, normal: towards the player; radius 0.8; seconds 6. */
  valve_wheel: { setup(fx, e) { brief(e, 6); e.radius ??= 0.8 * e.k; e.pawl = 0; flakes(fx, e.pos, 10, 1.3 * e.k, e.radius * 0.8, e.dir); }, tick(fx, e, dt) { const u = e.t / e.life; across(Math.abs(e.dir.y) > 0.7 ? FWD : e.dir, _x); if ((e.pawl -= dt) <= 0) { e.pawl = 0.34; const a = rnd() * 6.283; _w.copy(e.pos).addScaledVector(_x, Math.cos(a) * e.radius).addScaledVector(UP, Math.sin(a) * e.radius); _p.copy(_w); if (u < 0.6) { flakes(fx, _p, 4 * (1 - u), 0.9 * e.k, 0.12, e.dir); if (rnd() < 0.5) shards(fx, 1, _p, e.dir, 0.8, 0.5, 1.6, 0.2, 0.5, e.platform, 'ice', 3); } sparks(fx, K.flange, 3, _p, e.dir, 1.2, 0.8, 3.4, 0.9); } for (let n = every(e, dt, 22 * u * fx.q); n > 0; n--) { _w.copy(e.pos).addScaledVector(_x, rr(-1, 1) * e.radius); _w.y += rr(-1, 0.2) * e.radius; fx.puffs.axis(puff(fx, T.bead, _w, _d.set(0, -0.8, 0), rr(1, 1.8)), 0, 1, 0); } } },
});
const _s0 = new Vector3();
/** The way an edge runs: `along`, or level and across dir. */ const edgeOf = (e) => { if (e.along) _x.copy(e.along); else if (Math.abs(e.dir.y) < 0.9) across(e.dir, _x); else _x.set(1, 0, 0); };
/** How far a load of salt has come: its head at y1, its tail at y0. */
function pour(e) { const H = e.pos.y - e.to.y, u = Math.min(1, e.t / e.fall), v = Math.max(0, e.t - 0.26) / (e.fall + 0.04); e.y1 = e.pos.y - H * u * u; e.y0 = Math.max(e.to.y, e.pos.y - H * Math.min(1, v * v)); }
/** A length of what a body has cut into the ice, a to b, if that is ice there. */
export function score(fx, a, b, width, life = 9, alpha = 0.9) { const I = fx.ctx.physics.ice; if (I?.any && I.footing(b) !== 'ice') return false; _d.subVectors(b, a); const L = _d.length(); if (L < 0.05) return false; _d.multiplyScalar(1 / L); _q.lerpVectors(a, b, 0.5); fx.env(_w.copy(b).setY(b.y + 0.1), null); fx.frost.lay(25, _q, { P: fx.E.ground, dir: _d, hw: width > 0 ? width / 2 + 0.14 : 0.16, hl: L / 2 + 0.03, life: life * rr(0.85, 1.1), out: 2.5, alpha, d: width > 0 ? width / 2 / (width / 2 + 0.14) : 0, lift: 0.015 }); return true; }

/** Pieces of ice that stand: the collar of whoever is held. Between debris.begin() and debris.end(). */
export function collars(fx) { for (const e of fx.list) { if (!e.on || (e.name !== 'ice_hold' && e.name !== 'seal_hold')) continue; if (!near(fx, e.pos, 60)) continue; const g = Math.min(1, e.t / 0.18), n = Math.round(7 + 2 * e.k), mine = near(fx, e.pos, 2.2); for (let i = 0; i < n; i++) { const h = (i * 0.618 + e.seed) % 1, a = ((i + h * 0.5) / n) * 6.283, r = e.radius * (0.85 + 0.35 * h); _v.set(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45).normalize(); _w.set(e.pos.x + Math.cos(a) * r, e.pos.y + e.h * 0.32 * g * (0.6 + h), e.pos.z + Math.sin(a) * r); fx.debris.put('ice', _w, _v, (mine ? 0.75 : 1) * e.k * (1.25 + 1.3 * h) * g, h * 9); } } }
/** Loads on their way down, the threads of a lance. Between lines.begin() and lines.end(). */
export function drawFrost(fx, L, tele) {
  for (const e of fx.list) {
    if (!e.on) continue; if (e.name === 'salt_column') { pour(e); const len = e.y0 - e.y1; if (len > 0.2) { /* the real hazards draw what falls (convoy/ice/salt.js): two bodies of it at once are flat streaks over lumps */ const own = fx.ctx.game?.using?.convoy !== 'real'; const w = 0.72 * Math.min(1.15, 0.55 + e.radius * 0.2); if (own) L.add(LINE.salt, e.to.x, e.y0 + 0.7, e.to.z, e.to.x, e.y1 - 0.5, e.to.z, w * 0.8, w * 1.25, 0.88, 1, 1, e.seed, 1, 0, 0.25); fx.columns._cast(tele, e.to.x, e.to.z, e.to.y, e.y0, e.y1, 0.8, 0.5, e.seed); } }
    else if (e.name === 'spray_fan') { const f = Math.min(1, e.t / 0.12) * Math.min(1, (e.life - e.t) / 0.25), n = 7; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * 2 * e.spread, c = Math.cos(a), s = Math.sin(a), l = e.len * (0.86 + 0.14 * ((i * 0.618) % 1)); _p.copy(e.pos); _q.set(e.pos.x + (e.dir.x * c - e.dir.z * s) * l, e.pos.y + e.dir.y * l - 0.55, e.pos.z + (e.dir.x * s + e.dir.z * c) * l); const dark = i % 2; L.add(LINE.gas, _p.x, _p.y, _p.z, _q.x, _q.y, _q.z, 0.07, (Math.tan(e.spread) * e.len / n) * 1.5, dark ? 0.9 : 1.5, 0.9, (dark ? 0.42 : 0.6) * f, e.seed + i * 2.7, 0.2 + e.t * 5, 0, 0.3); } }
  }
}
export { down, drop, own, went };
