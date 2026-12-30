// What the player has reached so far, kept in localStorage when it is available.
const KEY = 'hardpan.progress.v1';
const read = () => { try { const o = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
/**
 * Saves from before a part was added (`v`: the number of parts there were). Whoever had finished the game finds all of it open and can go on where
 * the new part begins. Their best time was for a shorter way, so it is not carried over. A save in the middle of a run means the same as before.
 */
const NEXT = { 1: { from: 'crossing', last: 'boss_3' }, 2: { from: 'throat', last: 'brake' }, 3: { from: 'halt', last: 'master' }, 4: { from: 'lobby', last: 'whistle' }, 5: { from: 'landing', last: 'gavel' }, 6: { from: 'skiff', last: 'bell' }, 7: { from: 'wharf', last: 'settlement' }, 8: { from: 'mole', last: 'ebb' }, 9: { from: 'panfield', last: 'thaw' }, 10: { from: 'close', last: 'earth' } };
export const migrate = (o) => {
  if (!(o.finished || o.last || o.furthest)) return o; const v = o.v >= 2 ? o.v : 1, n = NEXT[v]; if (!n) return o; const last = o.last === 'ending' ? n.last : o.last; return migrate(o.finished ? { ...o, v: v + 1, last: last ?? n.from, furthest: n.from, finished: false, best: null, run: last ? o.run : null } : { ...o, v: v + 1, last });
};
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
  save() { try { globalThis.localStorage?.setItem(KEY, JSON.stringify({ v: 11, last: this.last, furthest: this.furthest, finished: this.finished, best: this.best, run: this.run })); } catch { /* storage blocked */ } }
}
