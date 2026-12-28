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
/** And for Dispatch. */
export function* standInDispatch(m, phase = 1) {
  const e = m.ctx.events, pos = m.ctx.convoy.get('tower').toWorld(new Vector3(0, 15.6, -30.4), new Vector3()); console.warn('[mission] dispatch not available, using a timed stand-in'); e.emit('dispatch:start', {});
  for (let p = phase; p <= 3; p++) { e.emit('dispatch:phase', { phase: p }); for (const name of { 1: ['relay_1', 'relay_2', 'relay_3'], 2: ['feeder_l2', 'feeder_r2', 'feeder_l4', 'feeder_r4'], 3: ['core_1', 'core_2'] }[p]) { yield p === 2 ? 2.5 : p === 1 ? 3.5 : 5; e.emit('dispatch:part', { name, pos }); } yield 1.5; }
  e.emit('dispatch:dying', { pos }); yield 5; e.emit('dispatch:dead', {});
}
/** And for the Paymaster. */
export function* standInPaymaster(m, phase = 1) {
  const e = m.ctx.events, P = m.ctx.convoy.get('square'), pos = P.toWorld(new Vector3(0, 5, -13), new Vector3()); console.warn('[mission] paymaster not available, using a timed stand-in'); e.emit('paymaster:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('paymaster:phase', { phase: p }); if (p === 2) m._try(() => m.ctx.convoyArt.ropeway?.cut?.('square', 'e', 3), 'cut');
    for (const name of { 1: ['seal_l', 'seal_r', 'seal_top'], 2: ['knee_fl', 'knee_fr', 'knee_bl', 'knee_br'], 3: ['core_1', 'core_2'] }[p]) { yield p === 2 ? 2.5 : p === 1 ? 3.5 : 3; if (p === 3) for (const v of ['vent_s1', 'vent_s5', 'vent_s9']) m._try(() => m.ctx.convoyArt.vents?.burst?.('square', v), 'burst'); yield 2; e.emit('paymaster:part', { name, pos }); } yield 1.5;
  }
  e.emit('paymaster:dying', { pos }); yield 5; e.emit('paymaster:dead', {});
}
/** And for the Chairman. */
export function* standInChairman(m, phase = 1) {
  const e = m.ctx.events, P = m.ctx.convoy.get('boardroom'), pos = P.toWorld(new Vector3(0, 7, -30.4), new Vector3()); console.warn('[mission] chairman not available, using a timed stand-in'); e.emit('chairman:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('chairman:phase', { phase: p });
    for (const name of { 1: ['governor_g', 'governor_h', 'governor_j'], 2: ['wrist_l', 'elbow_l', 'wrist_r', 'elbow_r'], 3: ['core_1', 'core_2', 'core_3'] }[p]) {
      yield p === 1 ? (name === 'governor_j' ? 15 : 9) : p === 2 ? 6 : 4; if (p === 1) m._try(() => { const H = m.ctx.convoyArt.hoists, h = m.hoist('boardroom', name.at(-1)); if (h?.car) H.release(h.car, 'script'); }, 'drop'); if (p === 3) e.emit('chairman:stagger', { on: true }); yield p === 3 ? 5 : 2; e.emit('chairman:part', { name, pos }); if (p === 3) e.emit('chairman:stagger', { on: false });
    } yield 1.5;
  }
  e.emit('chairman:dying', { pos }); yield 8; e.emit('chairman:dead', {});
}
