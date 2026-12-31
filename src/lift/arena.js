// What the attacks need to know about the foredeck and about the player: coordinates, levels, what stands in the way, marks, blows.
// Coordinates are those of the section `magnethouse`: x -26..26, z -34..34, one comes in at the back (+z, up on the stage), the bed of the anchor is in front (-z). Heights are y in that frame: DECK the steel one stands on, STAGE what lies under the door.
import { Vector3 } from 'three';

const _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), UP = new Vector3(0, 1, 0);
export const ROOM = 'magnethouse', DECK = 0.6, STAGE = 15.6, /** Under the middle of the gantry. */ MID = [0, 3], /** As far as one gets, x and z. */ EDGE = [25.2, 33.1], COILS = ['m_c1', 'm_c2', 'm_c3', 'm_c4'];
/** Lodestone (#7a5cff), linear and a little up: every mark it makes, every winding of it. */ export const VIOLET = [0.3, 0.13, 1.25];
/** What is no obstacle: one stands on it, or it is overhead, or it is the Lift's own. */ const PLAIN = new Set(['quay', 'mainmagnet', 'stairs', 'coil', 'plating', 'roof', 'girder', 'dais', 'stage']);

export class Arena {
  constructor(ctx) {
    this.ctx = ctx; const G = (this.G = ctx.convoy.get(ROOM)), M = (this.M = G.def.mainmagnet); this.local = new Vector3(); this.handles = new Set();
    /** The deck coils: {id, x, y, z}. */ this.coils = G.def.coils.map((c) => ({ id: c.id, x: c.at[0], y: c.at[1], z: c.at[2] }));
    /** Its face over the deck: asleep, going about, on its feet, on its feet no longer, with its coat swung out, face up. */ this.keel = { up: M.keel.up, down: M.keel.down, low: 3.6, swing: 1.3, tip: 3.3 };
    /** How far the gantry takes it; the height of the ropes' upper end; the bed. */ this.rail = M.rail; this.hook = M.hook; this.bed = M.bed;
  }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; } get works() { return this.ctx.convoyArt ?? {}; }
  /** Player position (feet) in the frame of the foredeck. */ player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  /** 'deck', 'stage' (also on the stairs), 'plating' or 'far' (not here at all). */ where() { const l = this.player(); return Math.abs(l.x) > 26.4 || Math.abs(l.z) > 34.4 ? 'far' : this.P.plate ? 'plating' : l.y > DECK + 5 ? 'stage' : 'deck'; }
  /** The level somebody at height y stands on there. */ ground(x, z, y = this.player().y) { return y > STAGE - 1.5 && z > 28 ? STAGE : DECK; }
  in(x, z, pad = 0) { return Math.abs(x) < EDGE[0] - pad && Math.abs(z) < EDGE[1] - pad; }
  /** Is there deck at a place with nothing standing on it? */
  clearAt(x, z, pad = 0.45, y = DECK) { if (!this.in(x, z)) return false; for (const c of this.G.colliders) if (c.enabled && c.solid !== false && !PLAIN.has(c.kind) && c.aabb.max.y > y + 0.35 && c.aabb.min.y < y + 1.6 && x > c.aabb.min.x - pad && x < c.aabb.max.x + pad && z > c.aabb.min.z - pad && z < c.aabb.max.z + pad) return false; return true; }
  /** How far a chain reaches from a place in a direction: to the bulwarks, but no further than it is long. */ reach(x, z, dx, dz, most = 24) { return Math.min(most, dx ? (EDGE[0] - Math.sign(dx) * x) / Math.abs(dx) : 1e9, dz ? (EDGE[1] - Math.sign(dz) * z) / Math.abs(dz) : 1e9); }
  /** The coil of the ship's own (what convoyArt keeps of it), or null. */ coil(id) { return this.works.coils?.get?.(ROOM, id) ?? null; }

  /** Can the player be hurt just now? */ safe() { const p = this.P; return !p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0; }
  /** Hurt the player once. True if it landed. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'lift_rivet', type = 'melee' } = {}) {
    if (this.safe()) return false; const p = this.P, d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'lift', type, impulse: 5 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted && !p.plate) p.knockback(push.clone()); return true;
  }
  /** Is there nothing solid between two places, seen from the first? */
  sees(ax, ay, az, bx, by, bz) { this.world(ax, ay, az, _p); this.world(bx, by, bz, _q); _d.subVectors(_q, _p); const len = _d.length(); if (len < 0.01) return true; _d.divideScalar(len); const h = this.ctx.physics.raycast(_p, _d, len - 0.02, { solidOnly: true, platforms: [this.G] }); return !h || h.collider?.kind === 'mainmagnet'; }

  // ── marks. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y + 0.05, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color: VIOLET })); }
  strip(x0, z0, x1, z1, y, width, time) { return this.line([x0, y + 0.05, z0], [x1, y + 0.05, z1], width, time); }
  /** A strip anywhere: a, b in the frame of the deck, normal in the world. */ line(a, b, width, time, normal = UP) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(...a), to: this.world(...b), width, time, life: time, normal: normal.clone(), platform: this.G, color: VIOLET })); }
  /** A frame round a plate of plating (a record of physics.magnet). */
  frame(q, time) { const b = q.def.box, n = q.def.normal, i = n[0] ? 0 : n[1] ? 1 : 2, [u, v] = [0, 1, 2].filter((k) => k !== i), at = (a, c) => { const p = [0, 0, 0]; p[i] = (n[i] > 0 ? b[i + 3] : b[i]) + n[i] * 0.06; p[u] = a; p[v] = c; return p; }, [u0, u1, v0, v1] = [b[u] + 0.2, b[u + 3] - 0.2, b[v] + 0.2, b[v + 3] - 0.2]; return [[at(u0, v0), at(u1, v0)], [at(u1, v0), at(u1, v1)], [at(u1, v1), at(u0, v1)], [at(u0, v1), at(u0, v0)]].map(([p, r]) => this.line(p, r, 0.4, time, q.normal)); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
