// Small coroutine runner for attack patterns. Scripts are generators that advance only with simulation time:
//   const dt = yield;        wait one tick, get its length
//   yield 1.2;               wait that many seconds
//   yield () => cond;        wait until it is true
// stop() closes every script, so `finally` blocks are the place to put telegraphs and sounds away.
import { ease as E } from '../core/math.js';

export class Script {
  constructor(name = 'script') { this.name = name; this.jobs = new Set(); /** Seconds simulated by this runner. */ this.now = 0; this.dt = 0; }
  /** Start a generator. Returns a job with `done` and stop(). */
  run(gen) {
    const job = { gen, wait: null, done: false, busy: false, stop: () => { if (job.done) return; job.done = true; this.jobs.delete(job); if (!job.busy) this._close(gen); else job.close = true; } };
    this.jobs.add(job); this._step(job, 0); return job;
  }
  _close(gen) { try { gen.return?.(); } catch (e) { console.error(`[${this.name}] cleanup threw`, e); } }
  _step(job, dt) {
    job.busy = true; let r; try { r = job.gen.next(dt); } catch (e) { console.error(`[${this.name}] threw`, e); job.done = true; } job.busy = false;
    if (job.close) { this._close(job.gen); return; } if (job.done || r.done) { job.done = true; this.jobs.delete(job); return; } job.wait = r.value ?? null;
  }
  update(dt) {
    if (dt <= 0) return; this.now += dt; this.dt = dt;
    for (const job of [...this.jobs]) {
      if (job.done) continue; const w = job.wait;
      if (typeof w === 'number') { job.wait = w - dt; if (job.wait > 1e-6) continue; } else if (typeof w === 'function') { let ok = false; try { ok = w(); } catch (e) { console.error(`[${this.name}] condition threw`, e); ok = true; } if (!ok) continue; }
      this._step(job, dt);
    }
  }
  stop() { for (const j of [...this.jobs]) j.stop(); }
}

/** yield* tween(T, fn): calls fn(eased 0..1, seconds, dt) every tick for T seconds, ending exactly at 1. */
export function* tween(T, fn, e = E.inOutCubic) { let t = 0; fn(e(0), 0, 0); while (t < T) { const dt = yield; t = Math.min(T, t + dt); fn(e(T > 0 ? t / T : 1), t, dt); } }
/** Run several generators side by side inside one script; returns when all have finished. */
export function* all(...gens) {
  const list = gens.map((g) => ({ g, w: null, done: false })); const step = (l, dt) => { const r = l.g.next(dt); if (r.done) l.done = true; else l.w = r.value ?? null; }; for (const l of list) step(l, 0);
  try { while (list.some((l) => !l.done)) { const dt = yield; for (const l of list) { if (l.done) continue; if (typeof l.w === 'number') { l.w -= dt; if (l.w > 1e-6) continue; } else if (typeof l.w === 'function' && !l.w()) continue; step(l, dt); } } } finally { for (const l of list) if (!l.done) l.g.return?.(); }
}
