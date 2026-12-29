// Phase 1, "Stay": nothing is to move, and it goes round the pond to see that nothing does. What can be hurt are the axle boxes of its four runners, and they are shut while it stands on ice.
// Drop a hopper's salt in its way: the runners that go into the hole are jammed and hang open. Or wait until a charge has ended in a bank: then two of them lift clear for a moment.
import { ICE_Y } from './arena.js';
import { RUNNERS, jointAt } from './rig.js';
import { charge, glaze, mow, ram, seal, wall } from './attacks.js';

/** Seconds two boxes hang open when it has gone into a hole; how long a hole lasts once it has learned what they are for. */ export const JAM = { open: 6, shut: 6 };

export function* phase1(b, fresh) {
  const { drive: D } = b; b.setPhase(1); D.pace = Math.min(1.1, Math.max(0.85, b.ctx.difficulty.tempo)); D.lap(); const hum = b.hum('trustee_run_loop', { node: b.rig.loc.wheel_c, volume: 0.9 }), jobs = [b.script.run(clerk(b)), b.script.run(warden(b)), b.script.run(crew(b)), b.script.run(way(b))]; let turn = 0; yield fresh ? 1.6 : 1.2;
  try {
    while (b.left(1).length) {
      let at = null; const job = b.script.run(item(b, turn)); try { yield () => job.done || !!(at = through(b)); } finally { job.stop(); }
      if (at) { yield* jam(b, at); yield b.gap(0.6); } else { turn++; D.lap(); yield b.gap(1.1 - 0.12 * b.lost); }
    }
  } finally { for (const j of jobs) j.stop(); b.end(hum); b.unlock(); D.pace = 1; }
}
/** One thing after another, on the way. */
function* item(b, i) { const L = [() => seal(b, { count: 2 }), () => after(b), () => wall(b), () => seal(b, { count: 2 + (b.lost > 1) }), () => after(b), () => glaze(b)]; b.drive.lap(); yield* L[i % L.length](); if (b.temper > 0 && i % 2) yield* seal(b, { count: b.temper }); }
/** A charge; but if its round takes it to where salt is coming down, or has, it goes there first: it only ever reads things one way. */
function* after(b) { const { drive: D, works } = b, due = () => { const H = [...(b.arena.sheet?.holes ?? []).filter((h) => h.r && h.by === 'player').map((h) => [h.x, h.z]), ...(works.hoppers?.list ?? []).filter((h) => h.platform === 'pond' && (h.state === 'warn' || h.state === 'falling')).map((h) => h.fall)]; return H.some(([x, z]) => D.eta(x, z, 2.4) < 9); }; for (let t = 0; t < 10 && due(); ) t += yield; yield* charge(b); }
/** Is one of the runners that still have a box over open water? */
export function through(b) { const { arena: A, drive: D } = b; if (D.speed < 3) return null; for (const q of b.left(1)) { const [x, , z] = jointAt(q.name); for (const dz of [-1, 0]) { const p = D.spot(x, z + dz), h = A.hole(...p); if (h && h !== A.sheet) return { q, p, h }; } } return null; }
/** Down it goes on one side. That one and the nearest on the other side hang open. */
export function* jam(b, { q, p }) {
  const { arena: A, drive: D, rig, ctx } = b, side = Math.sign(jointAt(q.name)[0]), others = b.left(1).filter((o) => o !== q).map((o) => ({ o, d: Math.hypot(...D.spot(jointAt(o.name)[0], jointAt(o.name)[2]).map((v, k) => v - p[k])) + (Math.sign(jointAt(o.name)[0]) === side ? 20 : 0) })).sort((a, c) => a.d - c.d), list = [q, ...(others[0] ? [others[0].o] : [])], secs = JAM.open / Math.sqrt(ctx.difficulty.tempo), at = A.world(p[0], ICE_Y, p[1]);
  try {
    b.stagger(true, secs); D.still(24); D.w += side * -0.8; const i = RUNNERS.indexOf(q.name); rig.heel.target = -side * 0.13; rig.pitch.target = i < 2 ? -0.05 : 0.05; rig.lift[i].target = -1; rig.jolt.kick(9); b.fx('runner_sparks', { pos: at, scale: 1.4, platform: A.G }); b.fx('impact_water', { pos: at, scale: 2.4, platform: A.G }); b.sound('trustee_bank', { pos: at, volume: 1 }); ctx.cameraRig.shake(0.35, { pos: at, radius: 40 }); ctx.game.slowmo?.(0.5, 0.25);
    yield 0.35; const l = A.player(), [u] = D.from(l.x, l.z); if (!list.some((o) => Math.sign(jointAt(o.name)[0]) === Math.sign(u))) yield* b.slew(side, 1.4); for (const o of list) b.setOpen(o, true, secs, { cause: 'salt' }); yield () => !list.some((o) => o.open);
  } finally { rig.level(); b.stagger(false); for (const o of list) b.setOpen(o, false); }
  /* it freezes itself out */ rig.spray.target = 1; b.freeze(); b.sound('trustee_glaze', { node: rig.loc.nozzle, volume: 0.9 }); yield 0.7; rig.spray.target = 0; D.lap();
}
/** On its round it hits whoever stands in its way as well, though not as hard; the ice in front of it is marked while somebody is on it. */
function* way(b) {
  const { arena: A, drive: D } = b; let mark = null, last = -9; try {
    for (;;) {
      yield; const l = A.player(), [u, f] = D.from(l.x, l.z), run = D.mode === 'lap' && D.speed > 5, near = run && Math.abs(u) < 5 && f > 0 && f < 24 && A.where() === 'ice'; if (near) { const [x0, z0] = D.spot(0, -6.5), [x1, z1] = D.spot(0, -16); if (mark) mark.set?.({ from: A.world(x0, ICE_Y + 0.04, z0), to: A.world(x1, ICE_Y + 0.04, z1) }); else mark = A.strip(x0, z0, x1, z1, ICE_Y, 4.4, 30); } else if (mark) { A.drop(mark); mark = null; }
      if (D.mode === 'lap') mow(b, 90); if (run && b.script.now - last > 1.5 && ram(b, 15, 6.9, 2)) last = b.script.now;
    }
  } finally { A.drop(mark); }
}
/** It learns: from the first broken box on one hopper is locked, the one that was used last. Another one after every box. */
function* clerk(b) { yield () => b.lost > 0; for (;;) { const n = b.lost; b.lockOne(); yield () => b.lost !== n; } }
/** And it shuts holes again before they have done their work twice. */
function* warden(b) { const seen = new Map(); for (;;) { const dt = yield; if (!b.lost || b.staggered) continue; let late = false; for (const h of b.arena.sheet?.holes ?? []) { if (h.state !== 'open') continue; const t = (seen.get(h) ?? 0) + dt; seen.set(h, t); if (t > JAM.shut) late = true; } if (late) { seen.clear(); b.freeze(); } } }
/** Packers on the ice while it runs. */
function* crew(b) { yield b.gap(8); for (;;) { if (b.count() < 1 + (b.lost > 1)) b.call('packer'); const n = b.lost; let t = 0; while (t < b.gap(13) && b.lost === n) t += yield; yield b.gap(2.5); } }
