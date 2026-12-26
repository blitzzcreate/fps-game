// If a boss module is missing or failed to load, these play its events on a timer so the campaign can still be finished.
import { Vector3 } from 'three';
export function* standIn(m, phase = 1) {
  const e = m.ctx.events, pos = new Vector3(-30, 14, -86); console.warn('[mission] boss not available, using a timed stand-in'); e.emit('boss:start', {});
  for (let p = phase; p <= 3; p++) { e.emit('boss:phase', { phase: p }); yield p === 2 ? 24 : 9; for (const name of { 1: ['pod_l', 'pod_r'], 2: ['arm'], 3: ['furnace'] }[p]) e.emit('boss:part', { name, pos }); }
  e.emit('boss:dying', { pos }); yield 4; e.emit('boss:dead', {});
}
/** The same for the Auditor. */
export function* standInAuditor(m, phase = 1) {
  const e = m.ctx.events, pos = m.ctx.convoy.get('casthouse').toWorld(new Vector3(0, 13, -10), new Vector3()); console.warn('[mission] auditor not available, using a timed stand-in'); e.emit('auditor:start', {});
  for (let p = phase; p <= 3; p++) { e.emit('auditor:phase', { phase: p }); yield 9; for (const name of { 1: ['truck_fl', 'truck_br'], 2: ['ram_l', 'ram_r'], 3: ['core'] }[p]) e.emit('auditor:part', { name, pos }); }
  e.emit('auditor:dying', { pos }); yield 5; e.emit('auditor:dead', {});
}
