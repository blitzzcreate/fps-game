// The cutscenes of part two, added to Cinematics. Same frame as in cinematics.js. The train that is not on stage is shown by stage.showGhost():
// before the crossing that is the Vesper (to the right), afterwards the Meridian (to the left).
import { Vector3 } from 'three';
import { clamp01, ease, lerp, smoothstep } from '../core/math.js';
import { beside, LINES_APART, meridianBeside } from './sections/common.js';

const SPLIT = { x: 36, z: -66 }; // where the truck rides when the picture cuts away from it

export const partTwoScenes = {
  /** Dusk. A second train draws level on the right, and a truck comes up beside the engine. Ends with the player on it. */
  *vesperAlongside() {
    const { m, ctx, dir } = this, { stage } = m; if (!stage.ghost) stage.showGhost(2, LINES_APART, 84); const g = stage.ghost; dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        // Over the engine's shoulder: lamps, then what carries them.
        { dur: 6, cam: [[10.5, 17.5, -116], [11.5, 18.2, -122]], look: (u, t, o) => o.set(g.x - 8, lerp(9, 12, u), g.z - lerp(40, 78, ease.inOutQuad(u))), fov: [44, 34], hand: 0.5, start: () => { g.z = Math.min(g.z, 84); stage.moveGhost(LINES_APART, 20, { smooth: 3.4, maxSpeed: 13 }); }, cues: [[0.7, () => m.say('auditor_hello', { priority: 'urgent' })], [1.2, () => m.sound('train_pass', { volume: 0.8 })]] },
        // On the last of the salt, between the lines: she comes past.
        { dur: 5.2, cam: [[43, 1.3, -150], [41, 1.7, -154]], look: (u, t, o) => o.set(g.x - 6, lerp(7, 10, u), g.z - 122), fov: [54, 46], hand: 1, start: () => { g.z = 34; stage.moveGhost(LINES_APART, 0, { smooth: 2.6, maxSpeed: 9 }); }, on: (t) => ctx.cameraRig.setRumble(0.25 + 0.2 * clamp01(t / 3)), cues: [[0.6, () => m.say('lark_vesper_2')]] },
        // The truck.
        { dur: 5.6, cam: [[23, 10.8, -152], [21.5, 10, -149]], look: (u, t, o) => { const v = stage.vehicle('outrider_a').base; o.set(v.x, 6.5, v.z); }, fov: [46, 52], hand: 0.8, start: () => { stage.place('outrider_a', 26, -58); stage.drive('outrider_a', beside(2.6), -128, { maxSpeed: 19, smooth: 1.6, weave: 0.5 }); }, on: () => ctx.cameraRig.setRumble(0.2) },
      ]);
      if (dir.skipped) m.dialogue.clear(); g.x = LINES_APART; g.z = 0; stage.moveGhost(LINES_APART, 0); stage.place('outrider_a', beside(2.6), -128); m.put('outrider_a', 'land', -10); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** Half way across, on the black ground. The cut between the two shots is where the Vesper becomes the train on stage. */
  *partTwo() {
    const { m, ctx, dir } = this, { stage } = m; let done = false; dir.begin(); ctx.weapons.setHidden?.(true);
    const change = () => { if (done) return; done = true; m.carry('outrider_a', () => { ctx.convoy.setTrain(2); stage.dropGhost(); meridianBeside(m); stage.place('outrider_a', -36, 138); }); stage.drive('outrider_a', -12, 131, { maxSpeed: 7, smooth: 2.4, weave: 0.4 }); };
    try {
      yield* dir.play([
        { dur: 3.8, cam: [[43.5, 1.1, -86], [44, 1.25, -81]], look: (u, t, o) => { const v = stage.vehicle('outrider_a').base; o.set(v.x, 4.4, v.z + 2); }, fov: [52, 46], hand: 1.2, start: () => { stage.place('outrider_a', SPLIT.x, SPLIT.z); stage.drive('outrider_a', SPLIT.x + 1, SPLIT.z - 6, { maxSpeed: 5, weave: 0.5 }); }, on: () => ctx.cameraRig.setRumble(0.35) },
        { dur: 5.4, cam: [[-44, 27, 184], [-38, 23, 170]], look: [[2, 9, 66], [3, 9, 54]], fov: [50, 44], hand: 0.4, start: change, cues: [[0.7, () => ctx.ui.banner?.('THE VESPER', 'Part two. Foundry train, the Char', 3.6)]] },
      ]);
      dir.release(0); /* a skip must not show the new train through the old camera */ change(); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.('THE VESPER', 'Part two. Foundry train, the Char', 2.6); } stage.place('outrider_a', -12, 131); m.put('outrider_a', 'land', -14); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** Lamps in the dark at the far end of the cast house, then the legs, then all of her. Ends in the player's eyes. */
  *auditorReveal() {
    const { m, ctx, dir } = this, A = ctx.auditor, real = !!A?.rig && !!A?.enter, P = ctx.convoy.get('casthouse'), mid = A?.center ?? P.toWorld(new Vector3(0, 13, -16), new Vector3()), p = ctx.player; dir.begin(); ctx.weapons.setHidden?.(true); p.dismount?.();
    try {
      yield* dir.play([
        { dur: 4.8, frame: 'casthouse', cam: [[2.3, 9.5, 25], [1.5, 9.1, 22.4]], look: [[0, 11, -28], [0, 12, -20]], fov: [54, 44], hand: 0.7, start: () => { if (A?.enter) m._try(() => A.enter({ seconds: 8.4 }), 'auditor enter'); }, on: (t) => ctx.cameraRig.setRumble(0.35 * clamp01(t / 4)), cues: [[0.9, () => m.say('auditor_boss_1', { priority: 'urgent' })], [2.2, () => { if (!real) m.sound('auditor_horn'); }]] },
        // Beside the rail: a drive truck goes by.
        { dur: 3.2, cam: (u, t, o) => o.set(-11.2 - u * 0.5, 7.7 + u * 0.5, mid.z + lerp(9, 6, u)), look: (u, t, o) => o.copy(mid).setX(-6.8).setY(lerp(8.2, 10.5, smoothstep(0.3, 1, u))), fov: [58, 52], hand: 1.3, start: () => { m.weather('ashfall', 6); }, on: () => ctx.cameraRig.setRumble(0.7) },
        { dur: 4.8, frame: 'casthouse', lookFrame: 'convoy', cam: [[-2.6, 9.3, 15.4], [-2.2, 9.5, 13.6]], look: (u, t, o) => { o.copy(mid).setY(lerp(8, mid.y - 1.5, ease.inOutCubic(clamp01(t / 2.4)))); o.x -= lerp(0, 5, smoothstep(0.5, 2, t)); /* room for the title on the left */ }, fov: (t) => lerp(30, 38, smoothstep(0.2, 2.6, t)), hand: 0.9, on: () => ctx.cameraRig.setRumble(0.3), cues: [[1.5, () => { ctx.ui.banner?.('THE AUDITOR', 'Straddle crane, Vesper cast house', 2.6); m.music('auditor_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('auditor_1', 1); } if (p.body.platform !== P || m.local('casthouse').z < 12) m.put('casthouse', 'cp_auditor'); p.yaw = 0; p.pitch = 0.12; yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** She seizes and burns, about ten seconds. The cameras stay off the car, whatever comes down on it. The player ends up on the front side of the wreck. */
  *auditorFalls() {
    const { m, ctx, dir } = this, A = ctx.auditor, P = ctx.convoy.get('casthouse'), mid = A?.center ?? P.toWorld(new Vector3(0, 13, -4), new Vector3()), z = mid.z; dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        { dur: 3.5, cam: [[-19, 11, z + 19], [-18, 10, z + 15]], look: (u, t, o) => o.copy(mid).setY(11), fov: [54, 48], hand: 1.2, on: () => ctx.cameraRig.setRumble(0.6) },
        { dur: 3.3, cam: [[13.5, 8.4, z - 13], [14.2, 8.8, z - 10]], look: (u, t, o) => o.copy(mid).setY(lerp(12.5, 9.5, u)), fov: [56, 50], hand: 1.3, on: () => ctx.cameraRig.setRumble(0.5) },
        { dur: 4, cam: [[-10, 29, z + 25], [-13, 33, z + 29]], look: (u, t, o) => o.copy(mid).setY(9), fov: [46, 42], hand: 0.5 },
      ]);
      if (dir.skipped) m.dialogue.clear(); const l = m.local('casthouse').z, w = P.toLocal(new Vector3().copy(mid), new Vector3()).z; m.put('casthouse', [0, 7, Math.max(-28.6, Math.min(l, w - 8))]); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  // ── Ending ── The lever is down. Both trains slow, the sun comes up over the Char.
  *ending() {
    const { m, ctx, dir } = this, C = ctx.convoy; dir.begin(); ctx.weapons.setHidden?.(true); if (!m.stage.ghost) meridianBeside(m); const squeal = m.sound('brake_squeal_loop', { volume: 0.5, loop: true });
    try {
      yield* dir.play([
        // The console. It moves this time.
        { dur: 3.6, frame: 'vesper', cam: [[3.0, 9.6, 26.2], [2.6, 9.3, 25.2]], look: [[0, 8.3, 20], [0, 8.6, 19.6]], fov: [46, 40], hand: 0.8, start: () => { C.targetSpeed = 15; m.weather('dawn', 11); }, on: () => ctx.cameraRig.setRumble(0.45) },
        // Between the two lines, both trains in the picture.
        { dur: 7.2, cam: [[-36, 6, -146], [-40, 9, -164], [-43, 12, -176]], look: [[-20, 10, -90], [-34, 10, -76]], fov: [62, 54], hand: 0.4, start: () => { C.targetSpeed = 5; }, on: (t) => ctx.cameraRig.setRumble(0.2 * (1 - t / 7.2)), cues: [[1.3, () => m.say('lark_win2_2')]] },
        // She rolls to a stop.
        { dur: 5.2, frame: 'ground', lookFrame: 'convoy', cam: [[13.5, 0.9, -154], [13, 1, -154]], look: [[5, 5, -130], [4, 7, -128]], fov: [46, 42], hand: 0.3, start: () => { C.targetSpeed = 0; squeal?.stop?.(2.5); } },
        // Both of them, very small, and the sun.
        { dur: 11.5, cam: [[-122, 5, -236], [-134, 11, -250], [-142, 19, -258]], look: [[-46, 12, -116], [-46, 15, -104]], fov: [40, 36], hand: 0.2, cues: [[1.4, () => m.say('lark_end')]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); ctx.environment.setWeather?.('dawn', 0); C.targetSpeed = 0; }
    } finally { squeal?.stop?.(0.3); ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
