// Heaps of dropped salt: three pooled colliders a section. They rise out of the ground in a moment (lifting or shouldering aside whoever is in the way), stand as cover, and sink away.
import { Vector3 } from 'three';
export const HEAP = { life: 14, rise: 0.22, sink: 0.6 }; const NEAR = 1.5 /* a load that falls this close to a heap goes onto that heap instead of making another */;
export class Heaps {
  constructor(ctx, platforms) { this.ctx = ctx; /** On the ground now: [{platform (id), P, collider, base (Vector3, platform space), t: seconds left, age}] */ this.list = []; this.pool = new Map(platforms.map((P) => [P.id, P.colliders.filter((c) => c.kind === 'heap')])); }
  /** Run fn with the heaps of a section out of the way, for looking at the ground itself: loads never pile up into stairs. */
  without(P, fn) { const on = this.pool.get(P.id)?.filter((c) => c.enabled) ?? []; for (const c of on) c.enabled = false; try { return fn(); } finally { for (const c of on) c.enabled = true; } }
  /** base: where it lies, platform space. */
  add(P, base, life = HEAP.life) {
    const pool = this.pool.get(P.id); if (!pool?.length) return null; const mine = this.list.filter((h) => h.P === P), same = mine.find((h) => Math.hypot(h.base.x - base.x, h.base.z - base.z) < NEAR && Math.abs(h.base.y - base.y) < 0.6); if (same) { same.t = Math.max(same.t, life); if (same.age > HEAP.rise) same.age = HEAP.rise; this._pose(same); return same; }
    const c = pool.find((q) => !q.enabled) ?? this._take(mine.reduce((a, b) => (b.t < a.t ? b : a))), h = { platform: P.id, P, collider: c, base: base.clone(), t: life, age: 0 }; c.enabled = true; this.list.push(h); this._pose(h); P.refreshBounds(); return h;
  }
  _take(h) { this.remove(h); return h.collider; }
  remove(h) { const i = this.list.indexOf(h); if (i < 0) return false; this.list.splice(i, 1); const c = h.collider; c.enabled = false; c.center.set(...c.def.c); c.refresh(); h.P.refreshBounds(); return true; }
  _pose(h) { const c = h.collider, up = Math.min(1, 0.15 + (0.85 * h.age) / HEAP.rise), k = Math.min(up, Math.max(0.02, h.t / HEAP.sink)); c.center.set(h.base.x, h.base.y + c.half.y * (2 * k - 1), h.base.z); c.refresh(); }
  update(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const h = this.list[i], moving = h.age < HEAP.rise; h.t -= dt; h.age += dt; if (h.t <= 0) this.remove(h); else if (moving || h.t < HEAP.sink) { this._pose(h); if (moving && h.age >= HEAP.rise) h.P.refreshBounds(); } } }
  clear(id = null) { for (const h of [...this.list]) if (!id || h.platform === id) this.remove(h); }
}
/** Where something heavy that falls from `from` (world) comes to rest, in platform space. Small things on the ground (crates, stalls, sacks) are buried, not balanced on. */
export function ground(ctx, heaps, P, from, out = new Vector3()) {
  return heaps.without(P, () => {
    const h = ctx.physics.groundBelow(from, 40, { platforms: [P], salt: false }); if (!h) return P.toLocal(from, out).setY(P.colliders[0]?.aabb.max.y ?? 0); P.toLocal(h.point, out);
    if (h.collider && !/^(deck|house|arcade|dock|front)$/.test(h.collider.kind)) { const y = out.y; for (const [dx, dz] of RING) { _p.set(from.x + dx, from.y, from.z + dz); const q = ctx.physics.groundBelow(_p, 40, { platforms: [P], salt: false }); if (q && q.point.y - P.position.y < out.y && y - (q.point.y - P.position.y) < 1.5) out.y = q.point.y - P.position.y; } } return out;
  });
}
const _p = new Vector3(), RING = [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]];
