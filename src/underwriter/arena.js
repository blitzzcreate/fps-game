// What the attacks need to know about the trim deck and about the player: coordinates, levels, what stands where, marks, shoves.
// Coordinates are those of the section `bow`: x -20..20, z -38..38, the mast in front (-z), one comes in over a ledge at the back. Heights are y in that frame: FLOOR is the deck, G1 the galleries at the sides.
import { Vector3 } from 'three';
import { AD, ST } from '../world/layout.js';
import { clamp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), UP = new Vector3(0, 1, 0);
export const ROOM = 'bow', FLOOR = AD, G1 = AD + ST, /** Inner edge of the galleries, |x|, and where they run, z. */ BENCH = 14.6, BENCHZ = [-8, 4];
/** Middle of the drums, 3 m in radius; which side of the ship each of them carries. */ export const DRUMS = { c1: [-13, 14], c2: [13, 22], c3: [-13, -26], c4: [13, -17] }, CELLS = Object.keys(DRUMS), SIDE = { c1: 'l', c3: 'l', c2: 'r', c4: 'r' };
/** Sealing-wax crimson, linear: every lamp it has and every mark it makes. */ export const WAX = [0.66, 0.007, 0.10];
const ROUND = Object.values(DRUMS);

export class Arena {
  constructor(ctx) { this.ctx = ctx; this.G = ctx.convoy.get(ROOM); this.local = new Vector3(); this.handles = new Set(); /** Until when nothing of the boss's hurts: whoever has just been fetched back gets a moment of peace. */ this.peace = 0; }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; } get skiff() { return this.ctx.convoy.skiff ?? null; }
  /** Player position in the frame of the bow. */
  player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  /** Is the player with Lark (standing on her deck, or in the air just over it)? */
  aboard() { const S = this.skiff; if (!S || S.state === 'hidden') return false; const b = this.P.body, d = S.platform.position; return S.aboard || (Math.abs(b.pos.x - d.x) < 2.1 && Math.abs(b.pos.z - d.z) < 3.6 && b.pos.y > d.y - 0.5 && b.pos.y < d.y + 2.5); }
  /** Over the side, or on the way back. */
  away() { return !!this.P.overboard; }
  /** 'skiff', 'over', 'ledge', 'gallery' or 'deck'. */
  where() { if (this.away()) return 'over'; if (this.aboard()) return 'skiff'; const l = this.player(); if (l.y > G1 + 4) return 'ledge'; return l.y > G1 - 1.4 && Math.abs(l.x) > BENCH - 0.6 ? 'gallery' : 'deck'; }
  /** y of the surface under a place, looking down from y. */
  ground(x, z, y) { const h = this.ctx.physics.groundBelow(this.world(x, y + 0.5, z, _p), 20, { salt: false }); return h ? this.G.toLocal(h.point, _q).y : FLOOR; }
  /** Height that is free above a place. */
  room(x, y, z) { const h = this.ctx.physics.raycast(this.world(x, y + 0.3, z, _p), UP, 14, { solidOnly: true, salt: false }); return h ? h.distance + 0.3 : 14; }
  clampX(x) { return clamp(x, -19.4, 19.4); } clampZ(z) { return clamp(z, -30, 36.6); }
  /** Can something come down or be dragged along on level Y at a place: not in a drum or the mast, not over the side? */
  clearAt(x, z, Y, pad = 0.6) { if (Y > G1 - 1) return Math.abs(x) > BENCH + 0.3 && Math.abs(x) < 19.8 && z > BENCHZ[0] + 0.3 && z < BENCHZ[1] - 0.3; if (Math.abs(x) > 19.6 || z > 36.8 || z < -30.6 + pad) return false; for (const [a, b] of ROUND) if (Math.hypot(x - a, z - b) < 3 + pad) return false; return true; }
  /** How far one gets from a place along (ux, uz) before something stands there; at most max. */
  run(x, z, ux, uz, Y, max, pad = 0.6) { let d = 0; while (d + 0.5 <= max && this.clearAt(x + ux * (d + 0.5), z + uz * (d + 0.5), Y, pad)) d += 0.5; return d; }
  /** Would a box on the deck (half sizes) touch the player? */
  touches(x, z, hx, hz, y1) { const l = this.player(), r = this.P.body.radius + 0.06; return Math.abs(l.x - x) < hx + r && Math.abs(l.z - z) < hz + r && l.y < y1 && l.y > FLOOR - 1.8; }
  /** A box is about to stand at x, z: move the player to the nearest free side of it. False if there is no room for them anywhere. */
  clearOf(x, z, hx, hz, y1) {
    if (!this.touches(x, z, hx, hz, y1)) return true; const l = this.player().clone(), b = this.P.body, w = b.radius + 0.08;
    const to = [[x - hx - w, l.z], [x + hx + w, l.z], [l.x, z - hz - w], [l.x, z + hz + w]].sort((p, q) => Math.hypot(p[0] - l.x, p[1] - l.z) - Math.hypot(q[0] - l.x, q[1] - l.z));
    for (const [px, pz] of to) { this.world(px, l.y, pz, _p); if (Math.abs(px) < 19.4 && !this.ctx.physics.overlapsCapsule(_p, b.radius, b.height, 0.03)) { b.pos.copy(_p); return true; } } return false;
  }
  /** Can the player be hurt just now? Not in a dash, fresh from a respawn, over the side, or in the moment of peace after that. */
  safe() { const p = this.P; return !p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0 || !!p.overboard || this.ctx.time.now < this.peace; }
  /** Hurt the player once. True if it landed. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'underwriter', type = 'melee' } = {}) {
    if (this.safe()) return false; const p = this.P, d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'underwriter', type, impulse: 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) p.knockback(push.clone()); return true;
  }

  // ── marks. Handles are remembered so that a reset clears them all. P: another platform (the skiff), whose own frame the numbers are in then.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time, P = this.G) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: P.toWorld(new Vector3(x, y + 0.03, z)), normal: UP.clone(), radius, time, life: time, platform: P, color: WAX })); }
  strip(x0, z0, x1, z1, y, width, time, P = this.G) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: P.toWorld(new Vector3(x0, y + 0.03, z0)), to: P.toWorld(new Vector3(x1, y + 0.03, z1)), width, time, life: time, normal: UP.clone(), platform: P, color: WAX })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); this.peace = 0; }
}
