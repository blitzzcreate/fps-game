// The Paymaster's effects: ink-blue slugs and flashes, the ring of a stamp, what breaks off it, its lamps, and the scrip that slides out of the dead vault.
// Ink blue is Head Office's and nothing else. In noon light on white plaster added light is only white, so everything blue here also covers what is behind it (Puffs.ink, `ink` in LINE_FRAG).
import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { cone, floorUnder, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, glow, puff, sparks, tongue } from './effects.js';
import { DECAL } from './marks.js';
import { clods, jets, plates, skirt } from './town.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _x = new Vector3(), _z = new Vector3(), _col = [0, 0, 0];
/** As a tint for glows, for lights and as a line colour (HDR). */
export const INK = [0.05, 0.15, 1], INK_LIGHT = [0.12, 0.26, 1], INK_LINE = [0.9, 2.8, 19];
const BRASS = [1, 0.66, 0.24], VAULT = [[0.1, 0.13, 0.16], [0.74, 0.68, 0.55], [0.16, 0.16, 0.17]], GLASS = [0.35, 0.55, 1.1];
Object.assign(T, {
  inkBurst: { sheet: S.glow, cell: C.burst, cells: 4, size: 0.4, grow: 1.25, life: [0.05, 0.1], alpha: 0.7, tint: INK, emit: 9, drag: 0, wind: 0, floor: false, soft: 0.05, out: 0.2, ride: 1, pop: 0.2 },
  /** Oil and grease out of a joint under pressure. */
  grease: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.3, 0.5], grow: [1.9, 2.5], ease: 2.6, life: [0.3, 0.6], alpha: 0.95, out: 0.4, tint: [0.05, 0.042, 0.032], drag: 2, rise: -11, wind: 0.1, mode: 1, aspect: 1.6, floor: false, soft: 0.2 },
});
Object.assign(K, {
  ink: { life: [0.14, 0.42], color: [1.4, 4, 22], power: [0.5, 1.5], width: 0.012, drag: 1.8, gravity: 11, bounce: 0.4 },
  /** Bits of token: they fly like metal, not like fire. */
  brass: { life: [0.35, 0.9], color: [9, 6.4, 2.6], power: [0.5, 1.3], width: 0.014, drag: 0.6, gravity: 17, bounce: 0.5 },
});
const ring = (fx, p, n, size, emit, life) => { const o = glow(fx, T.ring, p, size, emit, life, INK); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, n.x, n.y, n.z); } };
const tokens = (fx, n, p, dir, spread, v0, v1, platform, life = 8) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); fx.debris.spawn('token', p, _d, { platform, size: rr(0.8, 1.05), spin: 24, life: life * rr(0.7, 1.2) }); } };

Object.assign(FX, {
  /** A coin gun, or the pay hatch, about 13 to 27 times a second: few sprites, all short. */
  muzzle_coin: (fx, s) => {
    const k = s.k; if (!s.o?.dir && !s.o?.normal) { if (s.o?.node) s.d.set(0, 0, -1).transformDirection(s.o.node.matrixWorld); else s.d.set(0, 0, -1); } /* muzzles look along their -Z */ glow(fx, T.star, s.pos, 0.42 * k * rr(0.85, 1.2), 9, 0.045, INK); tongue(fx, T.tongue, s.pos, s.d, 0.2 * k, 1.05 * k * rr(0.8, 1.2), 12, 0.045, INK); glow(fx, T.core, s.pos, 0.2 * k, 14, 0.035, [0.5, 0.68, 1]); if (rnd() < 0.6) sparks(fx, K.brass, 2, s.pos, s.d, 0.35, 4, 13, 0.8 * k); if (rnd() < 0.35) burst(fx, T.smokeThin, 1, s.pos, s.d, 0.2, 1, 3, 1.8 * k);
    if (rnd() < 0.5) fx.light(s.pos, { color: INK_LIGHT, peak: 55 * k, radius: 10, life: 0.07 });
  },
  /** Where a slug ends: a blot of blue, brass bits, now and then the token itself. */
  impact_slug: (fx, s) => { const k = s.k; glow(fx, T.inkBurst, s.pos, 0.42 * k, 8, 0.09, INK); sparks(fx, K.ink, 7, s.pos, s.n, 0.8, 2, 9, 0.9 * k); sparks(fx, K.brass, 4, s.pos, s.n, 0.7, 2, 8, 0.9 * k); if (rnd() < 0.3) tokens(fx, 1, s.pos, s.n, 0.6, 1.5, 4, s.platform, 5); },
  /** One seal breaks: its plate tears off, rivets fly, blue light leaks out and the pressure of the vault behind it. dir: outwards. */
  seal_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, n = s.n.clone(); glow(fx, T.core, p, 1.3 * k, 26, 0.07, [0.6, 0.75, 1]); glow(fx, T.inkBurst, p, 2.3 * k, 10, 0.16, INK); ring(fx, p, n, 0.5 * k, 9, 0.3); sparks(fx, K.ink, 40, p, n, 1.1, 4, 15, 1.5 * k); sparks(fx, K.flange, 40, p, n, 1.1, 4, 14, 1.3 * k); sparks(fx, K.brass, 22, p, n, 0.9, 4, 12, 1.4 * k);
    plates(fx, 7, p, n, 4, 10, 0.4, 0.95, P, VAULT); tokens(fx, 14, p, n, 0.7, 3, 8, P); jets(fx, T.limeJet, 5, p, n, 0.5, 5, 10, 2.8 * k, 0.3); burst(fx, T.billow, 7, p, n, 0.7, 3, 8, 1.1 * k, 0.4); burst(fx, T.smokePuff, 4, p, n, 1, 1, 4, 3 * k); fx.light(p, { color: INK_LIGHT, peak: 110 * k, radius: 13, life: 0.24 }); fx.ctx.cameraRig.shake(0.5 * k, { pos: p, radius: 34 });
    for (let i = 1; i < 7; i++) fx.later(i * rr(0.1, 0.2), () => { fx.env(p, P); sparks(fx, K.ink, 7, p, n, 1, 2, 7); glow(fx, T.inkBurst, p, 0.7 * k, 7, 0.07, INK); if (i % 2) burst(fx, T.billow, 1, p, n, 0.4, 3, 6, 0.8 * k); });
  },
  /** A knee housing goes: the cap in pieces, grease under pressure, the joint grinds. */
  knee_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; glow(fx, T.core, p, 0.9 * k, 30, 0.07, HOT); glow(fx, T.rays, p, 2 * k, 11, 0.09, HOT); glow(fx, T.inkBurst, p, 1.1 * k, 9, 0.13, INK); sparks(fx, K.flange, 46, p, UP, 1.6, 4, 14, 1.3 * k); sparks(fx, K.chip, 9, p, UP, 1.4, 3, 8, 1.3 * k); sparks(fx, K.ink, 14, p, UP, 1.6, 3, 10, 1.2 * k);
    jets(fx, T.grease, 7, p, UP, 1.3, 3, 8, k, 0.2); burst(fx, T.oil, 8, p, UP, 1.3, 3, 8, 2.4 * k); plates(fx, 6, p, UP, 3, 8, 0.3, 0.7, P, VAULT); burst(fx, T.billow, 4, p, UP, 1.2, 1.5, 4.5, 0.75 * k); burst(fx, T.smokePuff, 4, p, UP, 1, 1, 3, 2.4 * k); fx.light(p, { color: [1, 0.7, 0.42], peak: 170 * k, radius: 14, life: 0.2 }); fx.ctx.cameraRig.shake(0.35 * k, { pos: p, radius: 26 });
    if (fx.E.floor > -1e3) fx.decals.add(DECAL.soot, 2, _w.set(p.x, fx.E.floor, p.z), UP, 1.9 * k, fx.E.ground, { alpha: 0.75, life: 60 }); for (let i = 1; i < 5; i++) fx.later(i * rr(0.12, 0.2), () => { fx.env(p, P); sparks(fx, K.flange, 7, p, DOWN, 1.2, 1, 6); jets(fx, T.grease, 1, p, UP, 1.4, 2, 5, 0.6 * k); });
  },
  /** One lamp of the ring goes out: it flares, the blue glass falls, a wisp. */
  lamp_blue_die: (fx, s) => { const k = s.k; glow(fx, T.core, s.pos, 0.5 * k, 20, 0.09, [0.45, 0.62, 1]); glow(fx, T.inkBurst, s.pos, 1 * k, 9, 0.13, INK); glow(fx, T.glow, s.pos, 1.5 * k, 1.8, 0.26, INK); sparks(fx, K.ink, 14, s.pos, DOWN, 1.4, 1, 5, 1.1 * k); sparks(fx, K.metal, 5, s.pos, s.n, 1, 2, 7, k); clods(fx, 3, s.pos, DOWN, 1.3, 0.5, 2.5, 0.35, 0.8, s.platform, GLASS, 5); burst(fx, T.smokePuff, 2, s.pos, UP, 0.6, 0.3, 1, 1.1 * k); fx.light(s.pos, { color: INK_LIGHT, peak: 26 * k, radius: 9, life: 0.24 }); },
});

Object.assign(LOOP, {
  /** The ring of a stamp: runs out over the ground from `from` 1.6 m to `radius` 17 at `speed` 11 m/s. What has to be jumped is the blue line; dust stands up behind it. */
  stomp_ring: {
    setup(fx, e) { const R = e.radius ?? 17 * e.k; e.R = R; e.v = e.speed ?? 11; e.r0 = 1.6; e.life = Math.min(e.life, (R - e.r0) / e.v + 0.05); e.made = e.r0; const p = _p.copy(e.pos).setY(e.pos.y + 0.03).clone(); skirt(fx, T.lime, p, 12, 0.9, 6, 2.6); burst(fx, T.limeBits, 6, p, UP, 0.7, 3, 7, 1.4, 0.6); clods(fx, 5, p, UP, 0.8, 2, 5, 0.6, 1.4, e.platform, [1, 0.96, 0.9], 5); },
    tick(fx, e, dt) {
      const r = e.r0 + e.v * e.t; if (r > e.R) return; const fade = 1 - Math.max(0, r / e.R - 0.6) * 1.3; while (e.made < r) { e.made += 0.85; const n = fx.count(Math.min(11, 4 + e.made * 0.8)), a0 = rnd() * 6.283; for (let i = 0; i < n; i++) { const a = a0 + ((i + rnd() * 0.7) / n) * 6.283, ca = Math.cos(a), sa = Math.sin(a); _w.set(e.pos.x + ca * e.made, e.pos.y + 0.1, e.pos.z + sa * e.made); _d.set(ca * e.v * 0.35, rr(0.7, 1.9), sa * e.v * 0.35); puff(fx, T.paveDust, _w, _d, rr(1.8, 2.7) * (0.6 + 0.4 * fade)); } }
    } },
  /**
   * The vault lets go of its scrip: tokens pour out of the mouth at pos, slide over the paving along dir on their own heap, some run ahead on their edges, wobble and fall over. Runs for `life` (4 s); the tokens
   * stay until the stage changes.
   */
  coin_spill: {
    setup(fx, e) { if (!isFinite(e.life)) e.life = 4; fx.coins.open(e); },
    tick(fx, e, dt) {
      const u = e.t / e.life; fx.coins.pour(e, dt); if (rnd() < dt * 9 * (1 - 0.6 * u)) { _x.set(-e.dir.z, 0, e.dir.x); _w.copy(e.pos).addScaledVector(_x, rr(-1, 1) * e.k); _d.copy(e.dir).multiplyScalar(rr(0.5, 2)); puff(fx, T.lime, _w, _d, rr(1.5, 2.4)); } if (rnd() < dt * 20) { _w.copy(e.pos); _w.y += rr(-0.3, 0.2); sparks(fx, K.brass, 1, _w, e.dir, 0.6, 1, 4, 1); }
    } },
});

/** Scrip on the ground: one instanced mesh. A token costs something only while it moves. */
const N = 420, FALL = 0.42, BIG = 1.15;
export class Coins {
  constructor(fx, geometry, material) {
    this.fx = fx; const m = (this.mesh = new InstancedMesh(geometry.clone(), material, N)); m.name = 'fx_scrip'; m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.visible = false; this.n = 0; this.moving = 0; this.shine = 0; this.acc = 0;
    /** a: heading, d: how far it goes, T: how long that takes, roll: on its edge, bend: how its path curves, y0: height it falls from, rest: what lies under it. */
    this.c = Array.from({ length: N }, () => ({ t: 0, x: 0, z: 0, y0: 0, floor: 0, a: 0, d: 0, T: 1, roll: false, bend: 0, spin: 0, tx: 0, tz: 0, up: 0, rest: 0, px: 0, py: 0, pz: 0, done: true, P: null })); this._m = new Matrix4(); this._q = new Quaternion(); this._r = new Quaternion(); this._s = new Vector3();
  }
  clear() { this.n = this.moving = 0; this.mesh.count = 0; this.mesh.visible = false; this.shine = 0; }
  open(e) { e.sent = 0; e.floorY = e.floor > -1e3 ? e.floor : e.pos.y - 0.6; const h = floorUnder(this.fx.ctx.physics, _p.copy(e.pos).addScaledVector(e.dir, 0.4), 6); e.floorY = h.y; this.shine = 30; }
  /** Let go of as many as are due: most in the first half. */
  pour(e, dt) { const want = Math.min(N, Math.floor(N * Math.min(1, e.k) * Math.min(1, e.t / (e.life * 0.92)) ** 0.8)); while (e.sent < want) { e.sent++; if (this.n < N) this._add(e, e.sent / N); } void dt; }
  _add(e, u) {
    const c = this.c[this.n++], roll = rnd() < 0.11, fan = roll ? 0.75 : 1.05; _x.set(-e.dir.z, 0, e.dir.x); const side = rr(-1, 1); c.t = 0; c.done = false; c.P = e.platform; c.x = e.pos.x + _x.x * side * 0.85 * e.k; c.z = e.pos.z + _x.z * side * 0.85 * e.k; c.y0 = Math.max(0.05, e.pos.y - e.floorY) + rr(-0.1, 0.25); c.floor = e.floorY; c.roll = roll;
    c.a = Math.atan2(e.dir.z, e.dir.x) + side * fan * 0.7 + rr(-0.25, 0.25) * fan; const f = Math.sqrt(rnd()); c.d = roll ? rr(4.5, 10) : 0.25 + f * f * (2.2 + 4.4 * u); c.T = roll ? rr(2.6, 4.4) : 1.1 + c.d * 0.42 + rr(0, 0.5); c.bend = roll ? rr(-0.9, 0.9) : rr(-0.12, 0.12); c.spin = rnd() * 6.283; c.up = rnd();
    // the heap: high at the mouth, one token thick at its hem
    c.rest = roll ? 0 : Math.max(0, 1 - c.d / 3.4) ** 1.6 * 0.42 * (0.25 + 0.75 * u) * c.up; const lean = Math.min(0.5, 0.08 + c.rest * 1.3) * (c.rest > 0.012 ? 1 : 0.12); c.tx = rr(-1, 1) * lean; c.tz = rr(-1, 1) * lean;
    const h = this.fx.ctx.physics.raycast?.(_p.set(c.x, c.floor + 0.12, c.z), _d.set(Math.cos(c.a), 0, Math.sin(c.a)), c.d, {}); if (h && h.distance > 0.35 && h.distance < c.d) c.d = Math.max(0.1, h.distance - 0.15);
  }
  update(dt) {
    const m = this.mesh; if (!this.n || dt <= 0) return; let lo = N, hi = -1; this.moving = 0;
    for (let i = 0; i < this.n; i++) {
      const c = this.c[i]; if (c.done) continue; c.t += dt; this.moving++; const u = Math.min(1, c.t / c.T), go = c.roll ? 1 - (1 - u) ** 1.7 : 1 - (1 - u) ** 2.3, r = c.d * go, a = c.a + c.bend * go * go, h = Math.max(0, c.y0 - 8 * c.t * c.t), R = 0.08 * BIG; let y = c.floor + c.rest + 0.011;
      c.px = c.x + (Math.cos(c.a) * 0.5 + Math.cos(a) * 0.5) * r; c.pz = c.z + (Math.sin(c.a) * 0.5 + Math.sin(a) * 0.5) * r;
      if (c.roll) { // stands, runs, slows, wobbles faster and faster, lies
        const left = c.T - c.t, k = Math.min(1, Math.max(0, 1 - left / FALL)), fall = k * k, tip = (1 - fall) * 1.5708 + Math.sin(c.t * 40) * 0.12 * fall * (1 - fall) * 4; this._q.setFromAxisAngle(_z.set(Math.cos(a), 0, Math.sin(a)), c.up < 0.5 ? tip : -tip); this._r.setFromAxisAngle(UP, -r / R - a); this._q.multiply(this._r); y = c.floor + 0.011 + (R - 0.011) * Math.sin(Math.max(0, tip));
      } else { this._q.setFromAxisAngle(_z.set(c.tx * u + (1 - u) * c.tz * 1.5, 1, c.tz * u - (1 - u) * c.tx * 1.5).normalize(), c.spin + go * 5 * (c.up - 0.5)); if (h > 0) { this._r.setFromAxisAngle(_z.set(Math.sin(c.spin), 0, Math.cos(c.spin)), h * 7); this._q.premultiply(this._r); } else { const l = Math.hypot(c.tx, c.tz); if (l > 1e-4) { this._r.setFromAxisAngle(_z.set(c.tx / l, 0, c.tz / l), l); this._q.premultiply(this._r); } } }
      c.py = Math.max(y, c.floor + h); this._s.setScalar(BIG); this._m.compose(_p.set(c.px, c.py, c.pz), this._q, this._s).toArray(m.instanceMatrix.array, i * 16); if (i < lo) lo = i; if (i > hi) hi = i; if (u >= 1 && h <= 0) c.done = true;
    }
    m.count = this.n; m.visible = true; if (hi >= 0) { /* added up until three has sent them: several ticks may pass between two pictures */ if (m.instanceMatrix.updateRanges.length > 60) { m.instanceMatrix.clearUpdateRanges(); lo = 0; hi = this.n - 1; } m.instanceMatrix.addUpdateRange(lo * 16, (hi - lo + 1) * 16); m.instanceMatrix.needsUpdate = true; }
    // the sun on it: a wink here and there, long after it has come to rest
    this.shine -= dt; const cam = this.fx.ctx.camera.position; if (this.shine < 0 && this.moving === 0 && rnd() > 0.15) return; this.acc += dt * (4 + Math.min(14, this.moving * 0.12)) * this.fx.q; while (this.acc > 1) { this.acc -= 1; const c = this.c[(rnd() * this.n) | 0]; _p.set(c.px, c.py + 0.03, c.pz); if (cam.distanceToSquared(_p) > 900) continue; this.fx.E.reset(); glow(this.fx, T.rays, _p, rr(0.08, 0.17), 6, rr(0.07, 0.14), BRASS); }
  }
}

/** Rings are drawn with the telegraphs. */
export function drawRings(fx, tele) {
  for (const e of fx.list) { if (!e.on || e.name !== 'stomp_ring') continue; const r = e.r0 + e.v * e.t; if (r > e.R) continue; _col[0] = r; _col[1] = Math.min(1, e.t / 0.05) * (1 - Math.max(0, r / e.R - 0.75) * 2.4); _col[2] = 0; tele.add(7, _w.copy(e.pos).setY(e.pos.y + 0.03), _x.set(1, 0, 0), _z.set(0, 0, -1), r + 0.8, r + 0.8, _col, 0); }
}
export { BRASS, VAULT, tokens };
