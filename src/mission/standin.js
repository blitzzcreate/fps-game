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
/** And for Number One. The roof, the main and the drum's bay do what they would do in the fight. */
export function* standInNumberOne(m, phase = 1) {
  const e = m.ctx.events, A = m.ctx.convoyArt, P = m.ctx.convoy.get('face'), pos = P.toWorld(new Vector3(0, 1.6, -29.5), new Vector3()), part = (name, at = pos) => e.emit('numberone:part', { name, pos: at }), ring = (count, pattern, id) => e.emit('numberone:bells', { count, pattern, id }), open = (on) => e.emit('numberone:stagger', { on }), props = (fn, what) => m._try(() => fn(A.props), what); console.warn('[mission] numberone not available, using a timed stand-in'); e.emit('numberone:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('numberone:phase', { phase: p }); ring(...{ 1: [3, [3], 'pit_boss_1'], 2: [4, [2, 2], 'pit_boss_2'], 3: [9, [9], 'pit_boss_3'] }[p]);
    if (p === 1) for (const i of [1, 2, 3]) { const down = () => A.props?.get?.('face', `p${i}`)?.state !== 'up'; yield* m.until(down, i === 3 ? 15 : 9); if (!down()) props((R) => R?.release?.('face', `p${i}`, 'script'), 'roof'); yield 2.2; part(`pump_${i}`, P.markerWorld(`pump_${i}`)); if (i === 1) ring(6, [3, 3], 'pit_p1'); }
    if (p === 2) { m.main('face', false, 1); for (const name of ['knuckle_l', 'slew_l', 'knuckle_r', 'slew_r']) { yield 5; props((R) => R?.release?.('face', { knuckle_l: 'f5', slew_l: 'f3', knuckle_r: 'f8', slew_r: 'f12' }[name], 'script'), 'roof'); yield 2.4; part(name); if (name === 'slew_l') ring(2, [2], 'pit_p2'); } }
    if (p === 3) { m.main('face', true, 1); for (let i = 1; i <= 3; i++) { yield* m.until(() => A.props?.get?.('face', 'k')?.state === 'down', 5); open(true); yield 5; part(`core_${i}`); open(false); props((R) => R?.set?.('face', 'k'), 'king prop'); } }
    yield 1.5;
  }
  e.emit('numberone:dying', { pos }); yield 7.5; ring(2, [1, 1], 'pit_die'); yield 2.5; e.emit('numberone:dead', {});
}
/** And for the Underwriter. The cells do what they would do in the fight, and the skiff flies her round. If the player will not board she comes for them again: nobody is left standing at the rail. */
export function* standInUnderwriter(m, phase = 1) {
  const e = m.ctx.events, A = m.ctx.convoyArt, S = m.ctx.convoy.skiff, P = m.ctx.convoy.get('bow'), pos = P.markerWorld('underwriter_eye'), part = (name, at = pos) => e.emit('underwriter:part', { name, pos: at }), open = (name, on, at, time = 5) => e.emit('underwriter:open', { name, on, time, pos: at }), vent = (id) => m._try(() => A.cells?.vent?.('bow', id, 'script'), 'vent'), blown = (id) => { const s = m.cell('bow', id)?.state; return s === 'venting' || s === 'slack'; }; console.warn('[mission] underwriter not available, using a timed stand-in'); e.emit('underwriter:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('underwriter:phase', { phase: p });
    if (p === 1) for (const [side, k] of [['l', 1], ['r', 1], ['l', 2], ['r', 2]]) { const cells = side === 'l' ? ['c1', 'c3'] : ['c2', 'c4'], at = P.markerWorld(`pan_${side}`); if (!(yield* m.until(() => cells.some(blown), 9))) { vent(cells[k - 1]); yield 1.6; } e.emit('underwriter:tip', { side, pos: at }); open(`link_${side}${k}`, true, at); yield 4; open(`link_${side}${k}`, false, at); part(`link_${side}${k}`, at); yield 0.6; }
    if (p === 2) {
      if (!S.aboard) { yield () => S.state !== 'catching' && !m.ctx.player.overboard; S.dock('bow_r'); } yield () => S.aboard; yield 0.8; S.fly('orbit'); for (let i = 1; i <= 4; i++) { const at = P.markerWorld(`door_${i}`), cell = `h${i}`; yield 5; if (!(yield* m.until(() => blown(cell), 7))) vent(cell); open(`door_${i}`, true, at, 3.5); yield 3.4; open(`door_${i}`, false, at); part(`door_${i}`, at); }
      yield () => S.state !== 'catching' && !m.ctx.player.overboard; const on = S.aboard ? S.platform.toLocal(m.ctx.player.body.pos, new Vector3()) : null; S.dock('bow_r'); if (on) m.ctx.player.teleport(S.platform.toWorld(on, new Vector3()), m.ctx.player.yaw, m.ctx.player.pitch);
    }
    if (p === 3) for (let i = 1; i <= 3; i++) { yield 5; e.emit('underwriter:stagger', { on: true }); open('seal', true, P.markerWorld('underwriter_head')); yield 4; e.emit('underwriter:stagger', { on: false }); open('seal', false, pos); part(`core_${i}`); } yield 1.2;
  }
  e.emit('underwriter:dying', { pos }); yield 10; e.emit('underwriter:dead', {});
}
/** And for the Receiver. The basin does what it would do in the fight, so the barge comes up and the cocks lie dry. */
export function* standInReceiver(m, phase = 1) {
  const e = m.ctx.events, P = m.ctx.convoy.get('harbour'), pos = P.markerWorld('receiver_eye'), at = (n) => P.markerWorld(n), part = (name) => e.emit('receiver:part', { name, pos: at(name) }), open = (name, on, time = 5) => e.emit('receiver:open', { name, on, time, pos: at(name) }), low = () => m.pound('harbour', 'h1')?.state === 'low'; console.warn('[mission] receiver not available, using a timed stand-in'); e.emit('receiver:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('receiver:phase', { phase: p });
    if (p === 1) for (const i of [1, 2, 3, 4]) { if (!(yield* m.until(low, 9))) { m.sluice('harbour', 'h_sea'); yield* m.until(low, 9); } open(`cock_${i}`, true); yield 3; open(`cock_${i}`, false); part(`cock_${i}`); yield 0.6; }
    if (p === 2) for (const i of [1, 2, 3]) { m.poundTo('harbour', 'h1', 'low'); e.emit('receiver:cycle', { to: 'low', time: 3 }); yield 7; m.poundTo('harbour', 'h1', 'high'); e.emit('receiver:cycle', { to: 'high', time: 3 }); open(`pump_${i}`, true, 3); yield 4; open(`pump_${i}`, false); part(`pump_${i}`); yield 2; }
    if (p === 3) { m.poundTo('harbour', 'h1', 'high'); m.holdPound('harbour', 'h1', true); for (let i = 1; i <= 3; i++) { yield 5; e.emit('receiver:stagger', { on: true }); open('drum', true); yield 4; e.emit('receiver:stagger', { on: false }); open('drum', false); } part('drum'); } yield 1.2;
  }
  e.emit('receiver:dying', { pos }); yield 10; e.emit('receiver:dead', {});
}
/** And for the Trustee. The hoppers and the pond do what they would do in the fight. */
export function* standInTrustee(m, phase = 1) {
  const e = m.ctx.events, P = m.ctx.convoy.get('pond'), pos = P.markerWorld('trustee_eye'), at = (n) => P.markerWorld(n), part = (name) => e.emit('trustee:part', { name, pos: at(name) }), open = (name, on, time = 5) => e.emit('trustee:open', { name, on, time, pos: at(name) }), all = P.def.hoppers.map((h) => h.id), run = (on) => { for (const id of all) m.runHopper('pond', id, on); }; console.warn('[mission] trustee not available, using a timed stand-in'); e.emit('trustee:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('trustee:phase', { phase: p }); if (p !== 2) m.holdSheet('pond', 'p1', false);
    if (p === 1) for (const i of [1, 2, 3, 4]) { let hit = false; const off = e.on('hopper:drop', (q) => { if (q.platform === 'pond') hit = true; }); try { if (!(yield* m.until(() => hit, 9))) { m.dropSalt('pond', all.find((id) => m.hopper('pond', id)?.state === 'full') ?? all[0]); yield* m.until(() => hit, 3); } } finally { off(); } open(`runner_${i}`, true); yield 3; open(`runner_${i}`, false); part(`runner_${i}`); yield 0.6; }
    if (p === 2) { if (m.sheet('pond', 'p1')?.state !== 'ice') m.sheetTo('pond', 'p1', 'ice'); m.holdSheet('pond', 'p1', true, { block: true }); run(true); for (const i of [1, 2, 3]) { yield 5; open(`coil_${i}`, true, 4); yield 4; open(`coil_${i}`, false); part(`coil_${i}`); if (i < 3) { e.emit('trustee:snap', { stage: 'warn', time: 1.6, pos }); yield 1.6; e.emit('trustee:snap', { stage: 'blow', time: 0, pos }); } } run(false); }
    if (p === 3) for (let i = 1; i <= 3; i++) { yield 5; e.emit('trustee:stagger', { on: true }); open('drum', true); yield 4; e.emit('trustee:stagger', { on: false }); open('drum', false); } yield 1.2;
  }
  e.emit('trustee:dying', { pos }); yield 10; e.emit('trustee:dead', {});
}
/** And for the Charge. The pans do what they would do in the fight. */
export function* standInCharge(m, phase = 1) {
  const e = m.ctx.events, A = m.ctx.convoyArt, P = m.ctx.convoy.get('beds'), pos = P.markerWorld('charge_eye'), at = (n) => P.markerWorld(n), part = (name) => e.emit('charge:part', { name, pos: at(name) }), open = (name, on, time = 5) => e.emit('charge:open', { name, on, time, pos: at(name) }), live = (test = () => true) => { let hit = false; const off = e.on('pan:live', (q) => { if (q.platform === 'beds' && q.on && test(q.pan)) hit = true; }); return { is: () => hit, off }; }, fire = (id) => m._try(() => A.bars?.fire?.('beds', id, 'script'), 'bar'); console.warn('[mission] charge not available, using a timed stand-in'); e.emit('charge:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('charge:phase', { phase: p }); m.rain(p === 3);
    if (p === 1) for (const i of [1, 2, 3, 4]) { const q = live(); try { if (!(yield* m.until(q.is, 9))) { fire(['b_n1', 'b_n3', 'b_n9', 'b_n7'][i - 1]); yield* m.until(q.is, 3); } } finally { q.off(); } open(`string_${i}`, true); yield 3; open(`string_${i}`, false); part(`string_${i}`); yield 0.6; }
    if (p === 2) for (const i of [1, 2, 3]) { const pan = P.marker(`tier_${i}`).pan, q = live((id) => id === pan); try { if (!(yield* m.until(q.is, 9))) { m.panTo('beds', pan, 'wet'); yield 1.2; fire(['b_n7', 'b_n5', 'b_n3'][i - 1]); yield* m.until(q.is, 4); } } finally { q.off(); } open(`tier_${i}`, true, 4); yield 4; open(`tier_${i}`, false); part(`tier_${i}`); if (i < 3) { e.emit('charge:surge', { stage: 'warn', time: 1.2, pos }); yield 1.2; e.emit('charge:surge', { stage: 'blow', time: 0, pos }); } }
    if (p === 3) for (let i = 1; i <= 3; i++) { e.emit('charge:sweep', { pans: P.def.pans.map((q) => q.id), time: 1.2 }); yield 5; e.emit('charge:stagger', { on: true }); open('fuse', true); yield 4; e.emit('charge:stagger', { on: false }); open('fuse', false); } yield 1.2;
  }
  e.emit('charge:dying', { pos }); yield 10; e.emit('charge:dead', {});
}
/** And for the Crown. The water does what it would do in the fight, and in the end the roof is off. */
export function* standInCrown(m, phase = 1) {
  const e = m.ctx.events, A = m.ctx.convoyArt, P = m.ctx.convoy.get('crossing'), pos = P.markerWorld('crown_eye'), at = (n) => P.markerWorld(n), part = (name) => e.emit('crown:part', { name, pos: at(name) }), open = (name, on, time = 5, cause = 'stream') => e.emit('crown:open', { name, on, time, pos: at(name), cause }), run = (id) => m._try(() => A.spouts?.run?.('crossing', id, 'script'), 'spout'), wet = function* (id) { let hit = false; const off = e.on('spout:run', (q) => { if (q.platform === 'crossing' && q.on) hit = true; }); try { if (!(yield* m.until(() => hit, 9))) { run(id); yield* m.until(() => hit, 3); } } finally { off(); } }; console.warn('[mission] crown not available, using a timed stand-in'); e.emit('crown:start', {});
    for (let p = phase; p <= 3; p++) {
      e.emit('crown:phase', { phase: p }); m._try(() => A.stones?.deluge?.('crossing', p === 3 ? 6 : 0), 'deluge');
      if (p === 1) for (const i of [1, 2, 3, 4]) { yield* wet(`g_x${i}`); open(`rib_${i}`, true); yield 3; open(`rib_${i}`, false); part(`rib_${i}`); yield 0.6; }
      if (p === 2) for (const i of [1, 2, 3, 4, 5]) { yield* wet(`g_x${i + 3}`); open(`arch_${i}`, true, 4); yield 4; open(`arch_${i}`, false); part(`arch_${i}`); if (i === 2) { e.emit('crown:tribute', { stage: 'warn', time: 1, pos }); yield 1; e.emit('crown:tribute', { stage: 'end', time: 0, pos }); } }
      if (p === 3) for (let i = 1; i <= 3; i++) { e.emit('crown:attack', { name: 'coronation', stage: 'telegraph', time: 1.2, pos }); yield 5; e.emit('crown:stagger', { on: true }); open('vacancy', true, 5, 'altar'); yield 4; e.emit('crown:stagger', { on: false }); open('vacancy', false); } yield 1.2;
    }
  e.emit('crown:dying', { pos }); yield 10; e.emit('crown:dead', {});
}
/** And for the Lift. The coils of the foredeck do what they would do in the fight. */
export function* standInLift(m, phase = 1) {
  const e = m.ctx.events, A = m.ctx.convoyArt, P = m.ctx.convoy.get('magnethouse'), pos = P.markerWorld('lift_eye'), at = (n) => P.markerWorld(n), part = (name) => e.emit('lift:part', { name, pos: at(name) }), open = (name, on, time = 5, cause = 'coil') => e.emit('lift:open', { name, on, time, pos: at(name), cause }), pull = function* (id) { let hit = false; const off = e.on('coil:on', (q) => { if (q.platform === 'magnethouse' && q.on) hit = true; }); try { if (!(yield* m.until(() => hit, 9))) { m._try(() => A.coils?.fire?.('magnethouse', id, 'script'), 'coil'); yield* m.until(() => hit, 3); } } finally { off(); } }; console.warn('[mission] lift not available, using a timed stand-in'); e.emit('lift:start', {});
  for (let p = phase; p <= 3; p++) {
    e.emit('lift:phase', { phase: p });
    if (p === 1) for (const i of [1, 2, 3, 4]) { yield* pull(`m_c${i}`); e.emit('lift:strip', { part: `wreck_${i}`, pos: at(`wreck_${i}`), coil: `m_c${i}` }); open(`wreck_${i}`, true); yield 3; open(`wreck_${i}`, false); part(`wreck_${i}`); yield 0.6; }
    if (p === 2) for (const i of [1, 2, 3]) { yield* pull(`m_c${i}`); e.emit('lift:foot', { part: `foot_${i}`, on: true, pos: at(`foot_${i}`) }); open(`foot_${i}`, true, 4); yield 4; open(`foot_${i}`, false); part(`foot_${i}`); if (i === 1) { e.emit('lift:salvage', { stage: 'warn', time: 1, pos }); yield 1; e.emit('lift:salvage', { stage: 'end', time: 0, pos }); } }
    if (p === 3) for (let i = 1; i <= 3; i++) { e.emit('lift:attack', { name: 'sweep', stage: 'telegraph', time: 1.2, pos }); yield 5; e.emit('lift:stagger', { on: true }); open('core', true, 5, 'overload'); yield 4; e.emit('lift:stagger', { on: false }); open('core', false); } yield 1.2;
  }
  e.emit('lift:dying', { pos }); yield 10; e.emit('lift:dead', {});
}
