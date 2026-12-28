// Where things are in Number One Pit, how the player is put aside before something solid appears, and the amber plates.
import { Object3D, Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { footed } from '../office/strike.js';
export const TRAIN = 6; const _l = new Vector3(), _w = new Vector3();

/** The districts, and which of them a world point is in. */
export class Place {
  constructor(ctx) { this.ctx = ctx; this.Ps = ctx.convoy.trainCars(TRAIN); this.targets = []; this.uses = []; this.taken = null; }
  get on() { return this.ctx.convoy.train === TRAIN; }
  district(p) { return this.on ? this.Ps.find((P) => Math.abs(p.z - P.position.z) <= P.size[2] / 2 && Math.abs(p.x) <= P.size[0] / 2) ?? null : null; }
  emit(name, e) { this.ctx.events.emit(name, e); }

  /** Something amber (0.5 m) that a hit of the player's works. live(): is it there? hit(): what it does; false if it would not. */
  plate(P, name, pos, live, hit, more = {}) {
    const node = new Object3D(); node.name = name; node.position.copy(pos); P.object3D.add(node);
    const t = { id: `pit:${P.id}:${name}`, team: TEAM.NEUTRAL, kind: 'plate', alive: true, root: node, platform: P, radius: 0.5, blastRadius: 0.3, hitboxes: [{ node, type: 'sphere', c: [0, 0, 0], r: 0.27, zone: 'plate', mult: 0, surface: 'metal' }], live, aimPoint: (o) => P.toWorld(node.position, o), onDamage: (i) => ({ dealt: 0, killed: false, blocked: i.team === TEAM.PLAYER && hit(i) === false }), ...more };
    this.targets.push(t); node.updateWorldMatrix(true, false); return node;
  }
  use(u) { this.uses.push(u); }
  /** Plates and boxes are known to the rest of the game only while the pit is on stage. */
  staff(on) {
    const { combat, interact } = this.ctx; if (on) for (const t of this.targets) t.root.updateWorldMatrix(true, false); this.refresh(); if (on === !!this.taken) return;
    if (on) { for (const t of this.targets) combat?.register(t); this.taken = this.uses.map((u) => interact?.add(u)); } else { for (const t of this.targets) combat?.unregister(t); for (const off of this.taken) off?.(); this.taken = null; }
  }
  /** A plate that is gone stops no bullets. */
  refresh() { for (const t of this.targets) t.alive = t.platform.enabled && t.live(); }
}

/** Is there room for the player at x, y, z (platform space)? Leaves the world point in _w. */
const fits = (ctx, b, P, x, y, z) => !ctx.physics.overlapsCapsule(P.toWorld(_w.set(x, y + 0.02, z), _w), b.radius, b.height, 0.03);
/** Put the player down at the nearest of some points [x, z] (platform space) where there is room, at their own height or on the floor `y`. False if there is none. */
export function shift(ctx, P, spots, y) {
  const b = footed(ctx); if (!b) return true; P.toLocal(b.pos, _l); const { x, y: h, z } = _l, near = spots.map(([a, c]) => [a, c, Math.hypot(a - x, c - z)]).sort((p, q) => p[2] - q[2]);
  for (const [a, c] of near) for (const k of [h, y]) if (fits(ctx, b, P, a, k, c)) { b.pos.copy(_w); return true; } return false;
}
/** Is l inside a rectangle [x0, z0, x1, z1], give or take pad? */
export const within = (r, l, pad = 0) => l.x > r[0] - pad && l.x < r[2] + pad && l.z > r[1] - pad && l.z < r[3] + pad;
/** The way out of a rectangle for the player at l: a level unit vector to the nearest side where there is room for them. */
export function exit(ctx, P, r, l, floor) {
  const b = footed(ctx), g = (b?.radius ?? 0.35) + 0.1, { x, z } = l, y = Math.max(l.y, floor), all = [[x - r[0], -1, 0, r[0] - g, z], [r[2] - x, 1, 0, r[2] + g, z], [z - r[1], 0, -1, x, r[1] - g], [r[3] - z, 0, 1, x, r[3] + g]].sort((p, q) => p[0] - q[0]);
  const s = (b && all.find((a) => fits(ctx, b, P, a[3], y, a[4]))) || all[0]; return new Vector3(s[1], 0, s[2]);
}
