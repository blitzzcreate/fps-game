// What the attacks need to know about the crossing and about the player: coordinates, levels, what is floor just now, marks, blows.
// Coordinates are those of the section `crossing`: x -28..28, z -36..36, the tower stands over MID, one comes in at the back (+z), the high altar is in front (-z). Heights are y in that frame: FLOOR the slabs and the granite between them, CRYPT what lies under all of it.
import { Vector3 } from 'three';

const _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), UP = new Vector3(0, 1, 0);
export const ROOM = 'crossing', FLOOR = 0.6, CRYPT = -3.6, /** The middle of the floor, under the tower. */ MID = [0, 2], /** As far as one gets, x and z. */ EDGE = [26.7, 34.7];
/** Where it stands at the altar: its ring goes round the altar, its back feet are on the upper step. */ export const ALTAR = [0, -27.6, 0.45], /** How it is turned there: with a gap between two arches towards the floor, so that one sees into the middle. */ FACE = Math.PI / 8;
/** Sovereign gold (#ffb400), linear: every lamp it has, every mark it makes, everything it throws. */ export const GOLD = [1, 0.456, 0];
/** What is no obstacle: one stands on it, or it is overhead, or it is the Crown's own. */ const PLAIN = new Set(['slab', 'rib', 'crypt', 'crown', 'stairs', 'awning', 'spout', 'quay', 'dais']);

export class Arena {
  constructor(ctx) {
    this.ctx = ctx; const G = (this.G = ctx.convoy.get(ROOM)), D = G.def, C = D.crown; this.local = new Vector3(); this.handles = new Set();
    /** Its slabs, one to a bay: {id, x, z, box: [x0, z0, x1, z1]}. */ this.bays = D.stones.filter((s) => s.kind === 'slab').map((s) => ({ id: s.id, x: (s.box[0] + s.box[3]) / 2, z: (s.box[2] + s.box[5]) / 2, box: [s.box[0], s.box[2], s.box[3], s.box[5]] }));
    /** The places its chains can hang it over. */ this.rail = C.rail ?? [];
    /** How high its feet hang over the floor: asleep under the vault, going about (half a metre lower than its rail says: the saints stand on corbels over four of the places), with its canopy full. */ this.keel = { top: 11, up: C.keel.up - 0.5, low: 3.4 }; /** Its chains come down from winches that go along with it under the vault: how high, how far apart. */ this.tower = { y: FLOOR + 19.8, r: 6.2 };
  }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; } get melt() { return this.ctx.physics.melt; } get works() { return this.ctx.convoyArt ?? {}; }
  /** Player position in the frame of the crossing. */ player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  /** 'floor', 'crypt', or 'far' (not here at all). */ where() { const l = this.player(); if (Math.abs(l.x) > 28.2 || Math.abs(l.z) > 36.2) return 'far'; return l.y < FLOOR - 1.7 ? 'crypt' : 'floor'; }
  /** The bay (its slab, whole or gone) over or under a place, or null: that is granite. */ bay(x, z, pad = 0) { return this.bays.find(({ box: b }) => x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad) ?? null; }
  /** The bay whose middle is nearest. */ near(x, z, test = () => true) { let best = null, bd = 1e9; for (const b of this.bays) { const d = Math.hypot(b.x - x, b.z - z); if (d < bd && test(b)) { bd = d; best = b; } } return best; }
  /** Is there floor there now? */ holds(x, z) { return this.melt.holds(ROOM, x, z); }
  /** What the level is at a place for somebody at height y: the floor, or the crypt under it. */ ground(x, z, y = this.player().y) { return y < FLOOR - 1.7 || !this.holds(x, z) ? CRYPT : FLOOR; }
  /** Is that in the room? */ in(x, z, pad = 0) { return Math.abs(x) < EDGE[0] - pad && Math.abs(z) < EDGE[1] - pad; }
  /** Is there floor at a place with nothing standing on it? */
  clearAt(x, z, pad = 0.45, y = FLOOR) { if (!this.in(x, z) || (y === FLOOR && !this.holds(x, z))) return false; for (const c of this.G.colliders) if (c.enabled && c.solid !== false && !PLAIN.has(c.kind) && c.aabb.max.y > y + 0.35 && c.aabb.min.y < y + 1.6 && x > c.aabb.min.x - pad && x < c.aabb.max.x + pad && z > c.aabb.min.z - pad && z < c.aabb.max.z + pad) return false; return true; }
  /** Can one walk from here to there on what holds now? */ walk(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4); for (let i = 1; i <= n; i++) if (!this.clearAt(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.4)) return false; return true; }
  /** How far it is from the middle to the walls in a direction, but no further than a chain is long. */ reach(dx, dz) { return Math.min(34, dx ? 27 / Math.abs(dx) : 1e9, dz ? (dz > 0 ? 35 - MID[1] : 35 + MID[1]) / Math.abs(dz) : 1e9); }

  /** Can the player be hurt just now? */ safe() { const p = this.P; return !p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0; }
  /** Hurt the player once. True if it landed. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'crown_writ', type = 'melee' } = {}) {
    if (this.safe()) return false; const p = this.P, d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'crown', type, impulse: 5 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) p.knockback(push.clone()); return true;
  }
  /** Is there nothing solid between two places, seen from the first? */
  sees(ax, ay, az, bx, by, bz) { this.world(ax, ay, az, _p); this.world(bx, by, bz, _q); _d.subVectors(_q, _p); const len = _d.length(); if (len < 0.01) return true; _d.divideScalar(len); const h = this.ctx.physics.raycast(_p, _d, len - 0.02, { solidOnly: true, platforms: [this.G] }); return !h || h.collider?.kind === 'crown'; }

  // ── marks. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y + 0.04, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color: GOLD })); }
  strip(x0, z0, x1, z1, y, width, time) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, y + 0.04, z0), to: this.world(x1, y + 0.04, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color: GOLD })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
