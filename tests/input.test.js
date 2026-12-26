import { describe, it, expect } from 'vitest'; import { Input } from '../src/core/input.js';
/** Minimal document that lets a test fire events. */
const page = () => { const l = {}; const on = (n, f) => (l[n] ??= []).push(f); const doc = { addEventListener: on, defaultView: { addEventListener: on }, pointerLockElement: null }; const el = { ownerDocument: doc, addEventListener: on }; return { el, doc, fire: (n, e) => l[n]?.forEach((f) => f({ preventDefault() {}, ...e })) }; };
describe('input', () => {
  it('counts a key that was tapped and released between two frames, exactly once', () => { const p = page(), i = new Input({ sensitivity: 1 }); i.attach(p.el); p.fire('keydown', { code: 'KeyR' }); p.fire('keyup', { code: 'KeyR' }); i.poll(1 / 60); expect(i.pressed('reload')).toBe(true); i.poll(1 / 60); expect(i.down('reload')).toBe(false); expect(i.released('reload')).toBe(true); i.poll(1 / 60); expect(i.pressed('reload')).toBe(false); });
  it('holds a key until it is let go', () => { const p = page(), i = new Input({ sensitivity: 1 }); i.attach(p.el); p.fire('keydown', { code: 'KeyW' }); for (let k = 0; k < 5; k++) { i.poll(1 / 60); expect(i.move.y).toBe(1); } p.fire('keyup', { code: 'KeyW' }); i.poll(1 / 60); expect(i.move.y).toBe(0); });
  it('never listens to Ctrl', async () => { const { BINDINGS } = await import('../src/core/input.js'); expect(Object.values(BINDINGS).flat().some((c) => /Control/.test(c))).toBe(false); });
});
