// The end of the Charge, about ten seconds: the needle on its face falls to nothing and lies against the stop; the jars go dark tier by tier from the top; the blue goes out of every crystal it grew, one a second, and they are only salt; and the rain runs down its glass.
// There it stays as a wreck, standing where it stood. No slow motion in here: it would pull picture and sound apart.
import { Vector3 } from 'three';
import { TIERS, STRINGS } from './rig.js';

const _v = new Vector3();
/** Seconds into it: the needle on the stop, the first row of jars goes dark and the last, the lamps out, the end. */ export const TIMES = { needle: 2.2, dark: 2.6, last: 7.4, lamp: 8.6, end: 10 };
/** The rows of jars, by the height of their tops over its underside. */ const ROWS = [5.5, 4.5, 3.55, 2.55, 1.6, 0.4];
export function* death(b) {
  const { rig, ctx } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, G = b.glow; b.stagger(true); G.fuse = 5; G.fuseT = 0.2; b.boom(rig.at('fuse', _v), 'large', 6); b.fx('spark_shower', { pos: rig.at('fuse', _v).clone(), scale: 2 }); ctx.cameraRig.shake(0.8, { pos: b.eyes, radius: 80 }); ctx.game.hitstop?.(100); rig.jolt.kick(-9); rig.needle.target = 0; b.fx('meter_fall', { node: rig.loc.eyes, seconds: TIMES.needle }); b.sound('charge_meter', { node: rig.loc.eyes, volume: 1 }); rig.coat.fill(0);
  // The blue out of the crystals, one a second.
  const blue = b.script.run((function* () { yield 1; for (const p of b.stands.slice(0, 8)) { b.fx('blue_die', { pos: p.pos.clone().setY(p.pos.y + 0.8), scale: 0.6, platform: b.arena.G }); yield 1; } })()); yield at(TIMES.needle); b.sound('charge_meter', { node: rig.loc.eyes, volume: 0.5 }); rig.jolt.kick(-2);
  for (let i = 0; i < ROWS.length - 1; i++) { yield at(TIMES.dark + ((TIMES.last - TIMES.dark) * i) / (ROWS.length - 2)); G.darkT = ROWS[i + 1]; b.sound('charge_dark', { node: rig.loc.center, volume: 0.9 }); if (i === 2) { G.fuseT = 0; rig.live = 0.4; } }
  yield at(TIMES.lamp); G.lampT = G.faceT = G.fuseT = 0; rig.live = 0; b.fx('blue_die', { pos: b.eyes.clone(), scale: 1.4 }); b.hush(1.2); yield at(TIMES.end); blue.stop(); wrecked(b, true);
}
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b, quiet = false) {
  const { rig, glow: G } = b; if (!quiet) { b.stand(); for (const k of [...STRINGS, ...TIERS]) rig.lose(k); rig.doors[0].reset(1); rig.slide.reset(1); } rig.live = 0; rig.coat.fill(0); if (!quiet) rig.grown.fill(0); rig.needle.reset(0); if (!rig.doors.some((d) => d.target)) rig.doors[0].target = 1; rig.slide.target = 1;
  Object.assign(G, { jar: [0, 0, 0], rest: 0, dark: 0, darkT: 0, face: 0, faceT: 0, lamp: 0, lampT: 0, fuse: 0, fuseT: 0, plate: 0, crust: 0, wall: 0 });
}
