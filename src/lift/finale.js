// The end of the Lift, about ten seconds: it lets its face down, sets everything it has down in a neat row across the deck, goes forward, lowers itself onto the bed of the anchor and goes dark. The lamp of the cab stays on.
// No slow motion in here: it would pull picture and sound apart.
import { DECK } from './arena.js';
import { PACE } from './drive.js';
import { JUNK } from './rig.js';

/** Seconds into it: its face is down, the first piece is put down and the last, it is over the bed, it lies on it, it is dark, the end. */ export const TIMES = { level: 1.4, first: 1.6, last: 5, over: 6.2, down: 8.2, dark: 8.8, end: 10 };
/** The row: where each piece of it lies on the deck. A way through is left in the middle. */ export const ROW = { z: -11.2, x: (i) => (i % 2 ? 1 : -1) * (2.6 + 1.6 * (i >> 1)) };
const ease = (k) => k * k * (3 - 2 * k), clamp01 = (v) => Math.min(1, Math.max(0, v)), across = [...Array(JUNK).keys()].sort((a, b) => ROW.x(a) - ROW.x(b));
export function* death(b) {
  const { rig, ctx, drive: D, arena: A, glow: G } = b, t0 = b.script.now, from = [D.x, D.z, D.keel], bed = [A.bed[0], A.bed[1], 0.36]; b.stagger(true); G.core = 4; G.coreT = 0.4; b.cab = null; b.boom(rig.at('core').clone(), 'large', 6); ctx.cameraRig.shake(0.7, { pos: b.eyes, radius: 80 }); ctx.game.hitstop?.(100); rig.jolt.kick(-9); rig.tipT = rig.poleT = 0; rig.arm = null; rig.legsT = 0; D.legs = false; D.look = 0; D.turn = 0.8; b.fx('lift_die', { pos: rig.at('center').clone(), node: rig.loc.center, seconds: TIMES.end, platform: A.G }); D.raise(4.6, 2.5); D.still();
  for (const q of rig.junk) if (q.mode !== 'coat') { q.mode = 'coat'; q.v = 0; q.s = Math.max(q.s, 0.02); } let n = 0; const down = []; const hum = b.hum('lift_gantry_loop', { node: rig.loc.center, volume: 0.7 });
  while (b.script.now - t0 < TIMES.down) {
    yield; const t = b.script.now - t0; while (n < JUNK && t > TIMES.first + ((TIMES.last - TIMES.first) * n) / (JUNK - 1)) { const i = across[n++], q = rig.junk[i]; q.mode = 'free'; down.push({ q, i, t, p: q.p.clone(), spin: q.spin }); }
    for (const e of down) { if (e.done) continue; const k = clamp01((t - e.t) / 1), u = ease(k), x = ROW.x(e.i); e.q.p.set(e.p.x + (x - e.p.x) * u, e.p.y + (DECK + 0.55 - e.p.y) * k * k + Math.sin(k * Math.PI) * 1.2, e.p.z + (ROW.z - e.p.z) * u); e.q.spin = e.spin * (1 - u); if (k >= 1) { e.done = true; b.sound('scrap_drop', { pos: A.world(x, DECK, ROW.z), volume: 0.5 }); } }
    if (t > TIMES.level) { const k = ease(clamp01((t - TIMES.level) / (TIMES.over - TIMES.level))), h = ease(clamp01((t - TIMES.over) / (TIMES.down - TIMES.over))), up = 4.6 + (from[2] - 4.6) * (1 - clamp01((t - TIMES.level) / 1)); D.put(from[0] + (bed[0] - from[0]) * k, from[1] + (bed[1] - from[1]) * k, up + (bed[2] - up) * h); } G.lampT = 0.9;
  }
  b.end(hum); const at = A.world(bed[0], DECK + 0.3, bed[1]); b.sound('lift_step', { pos: at, volume: 1 }); rig.jolt.kick(-4); ctx.cameraRig.shake(0.2, { pos: at, radius: 30 }); b.fx('lift_dark', { pos: rig.at('center').clone(), node: rig.loc.center, platform: A.G }); G.coreT = 0; G.windT = 0; b.hush(1);
  while (b.script.now - t0 < TIMES.end) { yield; const k = clamp01((b.script.now - t0 - TIMES.dark) / (TIMES.end - TIMES.dark)); rig.slack = ease(k); rig.live = 1 - k; } wrecked(b, true);
}
/** The same end state at once, for starting the game behind the fight: on the bed, dark, its lamp on, and the row. */
export function wrecked(b, quiet = false) {
  const { rig, glow: G, drive: D, arena: A } = b; if (!quiet) { for (let i = 0; i < 6; i++) rig.shed(i, true); D.feet.forEach((f, i) => (f.gone = i < 3)); } D.legs = false; rig.legs = rig.legsT = 0; D.put(A.bed[0], A.bed[1], 0.36); D.yaw = D.look = 0; rig.look = 0; rig.crab = [0, -20.4]; rig.tip = rig.tipT = rig.pole = rig.poleT = 0; rig.live = 0; rig.slack = 1; rig.arm = null; rig.whip = 0;
  rig.junk.forEach((q, i) => { q.mode = 'free'; q.s = 1; q.spin = 0; q.p.set(ROW.x(i), DECK + 0.55, ROW.z); }); Object.assign(G, { lamp: 0.75, lampT: 0.75, core: 0, coreT: 0, wind: 0, windT: 0 }); void PACE;
}
