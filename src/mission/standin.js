// If the boss module is missing or failed to load, this plays its events on a timer so the campaign can still be finished.
import { Vector3 } from 'three';
export function* standIn(m, phase = 1) {
  const e = m.ctx.events, pos = new Vector3(-30, 14, -86); console.warn('[mission] boss not available, using a timed stand-in'); e.emit('boss:start', {});
  for (let p = phase; p <= 3; p++) { e.emit('boss:phase', { phase: p }); yield p === 2 ? 24 : 9; for (const name of { 1: ['pod_l', 'pod_r'], 2: ['arm'], 3: ['furnace'] }[p]) e.emit('boss:part', { name, pos }); }
  e.emit('boss:dying', { pos }); yield 4; e.emit('boss:dead', {});
}
