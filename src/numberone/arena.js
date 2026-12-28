// What the attacks need to know about the working face and about the player: coordinates, levels, pillars, telegraphs, shoves.
// Coordinates are those of the district `face`: x -22..22, z -38..38, the machine across the front (its cowl at z -28.5). Heights are y in that frame: FLOOR is the floor, G1 the benches along the ribs, ROOF the roof. The face stands at world y 0.
import { Vector3 } from 'three';
import { PD, ST } from '../world/layout.js';
import { clamp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _w = new Vector3(), UP = new Vector3(0, 1, 0);
export const FLOOR = PD, G1 = PD + ST, ROOF = PD + 10, /** Inner edge of the benches, |x|, and where they run, z. */ BENCH = 17.4, BENCHZ = [-20, 25.4], /** The front of the cowl; how far forward anybody can stand while it is shut. */ FRONT = -28.5;
/** Middles of the pillars, 5 m square: left and right row, from the back. */ export const PILLARS = { l1: [-9, 17], l2: [-9, 3], l3: [-9, -11], r1: [9, 17], r2: [9, 3], r3: [9, -11] };
/** The pumps, each under the bay p1..p3. */ export const PUMP = { pump_1: [-9, -4], pump_2: [9, -4], pump_3: [9, 10] };
/** Carbide white, the colour of its lamps and of every mark it makes. */ export const CARBIDE = [0.86, 0.95, 1];
const RECTS = Object.values(PILLARS).map(([x, z]) => [x - 2.5, z - 2.5, x + 2.5, z + 2.5]);

export class Arena {
  constructor(ctx) { this.ctx = ctx; this.G = ctx.convoy.get('face'); this.local = new Vector3(); this.handles = new Set(); }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; }
  /** Player position in the frame of the face. */
  player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  /** 'bench', 'neck' (the road in, under its low roof) or 'floor'. */
  where() { const l = this.player(); if (l.y > G1 - 1.4 && Math.abs(l.x) > BENCH - 0.5) return 'bench'; return l.z > 31 ? 'neck' : 'floor'; }
  /** y of the surface under a place, looking down from y. */
  ground(x, z, y) { const h = this.ctx.physics.groundBelow(this.world(x, y + 0.5, z, _p), 20, { salt: false }); return h ? this.G.toLocal(h.point, _q).y : FLOOR; }
  /** y of whatever the player stands on, or is about to land on. */
  footing() { const l = this.player(); return this.ground(l.x, l.z, l.y); }
  /** Height that is free above a place. */
  room(x, y, z) { const h = this.ctx.physics.raycast(this.world(x, y + 0.3, z, _p), UP, 16, { solidOnly: true, salt: false }); return h ? h.distance + 0.3 : 16; }
  /** Is there nothing solid between a point and the player? */
  sees(from) { const p = this.P, phys = this.ctx.physics; if (phys.clearLine(from, p.eyePos)) return true; _w.copy(p.body.pos); _w.y += p.body.height * 0.55; return phys.clearLine(from, _w); }
  clampX(x) { return clamp(x, -20.8, 20.8); } clampZ(z) { return clamp(z, -27.4, 36.4); }
  /** Is a place inside a pillar, or closer to one than pad? */
  inPillar(x, z, pad = 0) { for (const [a, b, c, d] of RECTS) if (x > a - pad && x < c + pad && z > b - pad && z < d + pad) return true; return false; }
  /** Seen from above: does no pillar stand between two places? pad: how far the line has to stay off them. */
  open(ax, az, bx, bz, pad = 0.4) {
    for (const [x0, z0, x1, z1] of RECTS) { let t0 = 0, t1 = 1, miss = false; for (const [a, d, lo, hi] of [[ax, bx - ax, x0 - pad, x1 + pad], [az, bz - az, z0 - pad, z1 + pad]]) { if (Math.abs(d) < 1e-6) { if (a < lo || a > hi) { miss = true; break; } continue; } const p = (lo - a) / d, q = (hi - a) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) { miss = true; break; } } if (!miss) return false; }
    return true;
  }
  /** Can something lie on level Y at a place: not in a pillar, a rib or the edge of a bench, not past the front? */
  clearAt(x, z, Y, pad = 0.6) { if (this.inPillar(x, z, pad) || z < FRONT + 1.2) return false; if (Y > G1 - 1) return Math.abs(x) > BENCH + 0.2 && Math.abs(x) < 21.2 && z > BENCHZ[0] + 0.2 && z < BENCHZ[1] - 0.2; if (Math.abs(x) > 21 || (Math.abs(x) > BENCH - pad && z > BENCHZ[0] - pad && z < BENCHZ[1] + 5)) return false; return z < 31 || (x > -16.6 && x < -11.4 && z < 37); }
  /** How far one gets from a place along (ux, uz) before something stands there; at most max. */
  run(x, z, ux, uz, Y, max, pad = 0.6) { let d = 0; while (d + 0.5 <= max && this.clearAt(x + ux * (d + 0.5), z + uz * (d + 0.5), Y, pad)) d += 0.5; return d; }

  /** Something solid (a cylinder of radius r, up to y) is about to stand at x, z: move the player to the nearest free side of it. False if there is no room for them anywhere. */
  clearOf(x, z, r, y) {
    const l = this.player(), b = this.P.body, w = r + b.radius + 0.05, ly = l.y, dx = l.x - x, dz = l.z - z; if (Math.hypot(dx, dz) >= w || ly >= y || ly < FLOOR - 1.6) return true; const a0 = Math.atan2(dz, dx);
    for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4; this.world(x + Math.cos(a) * w, ly, z + Math.sin(a) * w, _p); if (!this.ctx.physics.overlapsCapsule(_p, b.radius, b.height, 0.03)) { b.pos.copy(_p); return true; } } return false;
  }
  /** The cowl is about to close: nobody stays on the rail behind it. */
  clearFront() { const l = this.player(); if (Math.abs(l.x) < 22 && l.z < FRONT + 0.4 && l.z > -32 && l.y < FLOOR + 2.3) this.P.body.pos.copy(this.world(l.x, Math.max(l.y, FLOOR + 0.02), FRONT + 0.42, _p)); }
  /** Hurt the player once. True if it landed: a dash or fresh spawn protection lets the player through. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'numberone', type = 'melee' } = {}) {
    const p = this.P; if (!p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0) return false; const d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'numberone', type, impulse: 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) p.knockback(push.clone()); return true;
  }

  // ── telegraphs. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y + 0.03, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color: CARBIDE })); }
  strip(x0, z0, x1, z1, y, width, time) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, y + 0.03, z0), to: this.world(x1, y + 0.03, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color: CARBIDE })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
