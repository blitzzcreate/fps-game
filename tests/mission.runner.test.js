import { describe, it, expect } from 'vitest'; import { Runner } from '../src/mission/runner.js'; import { errorsDuring } from './helpers.js';
const play = (r, seconds, dt) => { for (let t = 0; t < seconds - 1e-9; t += dt) r.update(dt); };
describe('mission runner', () => {
  it('keeps the same timing at any step size', () => {
    for (const dt of [1 / 240, 1 / 60, 1 / 20, 0.1, 0.35]) { const r = new Runner(), log = []; r.go(function* () { for (let i = 0; i < 10; i++) { yield 0.25; log.push(r.now); } }); play(r, 3, dt); expect(log.length).toBe(10); expect(Math.abs(log[9] - 2.5)).toBeLessThan(dt + 1e-6); }
  });
  it('waits for conditions, tasks and lists, and passes values back', () => {
    const r = new Runner(); let flag = 0, got = null; r.go(function* () { const a = yield () => flag; const t = r.go(function* () { yield 0.5; return 7; }); const b = yield t; const c = yield [r.go(function* () { yield 0.2; return 1; }), r.go(function* () { return 2; })]; got = [a, b, c]; });
    play(r, 1, 0.1); expect(got).toBe(null); flag = 5; play(r, 1, 0.1); expect(got).toEqual([5, 7, [1, 2]]); expect(r.tasks.size).toBe(0);
  });
  it('until() gives up after its time limit and race() cancels the losers', () => {
    const r = new Runner(), log = []; r.go(function* () { log.push(yield* r.until(() => false, 1)); log.push(yield* r.race({ slow: (function* () { try { yield 9; } finally { log.push('closed'); } })(), quick: 0.5 })); }); play(r, 2, 0.05); expect(log).toEqual([null, 'closed', 'quick']); expect(r.tasks.size).toBe(0);
  });
  it('cancelling a script cancels its children and runs finally blocks, even from inside', () => {
    const r = new Runner(), log = []; const t = r.go(function* () { r.go(function* () { try { yield 9; } finally { log.push('child'); } }); try { yield 9; } finally { log.push('parent'); } }); r.update(0.1); t.cancel(); expect(log).toEqual(['child', 'parent']); expect(r.tasks.size).toBe(0);
    r.go(function* () { try { yield 0.1; r.clear(); yield 1; log.push('never'); } finally { log.push('self'); } }); play(r, 2, 0.1); expect(log).toEqual(['child', 'parent', 'self']); expect(r.tasks.size).toBe(0);
  });
  it('does not advance while paused and survives a script that throws', async () => {
    const r = new Runner(); let n = 0; r.go(function* () { yield 0.1; n++; }); for (let i = 0; i < 50; i++) r.update(0); expect(n).toBe(0); const errs = await errorsDuring(() => { r.go(function* bad() { yield 0.1; throw new Error('x'); }); play(r, 1, 0.1); }); expect(errs.length).toBe(1); expect(n).toBe(1); expect(r.tasks.size).toBe(0);
  });
  it('a script that never waits cannot hang the page', () => { const r = new Runner(); r.go(function* () { for (;;) yield 0; }); r.update(0.1); r.update(0.1); expect(r.tasks.size).toBe(1); r.clear(); });
});
