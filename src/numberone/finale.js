// The end of Number One, about ten seconds: the drum runs down, the chocks sink a hand's breadth and hold, the lamps go out one by one, the big one last, the belts stop, and it is quiet enough to hear the salt tick.
// It stays as a wreck. It has not stopped: it is waiting for one bell, and the wire for that is beside it (marker `signal`). No slow motion in here: it would pull picture and sound apart.
import { Vector3 } from 'three';
import { SIDES } from './rig.js';

const _v = new Vector3();
export function* death(b) {
  const { rig, ctx, arena: A } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, G = b.glow, puff = (loc, k = 1.4) => { const p = rig.at(loc, _v).clone(); b.boom(p, 'small', 3); b.fx('spark_shower', { pos: p, scale: k }); };
  b.stagger(true); G.drum = 5; G.drumT = 1.2; b.main(true, 1.5); b.boom(rig.at('drum_c', _v), 'large', 6); ctx.cameraRig.shake(0.8, { pos: b.center, radius: 80 }); rig.jolt.kick(-9); rig.bell.kick(8); ctx.game.hitstop?.(100); rig.drumT = 3; yield 0.9; puff('slew_l'); yield 0.6; puff('slew_r'); yield 0.7; rig.drumT = 0.8; puff('drum_c', 1);
  // The chocks sink and hold.
  yield at(3); b.sound('roof_creak', { node: rig.loc.center, volume: 1 }); ctx.convoyArt?.subside?.(0.5, 2.4); while (rig.drop < 1) { const dt = yield; rig.drop = Math.min(1, rig.drop + dt / 1.6); } b.fx('dust_land', { pos: rig.at('under', _v), scale: 4 });
  G.drumT = 0; rig.drumT = 0; b.belts?.setActive?.('face', false); yield at(5.6);
  for (const s of SIDES) { const l = b.lamps.by[`lamp_${s}`]; if (l.alive) { l.want = 0; b.fx('lamp_break', { pos: rig.at(`lamp_${s}`, _v), scale: 0.5 }); } yield 1; } G.smallT = 0; b.hush(2);
  // The big one looks at the player for a while. Then it goes out, and it is quiet.
  b.lamps.by.crown.want = 0.5; b.lamps.by.crown.speed = 1.5; yield at(8.7); b.lamps.by.crown.want = 0; b.signal('pit_die', [1, 1], { slow: true }); b.sound('roof_tick', { pos: A.world(6, 6, -24), volume: 0.6 }); yield at(10.2);
}
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b) { const { rig, glow: G } = b; rig.drop = 1; rig.drumT = rig.drumV = 0; for (const l of b.lamps.list) l.want = l.level = 0; Object.assign(G, { drum: 0, drumT: 0, small: 0, smallT: 0 }); }
