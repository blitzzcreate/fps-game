// The end of the Paymaster, timed to `paymaster_die`: the lamps go out round the ring from 1.4 s, the legs lock one by one (5.0, 5.7, 6.3, 6.8), the vault settles onto its belly (8.3), the bolts let go and the
// scrip slides out over the paving (9.3). No slow motion in here: it would pull picture and sound apart. The wreck stays, solid.
import { Vector3 } from 'three';
import { ease, lerp } from '../core/math.js';
import { FLOOR } from './arena.js';

const _v = new Vector3(), LOCK = [[5.0, 'hr'], [5.7, 'fl'], [6.3, 'hl'], [6.8, 'fr']]; /** The vault when it lies on its belly. */ export const DOWN = -2.42;
export function* death(b) {
  const { rig, ctx, arena: A } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, G = b.glow; b.stagger(true, 'dying'); b.walker.stop(); b.stand = b.own = true; G.drumT = 2.2; G.drum = 4; rig.drumV = 0; b.boom(rig.at('drum_c', _v), 'large', 6); ctx.cameraRig.shake(0.8, { pos: b.center, radius: 80 }); rig.pitch.kick(2.4); rig.pitch.target = 0.12; rig.lift.target = 0.2; ctx.game.hitstop?.(100);
  const puff = (loc, k = 1.4) => { const p = rig.at(loc, _v); b.fx('spark_shower', { pos: p, scale: k }); b.fx('steam_burst', { pos: p, scale: k }); };
  yield 0.6; puff('muzzle_l'); rig.aimAt.l = null; yield at(1.4); for (let i = 1; i <= 12; i++) { G.dead = i / 12 + 0.06; b.fx('lamp_blue_die', { pos: rig.at('eyes', _v), scale: 0.6 }); G.drumT = 2.2 * (1 - i / 14); if (i === 5) { puff('top'); rig.roll.target = 0.05; } if (i === 9) puff('muzzle_r'); yield at(1.4 + (i * 3.2) / 12); }
  G.lampT = 0; rig.wheelV = 3; for (const [t, k] of LOCK) { yield at(t); const f = rig.foot(k), i = LOCK.findIndex((q) => q[1] === k); f.own = true; rig.step(f, _v.copy(f.p).add(new Vector3(f.home.x > 0 ? 0.12 : -0.12, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), rig.yaw)), 0.1, 0.1); rig.lift.target = 0.2 - 0.16 * (i + 1); rig.lift.kick(-1.6); rig.roll.kick(f.home.x > 0 ? -0.5 : 0.5); rig.roll.target = [-0.05, 0.05, 0.03, 0][i]; rig.pitch.target = [0.1, 0.02, 0.05, 0][i]; b.fx('sparks', { pos: rig.at(`kneep_${k}`, _v), scale: 1.6 }); b.fx('dust_land', { pos: rig.at(`sole_${k}`, _v), scale: 1.2 }); ctx.cameraRig.shake(0.2, { pos: b.center, radius: 40 }); }
  yield at(7.35); const y0 = rig.lift.x; rig.lift.target = DOWN; G.drumT = 0; b.hollow(true); while (b.script.now - t0 < 8.3) { yield; const k = Math.min(1, (b.script.now - t0 - 7.35) / 0.95); rig.lift.x = lerp(y0, DOWN, ease.inQuad(k)); rig.lift.v = 0; }
  b.belly(); yield at(9.3); rig.wheelV = 0; rig.hatch.target = 1; b.fx('steam_burst', { pos: rig.at('payhatch', _v), scale: 1.2 }); b.scrip.spill(); yield at(10.2);
}
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b) { const { rig } = b; b.lame(true); b.tearDoor(true); rig.lift.reset(DOWN); rig.hatch.reset(1); rig.roll.reset(0); Object.assign(b.glow, { dead: 1.1, lamp: 0, lampT: 0, on: 0, drum: 0, drumT: 0 }); b.hollow(true); b.scrip.spill(true); }
export { FLOOR };
