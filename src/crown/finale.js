// The end of the Crown, about ten seconds: it goes back to the altar and sets itself down over it, and has nothing more to say than that it disclaims; the last salt runs off, and its iron with it, one arch after another; and then there is a small iron ring on the step with a chair in it. The dish for the penny is on the altar behind.
// No slow motion in here: it would pull picture and sound apart.
import { ALTAR, FACE, FLOOR } from './arena.js';

/** Seconds into it: it stands at the altar, the first arch goes and the last, the ring comes down, the lamp is out, the end. */ export const TIMES = { home: 2.4, first: 3, last: 6.6, ring: 6.8, lamp: 9, end: 10 };
export function* death(b) {
  const { rig, ctx, drive: D, arena: A, glow: G } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, orig = [D.x, D.z, D.keel]; b.stagger(true); G.core = 4; G.coreT = 0.5; b.look = null; b.boom(rig.at('vacancy').clone(), 'large', 6); ctx.cameraRig.shake(0.7, { pos: b.eyes, radius: 80 }); ctx.game.hitstop?.(100); rig.jolt.kick(-9); rig.draped = 0; b.fx('crown_die', { pos: rig.at('center').clone(), node: rig.loc.center, seconds: TIMES.end, platform: A.G });
  // Back over the altar, slowly, if it is not there already. Whoever is on the step is put aside.
  D.spin = 0; D.look = FACE; D.fall = false; const far = Math.hypot(orig[0] - ALTAR[0], orig[1] - ALTAR[1]), up = far > 2 ? 3 : 0, turn = Math.atan2(Math.sin(FACE - D.yaw), Math.cos(FACE - D.yaw)), y0 = D.yaw; for (let t = 0; t < TIMES.home; ) { t = Math.min(TIMES.home, t + (yield)); const k = t / TIMES.home, e = k * k * (3 - 2 * k), x = orig[0] + (ALTAR[0] - orig[0]) * e, z = orig[1] + (ALTAR[1] - orig[1]) * e; D.put(x, z, orig[2] + (ALTAR[2] - orig[2]) * e + up * Math.sin(k * Math.PI)); D.yaw = y0 + turn * e; } b.sound('crown_step', { pos: A.world(D.x, FLOOR, D.z), volume: 1 }); rig.jolt.kick(-3);
  // The salt runs off it, and then there is no iron under it either: it had been salt for a long time. All round, the front arch last.
  const drip = b.loop('crown_run_off', { node: rig.loc.center, scale: 1.4, platform: A.G }), order = [4, 3, 5, 2, 6, 1, 7, 0], run = new Float32Array(8).fill(-1); let n = 0; b.sound('crown_plate_break', { pos: b.center, volume: 0.6 });
  while (b.script.now - t0 < TIMES.lamp) {
    const dt = yield, t = b.script.now - t0; while (n < 8 && t > TIMES.first + ((TIMES.last - TIMES.first) * n) / 7) { run[order[n]] = 0; const p = rig.at(`arch_${order[n] + 1}`).clone(); b.fx('plate_melt', { pos: p, scale: 1.2, platform: A.G }); n++; } for (let i = 0; i < 8; i++) if (run[i] >= 0) { run[i] = Math.min(1, run[i] + dt / 1.3); rig.melted[i] = run[i] * run[i] * (3 - 2 * run[i]); }
    if (t > TIMES.ring) { rig.off('engine'); rig.off('bone'); const k = Math.min(1, (t - TIMES.ring) / 1.8); rig.sunk = k * k * (3 - 2 * k); rig.live = 1 - k; } G.lampT = Math.max(0, 0.6 * (1 - t / 5));
  }
  b.end(drip); G.coreT = G.lampT = 0; b.hush(1); b.sound('crown_chain_loop', { pos: b.eyes, volume: 0.2 })?.stop?.(0.4); yield at(TIMES.end); wrecked(b, true);
}
/** The same end state at once, for starting the game behind the fight: the ring and the chair. */
export function wrecked(b, quiet = false) {
  const { rig, glow: G, drive: D } = b; if (!quiet) { D.put(ALTAR[0], ALTAR[1], ALTAR[2]); D.yaw = D.look = FACE; rig.strip(true); rig.off('engine', true); rig.off('bone', true); } rig.melted.fill(1); rig.sunk = 1; rig.live = 0; rig.draped = 0; rig.whip = rig.whipT = 0;
  Object.assign(G, { lamp: 0, lampT: 0, core: 0, coreT: 0 });
}
