import { afterEach, describe, it, expect, vi } from 'vitest'; import { bootHeadless } from './helpers.js'; import { DEFAULTS } from '../src/core/settings.js'; import { Progress } from '../src/mission/progress.js';
afterEach(() => vi.unstubAllGlobals());
describe('reset game', () => {
  it('erases progress and settings, in memory and in storage, from the middle of a run', async () => {
    const m = new Map(); vi.stubGlobal('localStorage', { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
    const g = await bootHeadless('mission'), P = g.ctx.mission.progress; g.start('crane'); g.step(30); P.reach('crane', { time: 90 }); P.finish({ time: 100 }); P.reach('crane', { time: 5 }); g.ctx.settings.set('fov', 80); g.ctx.settings.set('difficulty', 'hard');
    g.pause(); g.wipe(); g.step(30);
    expect(g.state).toBe('menu'); expect(g.ctx.mission.checkpoint).toBe(null); for (const p of [P, new Progress(P.order)]) expect([p.last, p.furthest, p.finished, p.best, p.run]).toEqual([null, null, false, null, null]); expect(P.unlocked('crane')).toBe(false);
    for (const k in DEFAULTS) expect(g.ctx.settings[k], k).toBe(DEFAULTS[k]); expect(JSON.parse(m.get('hardpan.settings.v1'))).toEqual(DEFAULTS);
    g.start(); g.step(30); expect(g.state).toBe('playing');
  });
});
