// What the player has reached so far, kept in localStorage when it is available.
const KEY = 'hardpan.progress.v1';
const read = () => { try { const o = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
/**
 * Saves from before part two (no `v`): the game ended with Foreman then. Whoever had finished it finds all of part one open and can go on
 * at the crossing. Their best time was for half the way, so it is not carried over. A save in the middle of a run means the same as before.
 */
export const migrate = (o) => { if (o.v >= 2 || !(o.finished || o.last || o.furthest)) return o; if (o.last === 'ending') o.last = 'boss_3'; return o.finished ? { ...o, v: 2, last: o.last ?? 'crossing', furthest: 'crossing', finished: false, best: null, run: o.last ? o.run : null } : { ...o, v: 2 }; };
/** Best Night Shift: the highest round and the highest score, not necessarily of the same run. Kept apart from the campaign's progress. */
export class ShiftBest {
  constructor() { this.key = 'hardpan.shift.v1'; let o = null; try { o = JSON.parse(globalThis.localStorage?.getItem(this.key) ?? 'null'); } catch { /* unreadable: start over */ } this.best = Number.isFinite(o?.round) && Number.isFinite(o?.score) ? { round: o.round, score: o.score } : null; }
  /** Take a run into account. Returns the best there is now. */
  keep({ round, score }) { const b = this.best; if (!b || round > b.round || score > b.score) { this.best = { round: Math.max(round, b?.round ?? 0), score: Math.max(score, b?.score ?? 0) }; try { globalThis.localStorage?.setItem(this.key, JSON.stringify(this.best)); } catch { /* storage blocked */ } } return this.best; }
  /** onClear: a run that is being played is told that it no longer counts (run/index.js). */
  clear() { this.best = null; this.onClear?.(); try { globalThis.localStorage?.removeItem(this.key); } catch { /* storage blocked */ } }
}
export class Progress {
  constructor(order) { this.order = order; /** The endless mode's record. */ this.shift = new ShiftBest(); const o = migrate(read()); /** Last checkpoint of the current run, for "Continue". */ this.last = order.includes(o.last) ? o.last : null; /** Furthest checkpoint ever reached. */ this.furthest = order.includes(o.furthest) ? o.furthest : null; this.finished = !!o.finished; this.best = o.best && typeof o.best === 'object' ? o.best : null; this.run = o.run && typeof o.run === 'object' ? o.run : null; }
  reach(id, stats) { this.last = id; if (this.order.indexOf(id) > this.order.indexOf(this.furthest)) this.furthest = id; this.run = { ...stats }; this.save(); }
  finish(stats) { this.finished = true; this.last = null; this.run = null; this.furthest = this.order.at(-1); if (!this.best || stats.time < this.best.time) this.best = { ...stats }; this.save(); }
  unlocked(id) { return this.finished || this.order.indexOf(id) <= this.order.indexOf(this.furthest); }
  /** Forget everything, as if the game had never been played. */
  clear() { this.shift.clear(); this.last = this.furthest = this.best = this.run = null; this.finished = false; try { globalThis.localStorage?.removeItem(KEY); } catch { /* storage blocked */ } }
  save() { try { globalThis.localStorage?.setItem(KEY, JSON.stringify({ v: 2, last: this.last, furthest: this.furthest, finished: this.finished, best: this.best, run: this.run })); } catch { /* storage blocked */ } }
}
