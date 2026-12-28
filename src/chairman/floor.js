// The floor of the boardroom, as far as the Chairman moves it: which bays stand where, and the two halves of the table.
// The bays themselves (colliders, warnings, looks) belong to `convoyArt.bays`; this only remembers what has been asked of them. The halves of the table are moved here, from convoy.onTick(), before the player moves.
import { clamp } from '../core/math.js';
import { FLOOR } from './arena.js';

/** The rows of bays from the rear: the middle of each, z. */ export const ROW = [19, 13, 7, 1, -5, -11];
/** Bays: inner (next to the table) and outer, |x|. */ const COL = { a: 5.9, b: 10.5 };
/** How far each half of the table slides out: up to the edge of the bays, which is why the inner ones never rise while it is open. */ const SPLIT = 1.12, SPEED = 0.55;
/** Layouts for "Restructuring": level of the outer bays by row, left and right. The inner ones are the pit. */
export const PLANS = [[[0, 1.1, 0, 0, 1.1, 0], [0, 0, 1.1, 0, 0, 1.1]], [[1.1, 0, 0, 1.1, 0, 0], [0, 1.1, 0, 0, 1.1, 0]], [[0, 0, 1.1, 0, 0, 1.1], [1.1, 0, 0, 1.1, 0, 0]], [[0, 0, 0, -1, 1.1, 0], [0, 1.1, -1, 0, 0, 0]]];

export class Floor {
  constructor(b) { this.b = b; this.level = new Map(); this.off = this.to = 0; this.list = []; for (const [k, s] of [['l', -1], ['r', 1]]) ROW.forEach((z, i) => { for (const c of ['a', 'b']) { const name = `bay_${k}${i + 1}${c}`; this.list.push({ name, x: s * COL[c], z, side: k, row: i, inner: c === 'a' }); this.level.set(name, 0); } }); }
  init() { const { G } = this.b.arena; this.halves = [['table_l', -1], ['table_r', 1]].map(([n, s]) => ({ c: G.collider(n), s, x0: G.collider(n).center.x, name: n })); this.b.ctx.convoy.onTick((dt) => this._slide(dt)); }
  get api() { return this.b.ctx.convoyArt?.bays; }
  set(name, level, seconds = 0.8) { if (Math.abs(this.level.get(name) - level) < 0.02) return false; this.level.set(name, level); this.api?.set?.(name, level, seconds); return true; }
  /** The bay under a place, or null. */ under(x, z) { return this.list.find((q) => Math.abs(q.x - x) < 2.3 && Math.abs(q.z - z) < 3) ?? null; }
  /** Is a raised bay in the way of a drawer that comes along z from this side? */ blocked(side, z) { return this.list.some((q) => q.side === side && Math.abs(q.z - z) < 4 && this.level.get(q.name) > 0.1); }
  /** A layout for the whole floor. pit: the inner bays sink. */
  plan(i, pit = true) { const P = PLANS[i % PLANS.length]; let n = 0; for (const q of this.list) if (this.set(q.name, q.inner ? (pit && q.row > 0 && q.row < 5 ? -1 : 0) : P[q.side === 'l' ? 0 : 1][q.row], 1)) n++; return n; }
  /** Everything level again. rows: one row after another, from the rear. */
  settle(seconds = 0.8) { for (const q of this.list) this.set(q.name, 0, seconds); }
  settleRow(i, seconds = 0.8) { for (const q of this.list) if (q.row === i) this.set(q.name, 0, seconds); }
  open(on) { this.to = on ? SPLIT : 0; }
  /** Everything back at once; only a bay that somebody stands in or on goes back at a walking pace, or it would close over their head. */
  reset() {
    const l = this.b.arena.player(), on = (q) => Math.abs(q.x - l.x) < 2.8 && Math.abs(q.z - l.z) < 3.5 && Math.abs(l.y - FLOOR) < 3; if ([...this.level.values()].some((v) => v)) { if (this.api?.reset && !(this.b.here && this.list.some((q) => this.level.get(q.name) && on(q)))) this.api.reset(); else for (const q of this.list) this.api?.set?.(q.name, 0, 0.3); }
    for (const q of this.list) this.level.set(q.name, 0); this.to = this.off = 0; if (this.halves) this._place();
  }
  _slide(dt) { if (this.off === this.to || !this.b.here) return; this.off += clamp(this.to - this.off, -SPEED * dt, SPEED * dt); this._place(); }
  _place() { const { b } = this; for (const h of this.halves) { h.c.center.x = h.x0 + h.s * this.off; h.c.refresh(); const o = b.ctx.convoyArt?.node?.('boardroom', h.name); if (o) o.position.x = (h.rest ??= o.position.x) + h.s * this.off; } b.arena.G.refreshBounds(); }
}
