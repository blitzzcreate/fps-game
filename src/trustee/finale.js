// The end of the Trustee, about ten seconds: the press comes down once more and leaves no mark, because the die is warm; the rime runs off the tank in sheets; the purple goes out of every seal it set, one a second; and the pond lets go with one crack from bank to bank and takes it down to the top of its tank.
// There it stays as a wreck and an island. No slow motion in here: it would pull picture and sound apart.
import { Vector3 } from 'three';
import { ease } from '../core/math.js';
import { ICE_Y } from './arena.js';
import { COILS, RUNNERS, SEALS, SUNK } from './rig.js';

const _v = new Vector3();
/** Seconds into it: the last stamp, the crack, the lamp out, the end. */ export const TIMES = { stamp: 1.4, crack: 6, lamp: 8.8, end: 10 };
export function* death(b) {
  const { rig, ctx, arena: A, drive: D } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, G = b.glow; b.stagger(true); G.drum = 5; G.drumT = 0.25; b.boom(rig.at('drum_c', _v), 'large', 6); b.fx('spark_shower', { pos: rig.at('drum_c', _v).clone(), scale: 2 }); ctx.cameraRig.shake(0.8, { pos: b.eyes, radius: 80 }); ctx.game.hitstop?.(100); rig.jolt.kick(-9); D.still(30); rig.shut.target = 1; rig.level(); rig.boom.target = rig.high.target = 0; rig.head.look = 0;
  // One seal a second, until none is left.
  const seals = b.script.run((function* () { yield 1; for (let i = 0, on = b.seals.filter((s) => s.on); i < on.length; i++) { const s = on[i]; s.lit = 0; b.fx('purple_die', { pos: A.world(s.x, s.y + 0.1, s.z), scale: 0.5, platform: A.G }); yield 1; } })()), shed = b.script.run((function* () { for (let t = 0; t < 4.6; ) { t += yield; rig.coat.forEach((c, i) => (rig.coat[i] = Math.min(c, 1 - t / 4.6))); } })());
  yield at(TIMES.stamp - 0.35); rig.screw.target = -0.3; yield at(TIMES.stamp); rig.screw.target = 0.42; G.die = 1.6; yield 0.12; b.sound('trustee_stamp', { node: rig.loc.die, volume: 1 }); rig.jolt.kick(-3); b.fx('press_stamp', { pos: rig.at('die', _v).clone(), scale: 1, platform: A.G }); yield 0.9; rig.screw.target = 0; G.dieT = 0;
  yield at(TIMES.crack); b.fx('pond_let_go', { pos: A.world(D.x, ICE_Y, D.z), radius: 30, seconds: 2, platform: A.G }); b.sound('pond_let_go', { pos: A.world(D.x, ICE_Y, D.z), volume: 1 }); ctx.cameraRig.shake(0.5, { pos: b.center, radius: 60 }); b.release(1.2); rig.live = 0.3; const sound = b.sound('trustee_settle', { node: rig.loc.center, volume: 1 }); void sound;
  for (let t = 0; t < TIMES.end - TIMES.crack - 0.2; ) { t += yield; const k = ease.inOutQuad(Math.min(1, t / 3.6)); rig.sink = SUNK * k; rig.heel.target = 0.05 * k; rig.pitch.target = 0.035 * k; if (t > TIMES.lamp - TIMES.crack && G.lensT > 0) { G.lensT = G.smallT = G.dieT = 0; G.drumT = 0; b.fx('purple_die', { pos: b.eyes.clone(), scale: 1.2 }); } }
  shed.stop(); seals.stop(); for (const s of b.seals) s.lit = 0; b.hush(2); yield at(TIMES.end); wrecked(b, true);
}
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b, quiet = false) {
  const { rig, glow: G, drive: D } = b; if (!quiet) { D.put(0, 0, Math.PI / 2); b.release(0.05); rig.shut.reset(1); rig.heel.reset(0.05); rig.pitch.reset(0.035); for (const k of [...RUNNERS, ...COILS]) rig.lose(k); } D.mode = 'own'; D.vx = D.vz = D.w = 0; rig.sink = SUNK; rig.live = 0; rig.shut.target = 1; rig.heel.target = 0.05; rig.pitch.target = 0.035; rig.coat.fill(0); if (!quiet) rig.grown.fill(0);
  Object.assign(G, { lens: 0, lensT: 0, drum: 0, drumT: 0, small: 0, smallT: 0, die: 0, dieT: 0, plate: 0 }); for (let i = 1; i <= SEALS; i++) rig.seal(i, false); for (const s of b.seals) { s.on = false; s.lit = 0; } b.island(true);
}
