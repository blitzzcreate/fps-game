// Coroutines for mission scripts. They advance only when update(dt) is called, so scripts behave the same at any step size,
// in slow motion, while paused and in headless tests, and a reset can stop everything in one call.
//
//   function* door(m) { yield 2; yield () => m.on('crane'); yield m.say('lark_door'); const w = yield* m.race({ a: scriptA(m), late: 10 }); }
//
// A script may yield:
//   number      wait that many simulation seconds (what is left of a long tick carries over to the next wait)
//   function    wait until it returns something truthy; that value is the result of the yield
//   object      anything with a `done` flag: a Task, a dialogue line, a camera shot; `result` is the result of the yield
//   array       wait until every one of these objects is done
//   nothing     wait for the next tick
const NEXT = { next: true };

export class Task {
  constructor(runner, gen, name, parent) { this.runner = runner; this.gen = gen; this.name = name; this.parent = parent; this.children = new Set(); this.done = false; this.cancelled = false; this.result = undefined; this.wait = null; this.running = false; parent?.children.add(this); }
  /** Stop this task and everything it started. `finally` blocks in the script still run. */
  cancel() {
    if (this.done || this.cancelled) return; this.cancelled = true; for (const c of [...this.children]) c.cancel();
    if (!this.running) this._end(true); // a task that cancels itself is closed by the runner once it yields
  }
  _end(close) { if (this.done) return; this.done = true; if (close) { try { this.gen.return?.(); } catch (e) { this.runner.report(this, e); } } for (const c of [...this.children]) c.cancel(); this.children.clear(); this.parent?.children.delete(this); this.runner.tasks.delete(this); }
}

export class Runner {
  constructor() { this.tasks = new Set(); /** Simulation seconds since creation. */ this.now = 0; this.current = null; this.errors = 0; }
  /** Start a script (generator or generator function). It runs at once up to its first yield and belongs to the script that started it. */
  go(script, name = script?.name || 'script', { detached = false } = {}) { const gen = typeof script === 'function' ? script() : script; const t = new Task(this, gen, name, detached ? null : this.current); this.tasks.add(t); this._run(t, undefined, 0); return t; }
  update(dt) { if (dt <= 0) return; this.now += dt; for (const t of [...this.tasks]) if (!t.done && !t.cancelled) this._poll(t, dt); }
  /** Cancel everything. */
  clear() { for (const t of [...this.tasks]) t.cancel(); }
  report(task, e) { this.errors++; console.error(`[mission] script "${task.name}" threw`, e); }

  _poll(t, credit) {
    const w = t.wait;
    if (typeof w === 'number') { const left = w - credit; if (left > 1e-7) { t.wait = left; return; } this._run(t, undefined, -left); }
    else if (w === NEXT) this._run(t, undefined, 0);
    else { const v = this._ready(t, w); if (v !== NEXT) this._run(t, v, 0); }
  }
  /** Value a wait resolved to, or NEXT while it is still pending. */
  _ready(t, w) { if (typeof w === 'function') { let v; try { v = w(); } catch (e) { this.report(t, e); return undefined; } return v ? v : NEXT; } if (Array.isArray(w)) return w.every((x) => !x || x.done) ? w.map((x) => x?.result) : NEXT; return w.done ? w.result : NEXT; }
  /** Resume a script and keep going while its waits are already over. */
  _run(t, value, credit) {
    for (let guard = 0; guard < 500; guard++) {
      const prev = this.current; let r; this.current = t; t.running = true;
      try { r = t.gen.next(value); } catch (e) { this.report(t, e); t.running = false; this.current = prev; return t._end(false); }
      t.running = false; this.current = prev; if (t.cancelled) return t._end(true); if (r.done) { t.result = r.value; return t._end(false); }
      const w = r.value;
      if (w === undefined || w === null) { t.wait = NEXT; return; }
      if (typeof w === 'number') { if (w > credit + 1e-7) { t.wait = w - credit; return; } credit = Math.max(0, credit - w); value = undefined; continue; }
      t.wait = w; const v = this._ready(t, w); if (v === NEXT) return; value = v; credit = 0;
    }
    t.wait = NEXT; // a script that never really waits gets one round per tick instead of hanging the page
  }

  // ── helpers used with yield* ──
  /** Wait for a condition, but no longer than `seconds`. Returns its value, or null when time ran out. */
  *until(pred, seconds = Infinity) { const end = this.now + seconds; const v = yield () => { const x = pred(); return x ? { x } : this.now >= end ? { x: null } : 0; }; return v.x; }
  /** Run several scripts, conditions or timers side by side; the first to finish wins (its key is returned) and the rest are cancelled. */
  *race(entries) {
    const list = Object.entries(entries).map(([key, e]) => ({ key, e: typeof e === 'object' && typeof e?.next === 'function' ? this.go(e, `race:${key}`) : e, end: typeof e === 'number' ? this.now + e : 0 })); const own = list.filter((l) => l.e instanceof Task);
    try { return yield () => { for (const l of list) { if (typeof l.e === 'number' ? this.now >= l.end - 1e-7 : typeof l.e === 'function' ? l.e() : l.e.done) return l.key; } return 0; }; } finally { for (const l of own) l.e.cancel(); }
  }
}
