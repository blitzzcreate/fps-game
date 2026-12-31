// What the player has reached so far, kept in localStorage when it is available.
const KEY = 'hardpan.progress.v1';
const read = () => { try { const o = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
/**
 * Saves from before a part was added (`v`: the number of parts there were). Whoever had finished the game finds all of it open and can go on where
 * the new part begins. Their best time was for a shorter way, so it is not carried over. A save in the middle of a run means the same as before.
 */
const NEXT = { 1: { from: 'crossing', last: 'boss_3' }, 2: { from: 'throat', last: 'brake' }, 3: { from: 'halt', last: 'master' }, 4: { from: 'lobby', last: 'whistle' }, 5: { from: 'landing', last: 'gavel' }, 6: { from: 'skiff', last: 'bell' }, 7: { from: 'wharf', last: 'settlement' }, 8: { from: 'mole', last: 'ebb' }, 9: { from: 'panfield', last: 'thaw' }, 10: { from: 'close', last: 'earth' } }; // 11 to 12 needs nothing: part twelve is a campaign of its own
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
/**
 * Two campaigns share one save (version 12): the first ends at `ending`, the second begins at SECOND and is open from the first run. `last` and `run` are the run that is being played, in whichever of the two ("Continue" goes there), `kept` {last, run} the one of the other, set aside until it is gone on with or this one is finished;
 * furthest, finished and best are the first one's, `second` has the same three for the second. Neither opens anything of the other.
 */
/** The first checkpoint of the second campaign. */ export const SECOND = 'afterdeck';
export class Progress {
  constructor(order) {
    this.order = order; const cut = order.indexOf(SECOND); this._one = cut < 0 ? order : order.slice(0, cut); this._two = cut < 0 ? [] : order.slice(cut); /** The endless mode's record. */ this.shift = new ShiftBest(); const o = migrate(read()), obj = (x) => (x && typeof x === 'object' ? x : null), q = obj(o.second) ?? {}; /** Last checkpoint of the current run, for "Continue". */ this.last = order.includes(o.last) ? o.last : null; /** Furthest checkpoint ever reached. */ this.furthest = this._one.includes(o.furthest) ? o.furthest : null; this.finished = !!o.finished; this.best = obj(o.best); this.run = obj(o.run);
    /** The second campaign: {furthest, finished, best}. */ this.second = { furthest: this._two.includes(q.furthest) ? q.furthest : null, finished: !!q.finished, best: obj(q.best) };
    /** The run of the other campaign, if there is one. */ const k = obj(o.kept); this.kept = k && order.includes(k.last) && this.last && this.isSecond(k.last) !== this.isSecond(this.last) ? { last: k.last, run: obj(k.run) } : null;
  }
  /** Is this checkpoint one of the second campaign? */ isSecond(id) { return this._two.includes(id); }
  /** The run that has got to this checkpoint, and is of its campaign, or null. */ runAt(id) { return this.last === id ? this.run : this.kept?.last === id ? this.kept.run : null; }
  reach(id, stats) { const two = this.isSecond(id); if (this.last && this.isSecond(this.last) !== two) this.kept = { last: this.last, run: this.run }; this.last = id; const q = two ? this.second : this, l = two ? this._two : this._one; if (l.indexOf(id) > l.indexOf(q.furthest)) q.furthest = id; this.run = { ...stats }; this.save(); }
  /** A campaign is through: the second one if `second`. */
  finish(stats, second = false) { const q = second ? this.second : this, l = second ? this._two : this._one; q.finished = true; const o = this.kept; this.last = o?.last ?? null; this.run = o?.run ?? null; this.kept = null; q.furthest = l.at(-1); if (!q.best || stats.time < q.best.time) q.best = { ...stats }; this.save(); }
  unlocked(id) { return this.isSecond(id) ? this.second.finished || this._two.indexOf(id) <= Math.max(0, this._two.indexOf(this.second.furthest)) : this.finished || this._one.indexOf(id) <= this._one.indexOf(this.furthest); }
  /** Forget everything, as if the game had never been played. */
  clear() { this.shift.clear(); this.last = this.furthest = this.best = this.run = this.kept = null; this.finished = false; this.second = { furthest: null, finished: false, best: null }; try { globalThis.localStorage?.removeItem(KEY); } catch { /* storage blocked */ } }
  save() { try { globalThis.localStorage?.setItem(KEY, JSON.stringify({ v: 12, last: this.last, furthest: this.furthest, finished: this.finished, best: this.best, run: this.run, kept: this.kept, second: this.second })); } catch { /* storage blocked */ } }
}
