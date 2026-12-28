// Decides who may attack. Robots ask for a token before they telegraph or fire; the shared budget keeps a big fight readable:
// a few attack, the others move, reload or lay low. Robots the player can not see have to wait longer for their turn.
import { TOKENS } from './types.js';

export class Director {
  constructor(sys) { this.sys = sys; this.held = new Map(); this.asked = new Map(); this.reset(); }
  reset() { this.held.clear(); this.asked.clear(); this.last = -9; this.t = 0; this.mercy = 0; this.pain = 0; this.peak = 0; }
  /** sys.ease (0..1, set by the mission) takes pressure off: at 1 a single rifle fires at a time on normal, two on hard. */
  get budget() { return Math.max(1.5, 1.5 + 2 * this.sys.ctx.difficulty.tempo - 2 * (this.sys.ease ?? 0)); }
  limit(kind) { const t = this.sys.ctx.difficulty.tempo; return Math.max(1, TOKENS[kind].max + (t > 1.1 && kind !== 'heavy' && kind !== 'snipe' ? 1 : 0) - ((this.sys.ease ?? 0) > 0.5 ? 1 : 0)); }
  used() { let s = 0; for (const k of this.held.values()) s += TOKENS[k].w; return s; }
  count(kind) { let n = 0; for (const k of this.held.values()) if (k === kind) n++; return n; }
  /** Player got hurt: a burst of pain buys a short pause so hits do not stack up unfairly. */
  hurt(amount) { this.pain += amount; if (this.pain > 34) { this.mercy = 1.1 / this.sys.ctx.difficulty.tempo; this.pain = 0; } }
  /** Ask for (or keep) a token. */
  ask(r, kind) {
    if (this.held.has(r)) return true; const p = this.sys.player; if (!p.alive || this.mercy > 0 || this.sys.ctx.game.cinematic) return false; let since = this.asked.get(r); if (since === undefined || this.t - since.last > 1.5) { since = { first: this.t, last: this.t }; this.asked.set(r, since); } since.last = this.t; const tempo = this.sys.ctx.difficulty.tempo;
    if (!r.onScreen && this.t - since.first < 1.7 / tempo) return false; if (this.t - this.last < 0.28 / tempo) return false; if (this.count(kind) >= this.limit(kind) || (this.held.size && this.used() + TOKENS[kind].w > this.budget)) return false;
    // Someone else has been waiting much longer for the same thing: let them go first.
    for (const [o, a] of this.asked) if (o !== r && o.alive && o.tokenKind === kind && this.t - a.last < 0.4 && since.first - a.first > 1.2) return false;
    this.held.set(r, kind); this.asked.delete(r); this.last = this.t; this.peak = Math.max(this.peak, this.held.size); return true;
  }
  /** Not ready this very moment (a lineman making way for a bucket), but keeps its place among those who wait. */
  queue(r) { const a = this.asked.get(r); if (a) a.last = this.t; else this.asked.set(r, { first: this.t, last: this.t }); }
  release(r) { this.held.delete(r); }
  forget(r) { this.held.delete(r); this.asked.delete(r); }
  update(dt) { this.t += dt; this.mercy = Math.max(0, this.mercy - dt); this.pain = Math.max(0, this.pain - dt * 22); }
}
