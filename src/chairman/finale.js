// The end of the Chairman, about ten seconds: the lamps go out round the ring, every clock in the building stops, the tubes cough their canisters out, the bays settle one row after another, the blinds go up and the afternoon comes in.
// He stays as a wreck, tipped back in himself with his doors open. No slow motion in here: it would pull picture and sound apart.
import { Vector3 } from 'three';
import { FLOOR } from './arena.js';
import { shoot } from './phase1.js';

const _v = new Vector3();
export function* death(b) {
  const { rig, ctx, arena: A } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, G = b.glow, puff = (loc, k = 1.4) => { const p = rig.at(loc, _v).clone(); b.boom(p, 'small', 3); b.fx('spark_shower', { pos: p, scale: k }); b.fx('paper_burst', { pos: p, scale: k }); };
  b.stagger(true); G.sealT = 0; G.seal = 5; rig.sealT = 9; rig.head.target = () => ctx.player.eyePos; b.boom(rig.at('seal_c', _v), 'large', 6); ctx.cameraRig.shake(0.8, { pos: b.center, radius: 80 }); rig.recline.kick(-2.6); rig.bell.kick(9); ctx.game.hitstop?.(100); b.floor.open(false); yield 0.7; b.slap('l'); puff('tube_l'); yield 0.7;
  // The lamps, one after another. At the sixth the clockwork stops, and every clock in the building with it.
  for (let i = 1; i <= 12; i++) { G.dead = i / 12 + 0.06; b.fx('lamp_blue_die', { pos: rig.at('eyes', _v), scale: 0.6 }); if (i === 4) puff('seat'); if (i === 6) { rig.clockworkT = 0; rig.clockwork *= 0.2; b.sound('clocks_stop', { volume: 1 }); } if (i === 9) puff('tube_r'); yield at(1.4 + (i * 3) / 12); }
  G.lampT = 0; rig.head.target = null; rig.sealT = 0; b.hush(); // The tubes give back what is left in them: empty canisters, all over the floor. They hurt nobody.
  for (let i = 0; i < 12; i++) { const x = (i % 2 ? 1 : -1) * ctx.rng.range(4.5, 14), z = ctx.rng.range(-14, 24); shoot(b, x, FLOOR, z, 0.8, 0); if (i % 4 === 3) b.fx('paper_burst', { pos: A.world(x, FLOOR + 6, z), scale: 1.6 }); if (i % 2) { b.floor.settleRow(5 - (i >> 1), 0.7); } yield 0.16; }
  yield at(6.6); ctx.convoyArt?.blinds?.set?.(0, 3.4); rig.recline.target = -0.16; rig.wings.target = 0.6; rig.sway.target = 0.03; b.sound('metal_groan', { node: rig.loc.center, volume: 1 }); yield at(8.3); rig.heave.kick(-6); rig.bell.kick(3); b.fx('dust_land', { pos: rig.at('under', _v), scale: 4 }); ctx.cameraRig.shake(0.35, { pos: b.center, radius: 50 }); puff('top', 1); G.other = 0; yield at(10.2);
}
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b) { const { rig, glow: G } = b; rig.slats.reset(1); rig.leaves.reset(1); rig.recline.reset(-0.16); rig.wings.reset(0.6); rig.sway.reset(0.03); rig.head.target = null; rig.head.pitch = 0.3; Object.assign(G, { dead: 1.1, lamp: 0, lampT: 0, on: 0, onT: 0, seal: 0, sealT: 0, other: 0 }); }
