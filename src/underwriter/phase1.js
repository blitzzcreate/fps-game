// Phase 1, "Assessment": the lantern is up at the beam and shut. The pans do the work: they set blocks down, sweep the deck, and wax falls from the kettle. Each pan hangs from two links.
// Let the gas out on one side and the ship sags there: the pan of that side comes down hard and lies on the deck for 5 s with its links open. Or wait until a pan has set down a block: for 3 s after that it hangs open.
import { Vector3 } from 'three';
import { ease, lerp } from '../core/math.js';
import { FLOOR } from './arena.js';
import { ARM, PIVOT, SIDES } from './rig.js';
import { block, stamp, sweep } from './swing.js';

const _w = new Vector3(), _u = new Vector3(), UP = new Vector3(0, 1, 0);
/** How long a pan lies on the deck, how long it takes to get there, how close is under it. */ export const LIE = 5, TIP = 0.8, UNDER = 2.5;

export function* phase1(b, fresh) {
  b.setPhase(1); b.targetParts = b.linksLeft(); b.rig.sway = 1; yield fresh ? 1 : 1.4; const jobs = [b.script.run(agenda(b)), b.script.run(foreman(b)), b.script.run(crew(b))];
  try { yield () => b.linksLeft().length === 0; } finally { for (const j of jobs) j.stop(); b.unlockAll(); }
}
/** One thing after another; while a pan lies on the deck nothing but wax. */
function* agenda(b) {
  const list = [() => block(b), () => stamp(b, { count: 2 + (b.lost > 1) }), () => block(b, { count: 2 }), () => sweep(b)];
  for (let i = 0; ; i++) {
    const job = b.script.run(list[i % list.length]()); try { yield () => job.done || b.tipping; } finally { job.stop(); } if (b.tipping) { yield () => !b.tipping; yield b.gap(0.8); continue; }
    if (b.temper > 0 && i % 2) yield* stamp(b, { count: b.temper }); yield b.gap(0.75 - 0.08 * b.lost);
  }
}
/** It learns: from the first broken link on the panels of one side are locked, and after a while those of the other. With one pan left it is that side that is locked, with a pause in between. */
function* foreman(b) {
  yield () => b.lost > 0; const D = Math.min(1.1, Math.max(1, b.ctx.difficulty.tempo)); let s = b.lastTip ?? 'l';
  for (;;) {
    const pans = SIDES.filter((q) => !b.rig.arms[q].bare); if (pans.length === 1) { b.lockSide(pans[0] === 'l' ? 'r' : 'l', false); b.lockSide(pans[0], true); yield 11 * D; b.lockSide(pans[0], false); const n = b.lost; let t = 0; while (t < 8 / D && !b.tipping) t += yield; yield () => !b.tipping; if (n !== b.lost) yield 0.5; continue; }
    b.lockSide(s, true); b.lockSide(s === 'l' ? 'r' : 'l', false); let t = 0; const alive = () => SIDES.filter((q) => !b.rig.arms[q].bare).length; while (t < 12 * D && alive() === 2) { t += yield; if (b.tipping && t < 11 * D && b.tipping !== s) t = 11 * D; } yield () => !b.tipping; s = s === 'l' ? 'r' : 'l';
  }
}
/** Riggers once it has lost a link, later an adjuster. They come in where a jet can reach them. */
function* crew(b) {
  yield b.gap(9); for (;;) { if (b.lost > 1 && b.count('adjuster') < 1) b.call('adjuster'); else if (b.count() < 2 + (b.lost > 0)) b.call(b.lost > 0 ? 'rigger' : 'drudge'); const n = b.lost; let t = 0; while (t < b.gap(15) && b.lost === n) t += yield; yield b.gap(2.5); }
}

/** A side goes down: the pan falls onto its mark, and the other end of the beam goes up with a groan. */
export function* tip(b, s) {
  const { rig, arena: A, ctx } = b, h = rig.arms[s], x = h.q * ARM, z = PIVOT.z, at = A.world(x, FLOOR, z), other = rig.arms[s === 'l' ? 'r' : 'l']; let mark = null; b.tipped[s] = true; b.tipping = s;
  try {
    h.own = true; other.own = false; other.home(); mark = A.circle(x, FLOOR, z, UNDER, TIP); rig.square(1.6); rig.tilt.goal = h.q * 0.5; const p0 = h.p.clone();
    for (let t = 0; t < TIP; ) { t += yield; const k = Math.min(1, t / TIP); h.p.set(lerp(p0.x, x, ease.inOutQuad(k)), lerp(p0.y, FLOOR, ease.inQuad(k)), lerp(p0.z, z, ease.inOutQuad(k))); }
    A.drop(mark); mark = null; h.lying = true; b.fx('pan_slam', { pos: at, scale: 1.6, normal: UP.clone(), platform: A.G }); b.sound('writer_pan_slam', { pos: at, volume: 1 }); ctx.cameraRig.shake(0.6, { pos: at, radius: 45 }); rig.jolt.kick(-5); const l = A.player();
    if (Math.max(Math.abs(l.x - x), Math.abs(l.z - z)) < UNDER && l.y < FLOOR + 2) A.strike(24, { dir: _w.set(l.x - x, 0.3, l.z - z), push: _u.set(l.x - x, 0, l.z - z).normalize().multiplyScalar(5).setY(3), weapon: 'underwriter_block', point: at }); b.crush((e) => Math.max(Math.abs(e.x - x), Math.abs(e.z - z)) < UNDER && e.y < FLOOR + 2.5, 200, 'underwriter_block');
    b.solidPan(s, true); b.stagger(true); b.openPan(s, LIE); const T = LIE / Math.min(1, ctx.difficulty.tempo); let t = 0; while (t < T && !h.bare) t += yield;
  } finally { A.drop(mark); b.solidPan(s, false); h.own = h.lying = false; h.home(); b.tipped[s] = false; b.tipping = null; b.level(); if (!b.dying) b.stagger(false); }
}
