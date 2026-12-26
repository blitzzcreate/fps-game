// What the player has reached so far, kept in localStorage when it is available.
const KEY = 'hardpan.progress.v1';
const read = () => { try { const o = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
export class Progress {
  constructor(order) { this.order = order; const o = read(); /** Last checkpoint of the current run, for "Continue". */ this.last = order.includes(o.last) ? o.last : null; /** Furthest checkpoint ever reached. */ this.furthest = order.includes(o.furthest) ? o.furthest : null; this.finished = !!o.finished; this.best = o.best && typeof o.best === 'object' ? o.best : null; this.run = o.run && typeof o.run === 'object' ? o.run : null; }
  reach(id, stats) { this.last = id; if (this.order.indexOf(id) > this.order.indexOf(this.furthest)) this.furthest = id; this.run = { ...stats }; this.save(); }
  finish(stats) { this.finished = true; this.last = null; this.run = null; this.furthest = this.order.at(-1); if (!this.best || stats.time < this.best.time) this.best = { ...stats }; this.save(); }
  unlocked(id) { return this.finished || this.order.indexOf(id) <= this.order.indexOf(this.furthest); }
  /** Forget everything, as if the game had never been played. */
  clear() { this.last = this.furthest = this.best = this.run = null; this.finished = false; try { globalThis.localStorage?.removeItem(KEY); } catch { /* storage blocked */ } }
  save() { try { globalThis.localStorage?.setItem(KEY, JSON.stringify({ last: this.last, furthest: this.furthest, finished: this.finished, best: this.best, run: this.run })); } catch { /* storage blocked */ } }
}
