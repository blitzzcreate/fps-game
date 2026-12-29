// The end of the Underwriter, about ten seconds: the beam swings, slower and slower, and for the first time in sixty years comes level. The lamps go out round the ring, one a second. A last drop of wax. Every cell on the deck sighs and sags a hand's breadth, and it is quiet enough to hear the wires.
// It stays as a wreck. No slow motion in here: it would pull picture and sound apart.
import { Vector3 } from 'three';
import { DOWN, SIDES } from './rig.js';
import { CELLS, ROOM } from './arena.js';

const _v = new Vector3();
export function* death(b) {
  const { rig, ctx, arena: A } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, G = b.glow, T = rig.tilt; b.stagger(true); G.seal = 5; G.sealT = 0.4; rig.hood.target = 1; rig.seal.target = 1; b.boom(rig.at('seal', _v), 'large', 6); b.fx('spark_shower', { pos: rig.at('seal', _v).clone(), scale: 2 }); ctx.cameraRig.shake(0.8, { pos: b.eyes, radius: 80 }); ctx.game.hitstop?.(100); rig.jolt.kick(-9);
  // Left, right, left: each swing takes longer to come than the last and is smaller.
  rig.square(0.5); rig.sway = 0.4; T.goal = 0; T.v += 1.7; b.hum('writer_beam_loop', { node: rig.loc.center, volume: 0.6 }); G.ringN = 8; yield at(0.8);
  // The lamps, one a second, round the ring.
  const lamp = b.script.run((function* () { for (let i = 7; i >= 0; i--) { G.ringN = i; b.fx('lamp_wax_die', { pos: rig.at('eyes', _v).clone(), scale: 0.6 }); yield 1; } })()); yield at(4.2); G.sealT = 0; rig.sway = 0.15; b.hush(3); yield at(6.4); T.v *= 0.4; yield at(7.6);
  // Level.
  rig.sway = 0; T.goal = 0; b.sound('writer_level', { node: rig.loc.center, volume: 1 }); yield at(8.5); b.fx('wax_drip', { pos: rig.at('seal', _v).clone(), scale: 1, last: true }); for (const id of CELLS) { const c = b.cells?.get?.(ROOM, id); if (c) b.fx('cell_sag', { pos: A.world(c.def.box[0] + 3, c.def.box[4], c.def.box[2] + 3), scale: 0.4, platform: A.G }); } G.glassT = 0; G.smallT = 0; yield at(9); lamp.stop(); G.ringN = 0; yield at(10.2);
}
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b) { const { rig, glow: G } = b; rig.sway = 0; Object.assign(rig.tilt, { x: 0, v: 0, goal: 0 }); rig.head.p.copy(DOWN); rig.head.goal.copy(DOWN); rig.shutter.reset(1); rig.hood.reset(1); rig.seal.reset(1); for (const s of SIDES) rig.arms[s].fresh = true; Object.assign(G, { ring: 0, ringT: 0, ringN: 0, glass: 0, glassT: 0, seal: 0, sealT: 0, small: 0, smallT: 0 }); }
