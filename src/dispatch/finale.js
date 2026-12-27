// The end of Dispatch: the lamps go to red and die one by one, every signal drops to danger, the cabin tries to climb back up its mast, loses its grip, runs down and stops with a bang.
// About ten seconds. The wreck stays, and the master console at its foot stays within reach.
import { Vector3 } from 'three';
import { DOWN, FALLEN } from './rig.js';
import { FLOOR } from './arena.js';

const _v = new Vector3();
export function* death(b) {
  const { ctx, rig, arena: A } = b, at = rig.at('core_c').clone(); b.stagger(true); rig.brow.target = 1; b.glow.coreT = 3; b.glow.violetT = 0; ctx.game.slowmo?.(0.3, 0.6); ctx.cameraRig.shake(0.8, { pos: at, radius: 80 });
  const blast = (name, kind, off = [0, 0, 0]) => { const p = rig.at(name).add(_v.set(...off)); b.boom(p, kind); b.fx('spark_shower', { pos: p, scale: 1.8 }); b.fx('debris_metal', { pos: p, scale: 1.8 }); ctx.cameraRig.shake(0.3, { pos: p, radius: 60 }); };
  const dead = (k) => { b.glow.dead = k; b.fx('lamp_die', { pos: rig.at('eyes', _v), scale: 1 }); };
  try {
    blast('core_c', 'large'); rig.nod.kick(-1); dead(0.12); rig.sema.l.target = rig.sema.r.target = 1; yield 0.7;
    // Up again, away from all this.
    rig.cabin.max = 2.1; rig.cabin.acc = 2.4; rig.cabin.goal = DOWN - 4.6; b.burn('win_l', 1.4); rig.head.target = () => rig.at('eyes', new Vector3()).add(new Vector3(0, 6, 20)); yield 0.9; dead(0.28); blast('win_r', 'medium'); rig.lean.target = -0.03; b.tearShutter(5); yield 0.9; dead(0.42); blast('stack', 'medium'); b.burn('win_r', 1.5); rig.head.target = () => ctx.player.eyePos; yield 0.8; b.tearShutter(4); dead(0.55); rig.sema.l.target = rig.sema.r.target = 0; /* every signal at danger */ yield 0.7;
    // The pinions strip.
    b.sound('metal_groan', { node: rig.loc.under, volume: 1 }); rig.lean.target = 0.05; blast('under', 'medium', [2.4, 0, 3]); dead(0.66); yield 0.7; rig.cabin.acc = 13; rig.cabin.max = 16; rig.cabin.goal = FALLEN + 0.6; const grind = ctx.rng; for (let t = 0; t < 2 && rig.cabin.d < FALLEN; ) { t += yield; for (const s of [-1, 1]) if (grind.next() < 0.7) b.fx('sparks', { pos: rig.at('under', _v).add(new Vector3(s * 3.4, 0, 3.4)), dir: new Vector3(s * 0.4, 1, 0.5), scale: 2 }); } bang(b);
    // The last lamps.
    yield 1.3; dead(0.8); blast('eyes', 'small'); rig.brow.target = 0.2; rig.moodT = -1; yield 1.0; dead(0.93); b.glow.roomT = 0.25; b.burn('stack', 1.6); yield 1.0; dead(1.1); b.glow.lampT = 0; b.glow.coreT = 0.06; b.glow.other = 1; yield 0.9;
  } finally { b.stagger(false); }
}
function bang(b) { const { rig, ctx, arena: A } = b, p = A.world(0, 0.4, -27); rig.lower(FALLEN); rig.heave.kick(3.2); rig.lean.target = 0.035; rig.lean.kick(0.4); rig.nod.kick(1.1); rig.head.target = null; b.boom(rig.at('under', _v), 'large', 9); b.fx('container_drop_dust', { pos: p, scale: 2.4, platform: A.G }); ctx.cameraRig.shake(1, { pos: p, radius: 90 }); ctx.game.hitstop?.(80); b.part('cabin', p); void FLOOR; }
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b) { const { rig } = b; rig.lower(FALLEN); rig.lean.reset(0.035); for (const i of [1, 2, 3, 4, 5]) b.tearShutter(i, true); b.craneOut(true); rig.brow.reset(0.2); rig.mood = rig.moodT = -1; rig.head.pitch = 0.9; Object.assign(b.glow, { dead: 1.1, lamp: 0, lampT: 0, on: 0, core: 0.06, coreT: 0.06, room: 0.25, roomT: 0.25 }); b.burn('stack', 0.9); }
