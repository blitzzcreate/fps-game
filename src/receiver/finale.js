// The end of the Receiver, about ten seconds: the drum runs out to the bare barrel; the jib comes down, slowly, and lies across to the quay like a gangway; the lamp turns once more; the printer runs off a last ticket, LOT 1, which nobody takes; the green goes out of everything it tagged, one label a second; and the water is flat.
// It stays as a wreck. No slow motion in here: it would pull picture and sound apart.
import { Vector3 } from 'three';
import { ease, lerp, wrapPi } from '../core/math.js';
import { FLOOR } from './arena.js';
import { COCKS, LOTS, PUMPS } from './rig.js';

const _v = new Vector3();
/** Where the head of the jib comes to lie: bearing, metres from the axis, height of the middle of the fly; where the grab sits down beside it. */ export const REST = { a: Math.atan2(1, 0.22), r: 31.5, y: FLOOR + 0.42 }, GRAB = [28.6, 10.9];
export function* death(b) {
  const { rig, ctx, arena: A } = b, t0 = b.script.now, at = (s) => () => b.script.now - t0 >= s, G = b.glow, T = rig.tip, H = rig.grab; b.stagger(true); G.drum = 5; G.drumT = 0.3; b.boom(rig.at('drum_c', _v), 'large', 6); b.fx('spark_shower', { pos: rig.at('drum_c', _v).clone(), scale: 2 }); ctx.cameraRig.shake(0.8, { pos: b.eyes, radius: 80 }); ctx.game.hitstop?.(100); rig.jolt.kick(-9); rig.idle();
  // The drum runs out.
  b.doors(true); rig.spin = -26; const run = b.script.run((function* () { for (let t = 0; t < 3; ) { t += yield; rig.coil = 1 - Math.min(1, t / 3); rig.spin = -26 * (1 - (t / 3) ** 3); } rig.spin = 0; rig.live = 0; })());
  // One label a second, and with the last of them the lantern.
  const labels = b.script.run((function* () { yield 1; for (let i = LOTS; i > 0; i--) { G.labels = i - 1; const s = b.lots[i - 1]; if (s?.on) b.fx('lamp_green_die', { pos: A.world(s.x, FLOOR + 0.8, s.z), scale: 0.5, platform: A.G }); yield 1; } })());
  yield at(0.9); b.sound('receiver_jib_down', { node: rig.loc.knuckle, volume: 1 }); const s0 = { a: T.a, r: T.r, y: T.y, phi: T.phi }, da = wrapPi(REST.a - T.a), g0 = H.p.clone(); H.own = true; let look = rig.head.yaw;
  for (let t = 0; t < 6; ) { const dt = yield; t += dt; const k = ease.inOutCubic(Math.min(1, t / 3.6)), k2 = ease.inOutCubic(Math.min(1, Math.max(0, t - 1.4) / 4.6)); Object.assign(T, { a: s0.a + da * k, r: lerp(s0.r, REST.r, k2), y: lerp(s0.y, REST.y, k2), phi: lerp(s0.phi, 0, k2), fixed: true, v: 0 }); H.p.set(lerp(g0.x, GRAB[0], k), lerp(lerp(g0.y, FLOOR + 9, k), FLOOR, k2), lerp(g0.z, GRAB[1], k)); if (t > 1.5 && t < 5.5) { look += dt * (Math.PI / 2); rig.head.look = rig.head.yaw = look; } rig.ticket = Math.max(0, Math.min(1, (t - 4) / 1.6)); if (rig.ticket > 0 && !b.printed) { b.printed = true; b.sound('receiver_ticket', { node: rig.loc.printer, volume: 1 }); } }
  settle(b); const p = rig.at('tip', _v).clone(); b.fx('grab_slam', { pos: p, scale: 1.2, platform: A.G }); ctx.cameraRig.shake(0.3, { pos: p, radius: 40 }); rig.sway = 0; b.hush(2.5); run.stop(); rig.spin = rig.live = 0; rig.coil = 0; yield at(8.2); G.lensT = 0; G.smallT = 0; b.fx('lamp_green_die', { pos: b.eyes.clone(), scale: 1 }); yield at(9.4); labels.stop(); G.labels = 0; yield at(10.1);
}
/** Where it lies it can be walked on; nobody is shut in. */
function settle(b) { b.gangway(true); }
/** The same end state at once, for starting the game behind the fight. */
export function wrecked(b) { const { rig, glow: G } = b; rig.sway = rig.live = rig.spin = rig.coil = 0; rig.ticket = 1; for (const k of [...COCKS, ...PUMPS]) rig.lose(k); rig.level(REST.a, REST.r, REST.y); rig.doors.reset(1); rig.grab.own = true; rig.grab.p.set(GRAB[0], FLOOR, GRAB[1]); Object.assign(G, { lens: 0, lensT: 0, drum: 0, drumT: 0, labels: 0, small: 0, smallT: 0, tank: 0 }); b.doors(true); b.gangway(true); }
