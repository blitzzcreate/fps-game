// Radio lines, one at a time. Lines wait in a queue by priority, never overlap, and are dropped when they have become stale.
import script from './script.json';

export const LINES = new Map(script.lines.map((l) => [l.id, l]));
/** bark: reactions that only make sense right now. banter: nice to have. story: must be heard. urgent: cuts off barks and banter. key: what the Chairman opens an item with; goes before everything that is waiting, and waits as long as it takes. */
export const PRIORITY = { bark: 0, banter: 1, story: 2, urgent: 3, key: 4 };
const STALE = [0.6, 8, 16, 25, Infinity]; // seconds a line may wait for its turn, by priority
const GAP = 0.3;                // silence between two lines

/** Reading time when there is no voice file. */
export const estimate = (text) => Math.min(9, Math.max(1.3, 0.7 + text.split(/\s+/).length * 0.31 + (text.match(/[.!?]/g)?.length ?? 0) * 0.18));

export class Dialogue {
  constructor(ctx) { this.ctx = ctx; this.queue = []; this.current = null; this.silence = 0; this.heard = new Set(); }
  /**
   * Queue a line. opts: {priority='story', delay=0 seconds, wait=seconds before it is dropped, once=true to say it only once per run}.
   * Returns a handle with `done`, so a script can `yield` it.
   */
  say(id, { priority = 'story', delay = 0, wait, once = false, beat = null } = {}) {
    const line = LINES.get(id), p = PRIORITY[priority]; const h = { id, line, p, delay, beat, left: 0, waited: 0, limit: wait ?? STALE[p], done: false, started: false, spoken: false };
    if (!line) { console.warn(`[mission] unknown line "${id}"`); h.done = true; return h; }
    if (once && (this.heard.has(id) || this.queue.some((q) => q.id === id) || this.current?.id === id)) { h.done = true; return h; }
    this.queue.push(h); if (p >= PRIORITY.urgent && delay === 0) { for (const q of this.queue) if (q.p < PRIORITY.story) this._finish(q); this.queue = this.queue.filter((q) => !q.done); if (this.current && this.current.p < PRIORITY.story) this._cut(); } return h;
  }
  get busy() { return !!this.current || this.queue.length > 0; }
  /** dt: seconds of real time, 0 while paused. Speech does not slow down in slow motion. */
  update(dt) {
    if (dt <= 0) return;
    if (this.current) { this.current.left -= dt; if (this.current.left <= 0) { const c = this.current; this.current = null; this.silence = GAP; this._finish(c); } }
    else this.silence -= dt;
    let best = null;
    for (const q of this.queue) { if (q.delay > 0) { q.delay -= dt; continue; } if ((q.waited += dt) > q.limit) { this._finish(q); continue; } if (!best || q.p > best.p) best = q; }
    if (this.queue.some((q) => q.done)) this.queue = this.queue.filter((q) => !q.done);
    if (best && !best.done && !this.current && this.silence <= 0) { this.queue.splice(this.queue.indexOf(best), 1); this._start(best); }
  }
  _start(h) {
    const { id, speaker, text } = h.line; let dur = 0; try { dur = this.ctx.audio?.voice?.(id) || 0; } catch (e) { console.error('[mission] voice failed', e); }
    h.left = h.dur = dur > 0 ? dur + 0.15 : estimate(text); h.started = h.spoken = true; this.current = h; this.heard.add(id);
    this.ctx.events.emit('dialogue', { id, speaker, text, dur: h.left }); this.ctx.ui?.subtitle?.(speaker, text, h.left + 0.25);
  }
  /** The player has moved on: drop what is still queued from earlier beats. */
  prune(beat) { for (const q of this.queue) if (q.beat && q.beat !== beat) this._finish(q); this.queue = this.queue.filter((q) => !q.done); }
  _finish(h) { h.done = true; }
  _cut() { const c = this.current; this.current = null; this.silence = 0.12; if (c) this._finish(c); this.ctx.audio?.stopVoice?.(); this.ctx.ui?.subtitle?.(null); }
  /** Drop everything, for example on death or when a cutscene is skipped. */
  clear() { for (const q of this.queue) this._finish(q); this.queue.length = 0; if (this.current) this._cut(); this.silence = 0; }
}
