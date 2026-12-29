// Part seven: sealing wax, the Underwriter's own. Hot it is crimson and thin as oil, then a dull red, then it skins over and lies there wet and dark.
// What keeps it apart: slag is orange and has a crust, blood does not glow, the robots' eyes are red-orange. Wax leans to magenta, has an edge one can see the thickness of, and shines.
// Recipes as in effects.js, and WaxMarks: puddles and stamps on a floor (telegraph types 10 and 11, no draw call of their own).
import { Vector3 } from 'three';
import { cone, floorUnder, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, K, LOOP, T, burst, flash, glow, puff, sparks } from './effects.js';
import { clods, jets, plates } from './town.js';
import { dropLight, keepLight } from './foundry.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _x = new Vector3(), _col = [0, 0, 0];
/** #d4145a, brightest channel 1. As a tint for glows and lights; the shaders know the ratio (`wax`) and keep its heart pink. */
export const WAX = [1, 0.012, 0.155];
const LIGHT = [1, 0.05, 0.2], PINK = [1, 0.2, 0.4], BODY = [0.3, 0.005, 0.03], GLASS = [1.0, 0.35, 0.5], ENAMEL = [[0.62, 0.63, 0.64], [0.12, 0.12, 0.13], [0.36, 0.02, 0.06]];
export const WAX_TRAIL = { life: 0.5, step: 0.35, w0: 0.02, w1: 0.13, alpha: 0.4, hot: 0, color: [0.34, 0.09, 0.13] };

Object.assign(T, {
  waxBurst: { sheet: S.glow, cell: C.burst, cells: 4, size: 0.4, grow: 1.25, life: [0.06, 0.12], alpha: 0, tint: WAX, emit: 9, drag: 0, wind: 0, floor: false, soft: 0.05, out: 0.2, ride: 1, pop: 0.2 },
  waxJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.2, 0.34], grow: [1.7, 2.3], ease: 2.8, life: [0.24, 0.46], alpha: 0.95, out: 0.35, tint: BODY, emit: 2.6, drag: 2, rise: -11, wind: 0.1, mode: 1, aspect: 1.35, floor: false, soft: 0.2 },
  waxDrop: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.09, 0.17], grow: [1.4, 1.9], life: [0.3, 0.6], alpha: 0.95, out: 0.5, tint: BODY, emit: 3.2, drag: 1, rise: -13, wind: 0.1, floor: false, soft: 0.15 },
  /** It smokes a little where it lands. */
  waxSmoke: { sheet: S.smoke, size: [0.14, 0.24], grow: [3, 4.4], life: [0.7, 1.4], alpha: 0.26, in: 0.1, out: 0.25, outPow: 1.4, tint: [0.44, 0.3, 0.33], vary: 0.1, drag: 2.4, rise: 1.1, wind: 0.8, turb: 1.2, erode: 0.8, spin: 0.7, soft: 0.8, frame0: [8, 18], frames: 42, floor: false },
});
/** Threads of it: they do not bounce, they stick. */
K.wax = { life: [0.2, 0.5], color: [8, 0.12, 1.25], power: [0.5, 1.4], width: 0.013, drag: 1.4, gravity: 13, bounce: 0.05 };

const flat = (fx, p, n, size, emit, life) => { const o = glow(fx, T.ring, p, size, emit, life, WAX); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, n.x, n.y, n.z); } };
/** A crown of it round a point, r metres out. */
const crown = (fx, p, n, r, v, k) => { for (let i = 0, m = fx.count(n); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _v.set(Math.cos(a), rr(0.5, 1.1), Math.sin(a)).normalize(); _w.copy(p); _w.x += Math.cos(a) * r; _w.z += Math.sin(a) * r; _d.copy(_v).multiplyScalar(v * rr(0.7, 1.2)); fx.puffs.axis(puff(fx, T.waxJet, _w, _d, k * rr(0.8, 1.2)), _v.x, _v.y, _v.z); } };

Object.assign(FX, {
  muzzle_blister: (fx, s) => { const k = s.k; flash(fx, s.pos, s.d, { size: 0.3 * k, len: 0.7 * k, color: WAX, emit: 18, jets: 3, smoke: 0, spark: 8, spk: K.wax, light: 70, lightR: 11 }); burst(fx, T.waxSmoke, 2, s.pos, s.d, 0.3, 1, 3.5, 1.1 * k); },
  /** One gob on its way, for whoever wants to see it without a projectile. dir, length 14. */
  wax_slug: (fx, s) => { _p.copy(s.pos).addScaledVector(s.d, s.o?.length ?? 14); fx.lines.tracer(s.pos, _p, { speed: 26, tail: 1.3, width: 0.09, color: [9, 0.11, 1.4] }); },
  /** Where a gob ends. */
  wax_splat: (fx, s) => { const k = s.k; glow(fx, T.waxBurst, s.pos, 0.42 * k, 7, 0.1, WAX); burst(fx, T.waxDrop, 5, s.pos, s.n, 0.8, 1.5, 5, k); jets(fx, T.waxJet, 2, s.pos, s.n, 0.5, 1.5, 3.5, 0.7 * k); sparks(fx, K.wax, 6, s.pos, s.n, 1, 1.5, 6, k); if (rnd() < 0.5) burst(fx, T.waxSmoke, 1, s.pos, UP, 0.4, 0.3, 0.9, 0.9 * k); if (rnd() < 0.4) fx.light(s.pos, { color: LIGHT, peak: 14 * k, radius: 5, life: 0.16 }); if (s.n.y > 0.7 && s.stamp !== false) fx.wax.add(10, s.pos, s.platform ?? fx.E.ground, rr(0.2, 0.34) * k, { hot: 0.25, life: 9, grow: 0.12 }); },
  /**
   * The seal comes down: a ring of hot wax squeezed out from under it, with the company's scales in it. pos on the floor; radius 2.4; time: how long it burns whoever steps in it (3 s): that is how long it glows. Then it skins over and lies.
   */
  wax_stamp: (fx, s) => {
    const now = fx.uniforms.uTime.value, F = (fx.stamps ??= { t: -9, n: 0 }); if (now < F.t) { F.t = now; F.n = 0; } F.n = Math.max(0, F.n - (now - F.t) * 5) + 1; F.t = now; const few = Math.min(1, 2.5 / F.n); /* a whole ring of them at once shares what two or three would throw up */ const r = s.o?.radius ?? 2.4 * s.k, hot = s.o?.time ?? s.o?.seconds ?? 3, p = _q.copy(s.pos).clone(); p.y += 0.06; fx.wax.add(11, s.pos, s.platform ?? fx.E.ground, r / 0.93, { hot, life: hot + 11, grow: 0.09 }); crown(fx, p, 16 * few, r * 0.86, 5.2, 0.9 + 0.16 * r); burst(fx, T.waxDrop, 14 * few, p, UP, 0.95, 3, 7.5, 1.3, r * 0.8); sparks(fx, K.wax, 34 * few, p, UP, 1.1, 3, 10, 1.3); burst(fx, T.waxSmoke, 6 * few, p, UP, 0.9, 0.5, 1.8, 2 * s.k, r * 0.7);
    if (rnd() < few * 1.4) { flat(fx, p, UP, r * 0.3, 1.1, 0.22); glow(fx, T.glow, p, r * 1.2, 0.7, 0.14, WAX); } fx.light(_w.copy(p).setY(p.y + 1), { color: LIGHT, peak: 26, radius: r * 3 + 3, life: 0.4 }); fx.ctx.cameraRig.shake(0.4, { pos: p, radius: 22 });
    fx.start('wax_simmer', { pos: s.pos, platform: s.platform ?? fx.E.ground, radius: r, life: hot, rate: 0.25 + 0.75 * few });
  },
  /** A puddle. radius 1, time: how long it is hot (1.2), life: until it is gone (12). Asked for where a stamp has just come down it only says how long that one stays hot. */
  wax_pool: (fx, s) => { const hot = s.o?.time ?? s.o?.seconds, st = fx.wax.list.find((q) => q.on && q.type === 11 && q.t < 0.3 && q.c.distanceToSquared(s.pos) < 0.5); if (st) { if (hot !== undefined) { st.hot = hot; st.life = hot + 11; for (const e of fx.list) if (e.on && e.name === 'wax_simmer' && e.pos.distanceToSquared(s.pos) < 0.5) e.life = hot; } return; } const r = s.o?.radius ?? s.k; fx.wax.add(10, s.pos, s.platform ?? fx.E.ground, r / 0.75, { hot: s.o?.time ?? s.o?.seconds ?? 1.2, life: s.o?.life ?? 12, grow: 0.5 }); burst(fx, T.waxSmoke, 2, s.pos, UP, 0.8, 0.3, 0.9, 1.3, r * 0.5); },
  /** One drop lets go at pos and falls to whatever is under it. */
  wax_drip: (fx, s) => {
    const k = s.k, P = s.platform, p = s.pos.clone(), f = floorUnder(fx.ctx.physics, p, 30), t = f.open ? 0 : Math.sqrt((2 * Math.max(0, p.y - f.y)) / 13), y = f.y, G = f.platform; glow(fx, T.core, p, 0.13 * k, 9, 0.25, PINK); const o = puff(fx, T.waxDrop, p, _d.set(0, 0, 0), 1.1 * k); if (o >= 0) { const d = fx.puffs.d; d[o + O.LIFE] = Math.max(0.3, t); d[o + O.S1] = d[o + O.S0]; }
    if (!f.open) { p.y = y + 0.03; fx.later(Math.max(0.02, t), () => { fx.env(p, P); burst(fx, T.waxDrop, 4, p, UP, 0.9, 0.8, 2.6, 0.7 * k); fx.wax.add(10, p, G ?? P, 0.2 * k, { hot: 0.5, life: 14, grow: 0.15 }); }); }
  },
  /** One of the crimson lamps goes out. */
  lamp_wax_die: (fx, s) => { const k = s.k; glow(fx, T.core, s.pos, 0.5 * k, 18, 0.09, PINK); glow(fx, T.waxBurst, s.pos, k, 9, 0.13, WAX); glow(fx, T.glow, s.pos, 1.6 * k, 1.8, 0.3, WAX); sparks(fx, K.wax, 12, s.pos, DOWN, 1.4, 1, 5, 1.1 * k); sparks(fx, K.metal, 5, s.pos, s.n, 1, 2, 7, k); clods(fx, 3, s.pos, DOWN, 1.3, 0.5, 2.5, 0.35, 0.8, s.platform, GLASS, 5); burst(fx, T.smokePuff, 2, s.pos, UP, 0.6, 0.3, 1, 1.1 * k); fx.light(s.pos, { color: LIGHT, peak: 30 * k, radius: 10, life: 0.3 }); },
  /** A gun blister is torn out of the hull: glass, enamel, what wax it had left. normal: away from the hull. */
  blister_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, n = s.n.clone(); glow(fx, T.core, p, 1.3 * k, 28, 0.08, PINK); glow(fx, T.waxBurst, p, 2.4 * k, 9, 0.16, WAX); glow(fx, T.glow, p, 3.4 * k, 1.5, 0.22, WAX); sparks(fx, K.flange, 46, p, n, 1.2, 4, 15, 1.4 * k); sparks(fx, K.wax, 34, p, n, 1.2, 3, 12, 1.5 * k); sparks(fx, K.glassy, 26, p, n, 1.2, 4, 12, 1.3 * k);
    plates(fx, 8, p, n, 4, 11, 0.4, 1.1, P, ENAMEL); clods(fx, 8, p, n, 1, 3, 9, 0.5, 1.3, P, GLASS, 5); burst(fx, T.waxDrop, 12, p, n, 1, 3, 9, 1.8 * k, 0.4); burst(fx, T.fireSmoke, 5, p, n, 1, 1, 4, 2 * k, 0.3); fx.light(p, { color: LIGHT, peak: 260 * k, radius: 24, life: 0.4 }); fx.ctx.cameraRig.shake(0.4 * k, { pos: p, radius: 45 });
    for (let i = 1; i < 6; i++) fx.later(i * rr(0.14, 0.24), () => { fx.env(p, P); sparks(fx, K.flange, 9, p, n, 1.1, 2, 8, 1.2); if (i % 2) { burst(fx, T.waxDrop, 3, p, DOWN, 0.5, 0.5, 2, 1.4 * k); glow(fx, T.waxBurst, p, 0.8 * k, 7, 0.07, WAX); } });
  },
});
Object.assign(LOOP, {
  /** Over a stamp while it is hot: it blisters, and smokes. */
  wax_simmer: { tick(fx, e, dt) { const r = e.radius ?? 2.4, u = isFinite(e.life) ? 1 - e.t / e.life : 1; e.acc += dt * 9 * r * fx.q * u * e.rate; while (e.acc > 1) { e.acc -= 1; cone(UP, 1, _v); _w.copy(e.pos); _w.x += _v.x * r * 0.85; _w.z += _v.z * r * 0.85; _w.y += 0.05; if (rnd() < 0.3) puff(fx, T.waxSmoke, _w, _d.set(0, rr(0.3, 0.9), 0), rr(0.8, 1.4)); else puff(fx, T.waxDrop, _w, _d.set(_v.x, rr(1.2, 2.6), _v.z), rr(0.35, 0.7)); } keepLight(fx, e, _p.copy(e.pos).setY(e.pos.y + 0.7), LIGHT, 3 + 7 * u, 4 + r * 1.6, 0.35); }, end(fx, e) { dropLight(fx, e, 0.5); } },
  /** The lantern, or the seal under it, is open: shoot now. Crimson light spills out of it, wax runs. dir: out of the opening; radius 1. Ends after 5 s unless told how long: nobody may think it open when it is not. */
  lantern_open: {
    setup(fx, e) { if (!isFinite(e.life)) e.life = 5; },
    tick(fx, e, dt) { const k = e.k, r = e.radius ?? 1, g = Math.min(1, e.t / 0.25) * e.rate, beat = 0.88 + 0.12 * Math.sin(e.t * 9); if (!e.aimed) e.dir.copy(DOWN); e.acc += dt * 13 * fx.q; while (e.acc > 1) { e.acc -= 1; cone(e.dir, 0.9, _v); _w.copy(e.pos).addScaledVector(_v, r * 0.7); _d.copy(_v).multiplyScalar(rr(0.6, 2.4)); if (rnd() < 0.6) sparks(fx, K.wax, 1, _w, _v, 0.4, 1, 4, k); else puff(fx, rnd() < 0.6 ? T.waxDrop : T.waxSmoke, _w, _d, 0.8 * k); } _w.copy(e.pos).addScaledVector(e.dir, r * 0.5); fx.dot(_w, 1.5 * r * k, 0.75 * g * beat, WAX); fx.dot(_w, 0.42 * r * k, 7 * g * beat, PINK); keepLight(fx, e, _p.copy(e.pos).addScaledVector(e.dir, r + 0.9), LIGHT, 60 * g * k, 15, 0.12); },
    end(fx, e) { dropLight(fx, e, 0.3); } },
});

/** Wax that lies. heat falls to a glow at the end of `hot` and is gone a second or two later; the rest is a dark wet shape until `life`. */
export class WaxMarks {
  constructor(fx) { this.fx = fx; this.list = Array.from({ length: 64 }, () => ({ on: false, type: 10, P: null, c: new Vector3(), lc: new Vector3(), y: new Vector3(), ly: new Vector3(), r: 1, t: 0, hot: 1, life: 1, grow: 0.3, seed: 0 })); }
  get live() { let n = 0; for (const s of this.list) if (s.on) n++; return n; }
  clear() { for (const s of this.list) { s.on = false; s.P = null; } }
  add(type, p, P, r, { hot = 1, life = 12, grow = 0.3 } = {}) {
    if (P && !P.enabled) return null; for (const q of this.list) if (q.on && q.type === type && q.t < 0.3 && q.c.distanceToSquared(p) < Math.min(0.5, r * r * 0.25)) { q.r = Math.max(q.r, r); q.hot = Math.max(q.hot, hot); return q; } /* its owner and an event both ask */
    let s = this.list[0], most = -9; for (const q of this.list) { const v = !q.on ? 9 : q.t / q.life - (q.type === 11 && q.t < q.hot ? 5 : 0) /* what burns has to be seen */; if (v > most) { most = v; s = q; } } const a = rnd() * 6.283; s.on = true; s.type = type; s.P = P ?? null; s.r = r; s.t = 0; s.hot = hot; s.life = Math.max(life, hot + 1.6); s.grow = grow; s.seed = rnd() * 9; s.c.copy(p); s.c.y += 0.02 + rnd() * 0.012; s.y.set(Math.sin(a), 0, Math.cos(a)); if (P) { P.toLocal(s.c, s.lc); P.dirToLocal(s.y, s.ly); } return s;
  }
  heat(s) { return s.t < s.hot ? 1 - 0.22 * (s.t / s.hot) : 0.78 * Math.exp(-(s.t - s.hot) * 1.5); }
  update(dt) { for (const s of this.list) if (s.on && ((s.t += dt) > s.life || (s.P && !s.P.enabled))) s.on = false; }
  draw(tele) { for (const s of this.list) { if (!s.on) continue; if (s.P) { s.P.toWorld(s.lc, s.c); s.P.dirToWorld(s.ly, s.y); } _x.set(s.y.z, 0, -s.y.x); const g = Math.min(1, s.t / s.grow), r = s.r * (0.4 + 0.6 * (1 - (1 - g) * (1 - g))); _col[0] = Math.min(1, (s.life - s.t) / 1.6); _col[1] = s.seed; _col[2] = this.heat(s); tele.add(s.type, s.c, _x, s.y, r, r, _col, 0); } }
}
export { ENAMEL, PINK, LIGHT as WAX_LIGHT };
