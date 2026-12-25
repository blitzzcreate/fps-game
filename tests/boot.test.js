import { describe, it, expect } from 'vitest'; import { bootHeadless, errorsDuring } from './helpers.js';
describe('boot', () => {
  it('runs a few seconds on stubs without errors', async () => {
    let g; const errs = await errorsDuring(async () => { g = await bootHeadless(''); g.start(); g.step(180); g.ctx.input.bot = { move: { x: 0, y: 1 }, down: { fire: true } }; g.step(60); g.respawn(); g.step(30); }); expect(errs).toEqual([]); expect(g.state).toBe('playing'); expect(g.ctx.player.body.platform.id).toBe('tail');
  });
});
