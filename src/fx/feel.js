// The armoury's guns and the feel pass: muzzles of the store guns, slag in flight and on the floor, planted rivets, parts that come off robots.
import { Matrix4, Vector3 } from 'three';
import { O } from './puffs.js';
import { CYAN, FX, HOT, K, LOOP, PAINTS, T, burst, every, flash, glow, puff, sparks, tongue } from './effects.js';
import { FIRE, SLAG } from './foundry.js';
import { CHUNKS } from './debris.js';
import { LINE } from './lines.js';
import { asPlatform, cone, disc, perp, ri, rnd, rr } from './util.js';

const UP = new Vector3(0, 1, 0), ZERO = new Vector3(), _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _u = new Vector3(), _m = new Matrix4();
const flat = (fx, o, n) => { if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, n.x, n.y, n.z); } };

Object.assign(FX, {
  /** Compressed air and a small charge: more puff than flash. */
  muzzle_riveter: (fx, s) => { const k = s.k; flash(fx, s.pos, s.d, { size: 0.2 * k, len: 0.5 * k, color: HOT, jets: 0, stars: 1, smoke: 0, spark: 10, light: 80, lightR: 12 }); burst(fx, T.steam, 4, s.pos, s.d, 0.25, 3, 7, 0.9 * k); flat(fx, glow(fx, T.ring, s.pos, 0.07 * k, 3, 0.12, HOT), s.d); },
  /** A revolver: a long tongue in front and two sheets of fire out of the gap between cylinder and barrel. */
  muzzle_notice: (fx, s) => { const k = s.k; flash(fx, s.pos, s.d, { size: 0.3 * k, len: 0.95 * k, color: HOT, jets: 0, stars: 2, smoke: 4, spark: 12, light: 150, lightR: 16 }); perp(s.d, _u); for (const side of [1, -1]) { _q.copy(_u).multiplyScalar(side).addScaledVector(s.d, 0.25).normalize(); _w.copy(s.pos).addScaledVector(s.d, -0.2 * k); tongue(fx, T.tongue, _w, _q, 0.05 * k, 0.24 * k, 18, 0.035, HOT); } },
  /** One gob leaving the ladle; the stream itself is slag_stream. */
  muzzle_ladle: (fx, s) => { const k = s.k; glow(fx, T.glow, s.pos, 0.34 * k, 1.5, 0.08, SLAG); sparks(fx, K.molten, 3, s.pos, s.d, 0.2, 3, 9, 0.7 * k); if (rnd() < 0.4) burst(fx, T.fume, 1, s.pos, UP, 0.5, 0.5, 1.2, 0.35 * k); },
  muzzle_splicer: (fx, s) => { const k = s.k; glow(fx, T.burst, s.pos, 0.2 * k, 9, 0.05, CYAN); glow(fx, T.glow, s.pos, 0.32 * k, 1.3, 0.06, CYAN); sparks(fx, K.cyan, 2, s.pos, s.d, 0.5, 1.5, 6, 0.8 * k); },
  /** A gob of slag that lands on something: a splat that glows on, no crater. */
  slag_splat: (fx, s) => { const k = s.k; burst(fx, T.gobs, 3, s.pos, s.n, 0.8, 1.5, 4, 0.7 * k); sparks(fx, K.molten, 8, s.pos, s.n, 0.8, 1.5, 6, 0.75 * k); glow(fx, T.glow, _w.copy(s.pos).addScaledVector(s.n, 0.06), 0.34 * k, 0.8, 0.12, SLAG); if (rnd() < 0.5) burst(fx, T.fume, 1, s.pos, s.n, 0.6, 0.6, 1.6, 0.6 * k); if (s.stamp && Math.abs(s.n.y) < 0.6) fx.decals.add(14, 2, s.pos, s.n, rr(0.26, 0.4) * k, s.platform, { heat: 1, alpha: 0.85 }); },
  /** The arc's far end biting into something. */
  splice: (fx, s) => { const k = s.k; glow(fx, T.burst, s.pos, 0.13 * k, 5, 0.05, CYAN); sparks(fx, K.cyan, 4, s.pos, s.n, 0.8, 2, 9, k); sparks(fx, K.fine, 2, s.pos, s.n, 0.9, 1, 5, 0.8 * k); if (rnd() < 0.3) burst(fx, T.smokePuff, 1, s.pos, s.n, 0.4, 0.4, 1.4, 0.4 * k); if (s.stamp) fx.decals.add(14, 2, s.pos, s.n, rr(0.1, 0.16) * k, s.platform, { heat: 0.8, alpha: 0.8, life: 40 }); },
  /** Something is shot off a robot: {pos, dir, scale, robot}. The part itself is flown by the robots' own wreck code. */
  part_off: (fx, s) => {
    const k = s.k; glow(fx, T.core, s.pos, 0.24 * k, 34, 0.05, HOT); glow(fx, T.rays, s.pos, 0.6 * k, 12, 0.07, HOT); sparks(fx, K.metal, 20, s.pos, s.d, 0.7, 4, 14, k); sparks(fx, K.chip, 5, s.pos, s.d, 0.8, 2.5, 7, k); burst(fx, T.oil, 4, s.pos, s.d, 0.7, 2, 5, 1.6 * k); burst(fx, T.smokePuff, 2, s.pos, s.d, 0.5, 0.6, 2, 1.1 * k); glow(fx, T.burst, s.pos, 0.4 * k, 10, 0.1, CYAN); fx.light(s.pos, { color: HOT, peak: 34 * k, radius: 7, life: 0.1 });
    for (let i = 0, n = fx.count(3); i < n; i++) { cone(s.d, 0.7, _v); _d.copy(_v).multiplyScalar(rr(2.5, 6)); _d.y += 1.5; fx.debris.spawn(CHUNKS[ri(0, 3)], s.pos, _d, { platform: s.platform, size: rr(0.09, 0.2) * k, spin: 18, color: PAINTS[s.o?.robot] ?? null, life: 9 }); }
  },
  /** The far side of a robot when the coil rifle goes through it. */
  punch: (fx, s) => { const k = s.k; sparks(fx, K.armor, 16, s.pos, s.d, 0.16, 7, 22, k); sparks(fx, K.cyan, 8, s.pos, s.d, 0.3, 5, 15, k); sparks(fx, K.chip, 5, s.pos, s.d, 0.3, 4, 11, k); burst(fx, T.oil, 4, s.pos, s.d, 0.3, 3, 8, 1.4 * k); burst(fx, T.smokePuff, 2, s.pos, s.d, 0.2, 2, 6, 0.9 * k); glow(fx, T.burst, s.pos, 0.35 * k, 12, 0.09, CYAN); },
});

/** One light held near a running stream, asked for again when a stronger flash has taken it. */
function lamp(fx, s, p, color, peak, radius, flick = 0.35) { if (s.light && !fx.lights.owns(s.light, s.lightId)) s.light = null; if (s.light) { fx.lights.move(s.light, s.lightId, p); s.light.peak = peak; return; } if ((s.lightT = (s.lightT ?? 0) - 1 / 60) > 0) return; s.lightT = 0.4; s.light = fx.light(p, { color, peak, radius, hold: true, flick }); s.lightId = s.light?.id; }

LOOP.slag_pool = {
  /** Burning slag on a deck: {pos, platform, radius, seconds}; set({radius, seconds}) feeds it. */
  setup(fx, e) { e.R = 0.12; e.span = isFinite(e.life) ? e.life : 5; e.radius ??= 0.7 * e.k; if (!isFinite(e.life)) e.life = 5; e.floorId = fx.floor(2, e.pos, e.platform, 0.1, 0, null, e.span); fx.decals.add(14, 2, e.pos, UP, e.radius * 2.6, e.platform, { alpha: 0.8, life: 60 }); },
  tick(fx, e, dt) {
    e.R += (e.radius - e.R) * Math.min(1, dt * 9); const left = e.life - e.t; if (left > e.span) e.span = left; const u = Math.min(1, left / e.span), hot = Math.min(1, u * 1.9), k = Math.min(1, 0.35 + e.t / 0.2) * (0.2 + 0.8 * hot), R = e.R, f = fx.floors.get(e.floorId); if (f) { f.held = true; f.r0 = f.r1 = R * 1.12; f.t = f.life * (0.2 + 0.5 * (1 - hot)); /* skinned over from the start: the cracks glow, the whole does not burn out to white */ }
    const area = Math.min(4, R * R); _u.set(rr(-0.1, 0.1), 1, fx.wind.z * 0.02).normalize();
    for (let n = every(e, dt, (3 + 6 * area) * (0.35 + 0.65 * fx.q) * e.lod * k); n > 0; n--) { disc(UP, _v).multiplyScalar(R * 0.85 * Math.sqrt(rnd())); const h = k * rr(0.22, 0.44) * (0.7 + 0.4 * R); _w.copy(e.pos).add(_v).addScaledVector(_u, h * 0.42 - 0.03); const o = puff(fx, T.groundFlame, _w, ZERO, h); if (o >= 0) { fx.puffs.axis(o, _u.x, _u.y, _u.z); fx.puffs.d[o + O.EMIT] *= 0.45; fx.puffs.d[o + O.ALPHA] *= 0.8; } }
    e.acc2 += dt * (3 + 4 * area) * fx.q * e.lod * hot; while (e.acc2 > 1) { e.acc2 -= 1; disc(UP, _v).multiplyScalar(R * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); sparks(fx, rnd() < 0.5 ? K.molten : K.ember, 1, _w, UP, 0.5, 1, 3.4, 0.6); if (rnd() < 0.35) { _w.y += 0.5; _d.set(0, rr(1.4, 2.2), 0); puff(fx, T.fireSmoke, _w, _d, 0.55); } }
    if (R > 0.35) lamp(fx, e, _p.copy(e.pos).setY(e.pos.y + 0.6), FIRE, (6 + 9 * R) * k, 3.5 + 2.5 * R, 0.4);
  },
  end(fx, e) { fx.lights.release(e.light, e.lightId, 0.5); e.light = null; const f = fx.floors.get(e.floorId); if (f) { f.held = false; f.life = 1.2; f.t = 0.62 * 1.2; } },
};

/** Slag thrown by the ladle: metal leaves the muzzle in short lengths that fly on their own, so the stream bends when the gun turns. */
const NODES = 44, EVERY = 1 / 34;
class Jet {
  constructor() { this.n = Array.from({ length: NODES }, () => ({ p: new Vector3(), v: new Vector3(), t: 0, T: 1, on: false, hit: false, l: 0 })); this.from = new Vector3(); this.dir = new Vector3(0, 0, -1); this.gen = 0; this.light = null; this.open = false; this.dead = true; }
}
const _t = new Vector3(), _hop = new Vector3();
export class Jets {
  constructor(fx) { this.fx = fx; this.list = []; this.free = []; }
  spawn(o) {
    const j = this.free.pop() ?? new Jet(), g = ++j.gen, self = this; j.open = true; j.dead = false; j.head = 0; j.count = 0; j.acc = 0; j.t = 0; j.quiet = 0; j.long = 0; j.seed = rnd() * 9; j.lightT = 0; for (const n of j.n) n.on = false; this._set(j, o); this.list.push(j);
    return { get alive() { return j.gen === g && j.open; }, set(v = {}) { if (j.gen === g && j.open) self._set(j, v); return this; }, stop() { if (j.gen === g) j.open = false; } };
  }
  _set(j, o) { if (o.from ?? o.pos) j.from.copy(o.from ?? o.pos); if (o.dir) j.dir.copy(o.dir).normalize(); if (o.speed) j.speed = o.speed; else j.speed ??= 22; j.g = o.gravity ?? j.g ?? 9; j.life = o.life ?? j.life ?? 1.2; if (o.width) j.w = o.width; else j.w ??= 0.125; j.quiet = 0; }
  /** Seconds until this length of metal meets something, looked up once when it leaves. */
  _flight(n, g, life) {
    const phys = this.fx.ctx.physics, C = this.fx.ctx.combat, steps = 5, h = life / steps; _t.copy(n.p); n.hit = false; for (let i = 1; i <= steps; i++) { const t = i * h; _hop.set(n.p.x + n.v.x * t, n.p.y + n.v.y * t - 0.5 * g * t * t, n.p.z + n.v.z * t); _d.subVectors(_hop, _t); const L = _d.length(); if (L < 1e-4) continue; _d.multiplyScalar(1 / L); const w = phys.raycast(_t, _d, L, {}), far = w ? w.distance : L, b = C.raycastTargets(_t, _d, far, { team: 'player' }), q = b ? b.distance : w ? w.distance : -1; if (q >= 0) { n.hit = true; return (i - 1) * h + (q / L) * h; } _t.copy(_hop); } return life;
  }
  update(dt) {
    const fx = this.fx; for (let i = this.list.length - 1; i >= 0; i--) {
      const j = this.list[i]; j.t += dt; j.quiet += dt; if (j.quiet > 0.3) j.open = false; /* nobody holds it any more */ let live = 0; _p.set(0, 0, 0);
      for (const n of j.n) { if (!n.on) continue; n.t += dt; n.v.y -= j.g * dt; n.p.addScaledVector(n.v, dt); if (n.t >= n.T) { n.on = false; if (n.hit) { fx.env(n.p, null); sparks(fx, K.molten, 1, n.p, UP, 0.9, 1.5, 5, 0.7); j.end = (j.end ?? new Vector3()).copy(n.p); } continue; } live++; }
      if (j.open) { j.acc += dt; while (j.acc >= EVERY) { j.acc -= EVERY; const n = j.n[j.head]; j.head = (j.head + 1) % NODES; n.on = true; n.p.copy(j.from); n.v.copy(j.dir).multiplyScalar(j.speed * rr(0.98, 1.02)); n.v.x += rr(-0.16, 0.16); n.v.y += rr(-0.12, 0.12); n.v.z += rr(-0.16, 0.16); n.t = 0; j.long += j.speed * EVERY; n.l = j.long; n.T = this._flight(n, j.g, j.life); live++; } lamp(fx, j, j.end && j.t > 0.4 ? _w.copy(j.from).lerp(j.end, 0.6) : _w.copy(j.from).addScaledVector(j.dir, 1.5), FIRE, 20, 8); fx.env(j.from, null); if (rnd() < dt * 40) sparks(fx, K.molten, 1, j.from, j.dir, 0.12, j.speed * 0.5, j.speed * 0.95, 0.7); }
      else if (j.light) { fx.lights.release(j.light, j.lightId, 0.3); j.light = null; }
      if (!j.open && !live) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); j.dead = true; j.gen++; j.end = undefined; this.free.push(j); }
    }
  }
  /** Lengths that follow each other are joined; every gap is a tear. */
  draw(L) {
    for (const j of this.list) { let px = 0, py = 0, pz = 0, pw = 0, has = false; if (j.open) { px = j.from.x; py = j.from.y; pz = j.from.z; pw = j.w * 0.7; has = true; }
      for (let i = 1; i <= NODES; i++) { const n = j.n[(j.head - i + NODES) % NODES]; if (!n.on) { has = false; continue; } const u = n.t / 1.1, w = j.w * (0.8 + 0.75 * u) * (0.82 + 0.36 * ((n.l * 1.7 + j.seed) % 1)); if (has) { L.add(LINE.streak, px, py, pz, n.p.x, n.p.y, n.p.z, pw * 2.6, w * 2.6, 0.3, 0.085, 0.01, 0, 0, 0, 0.4); L.add(LINE.slag, px, py, pz, n.p.x, n.p.y, n.p.z, pw, w, 3.6, 3.6, 3.6, j.seed, n.l, 0.12 + 0.4 * u, 0.1); } px = n.p.x; py = n.p.y; pz = n.p.z; pw = w; has = true; } }
  }
  clear() { for (const j of this.list) { j.gen++; j.dead = true; j.open = false; j.light = null; j.end = undefined; this.free.push(j); } this.list.length = 0; }
}

/** Rivets stuck in things. They ride a platform or a robot's joint until stopped. At most 64; the oldest go first. */
const RIVETS = 64, _x = new Vector3();
export class Rivets {
  constructor(fx) { this.fx = fx; this.slots = Array.from({ length: RIVETS }, () => ({ on: false, gen: 0, node: null, platform: null, p: new Vector3(), d: new Vector3(), wp: new Vector3(), wd: new Vector3(), t: 0, roll: 0, k: 1 })); this.cur = 0; }
  get live() { let n = 0; for (const s of this.slots) if (s.on) n++; return n; }
  spawn(o) {
    const s = this.slots[this.cur]; this.cur = (this.cur + 1) % RIVETS; const g = ++s.gen; s.on = true; s.t = 0; s.k = o.scale ?? 1; s.roll = rnd() * 6.28; s.node = o.node ?? null; s.platform = asPlatform(this.fx.ctx, o.platform); s.wp.copy(o.pos ?? o.from ?? ZERO); if (o.dir) s.wd.copy(o.dir).normalize(); else if (o.normal) s.wd.copy(o.normal).negate().normalize(); else s.wd.set(0, -1, 0);
    if (s.node) { s.node.updateWorldMatrix(true, false); _m.copy(s.node.matrixWorld).invert(); s.p.copy(s.wp).applyMatrix4(_m); s.d.copy(s.wd).transformDirection(_m); } else if (s.platform) { s.platform.toLocal(s.wp, s.p); s.platform.dirToLocal(s.wd, s.d); }
    const fx = this.fx; fx.env(s.wp, s.platform); _q.copy(s.wd).negate(); sparks(fx, K.metal, 10, s.wp, _q, 0.6, 3, 11); glow(fx, T.core, s.wp, 0.12, 24, 0.05, HOT); const stop = () => { if (s.gen === g) { s.on = false; s.gen++; s.node = null; } };
    return { get alive() { return s.gen === g && s.on; }, set() { return this; }, stop, remove: stop, detonate: stop };
  }
  /** Draw bodies between debris.begin() and end(), and a small light at the tail that pulses faster as time goes on. */
  bodies() {
    const fx = this.fx; for (const s of this.slots) {
      if (!s.on) continue; if (s.node) { const e = s.node.matrixWorld.elements; if (!attached(s.node) || Math.abs(e[0]) + Math.abs(e[1]) + Math.abs(e[2]) < 1e-6) { s.on = false; s.gen++; s.node = null; continue; } s.wp.copy(s.p).applyMatrix4(s.node.matrixWorld); s.wd.copy(s.d).transformDirection(s.node.matrixWorld); } else if (s.platform) { if (!s.platform.enabled) { s.on = false; s.gen++; continue; } s.platform.toWorld(s.p, s.wp); s.platform.dirToWorld(s.d, s.wd); }
      _x.copy(s.wp).addScaledVector(s.wd, -0.045 * s.k); fx.debris.put('rivet', _x, s.wd, s.k, s.roll);
    }
  }
  draw(dt) { if (dt <= 0) return; const fx = this.fx; for (const s of this.slots) { if (!s.on) continue; s.t += dt; const b = (s.t * 2.2 + s.roll) % 1 < 0.22 ? 1 : 0.1, hot = Math.exp(-s.t * 2.5); _x.copy(s.wp).addScaledVector(s.wd, -0.105 * s.k); fx.dot(_x, 0.024 * s.k + 0.04 * hot, 5 * b + 9 * hot, AMBER); } }
  clear() { for (const s of this.slots) if (s.on) { s.on = false; s.gen++; s.node = null; } }
}
const AMBER = [1, 0.42, 0.06];
export const attached = (n) => { let o = n; while (o.parent) o = o.parent; return !!o.isScene; };
