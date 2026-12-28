// The cutscenes of part five, added to Cinematics. World frame as before: the tower takes the place of the town, its front door at z = 104, each hall further forward (-Z) and higher than the last:
// lobby 0 m, records 12, counting 24, boardroom 40, the back of the Chair at z = -146. Coordinates given with a `frame` are those of that hall, so their height counts from its own floor.
import { Vector3 } from 'three';
import { clamp01, ease, lerp, noise1, smoothstep } from '../core/math.js';
import { facade, outside } from './facade.js';
import { inOffice, runHoists } from './sections/common.js';

const TITLE = ['HEAD OFFICE', 'Part five. Visitors: none to date'];
export const partFiveScenes = {
  /** The tower from outside (facade.js), or the halls as they are from within. */
  _outside(on) { if (on && this.shell === undefined) this.shell = facade(this.ctx); outside(this.ctx, this.shell, on); },
  /** Shutters going up, a table for two, and a notice. Then the tower: from the square, from its foot, and the hall behind its door. The town gives way to it at the fifth cut. */
  *meeting() {
    const { m, ctx, dir } = this, skiff = this.getSkiff(), lines = {}; let done = false; dir.begin(); ctx.weapons.setHidden?.(true);
    const change = () => { if (done) return; done = true; inOffice(m, 'lobby'); m.put('lobby', 'office_start'); };
    /** Lark goes round the tower, counting floors. */
    const circle = (t) => { const a = 0.9 + t * 0.09; skiff.position.set(Math.sin(a) * 44, 34 + noise1(t * 0.5, 3) * 0.5, 30 + Math.cos(a) * 62); skiff.rotation.set(-0.05, a + Math.PI / 2, 0.12); this.tilt = -0.5; skiff.updateMatrixWorld(true); };
    try {
      yield* dir.play([
        // The rows, a minute after closing time: every shutter on its way up.
        { dur: 6, frame: 'rows', cam: [[6.5, 1.7, 26.6], [6.5, 1.8, 24.4]], look: [[7.4, 3.2, -6], [7.4, 3.4, -10]], fov: [50, 44], hand: 0.25, cues: [[1.6, () => { lines.notice = m.say('office_meeting', { priority: 'urgent' }); }]] },
        // The market street, and the horn speakers over it.
        { dur: 6.4, frame: 'halt', cam: [[-1.6, 1.9, 9.8], [-1.6, 2.9, 9]], look: [[0.6, 4.6, -6], [1.4, 6.4, -8]], fov: [58, 52], hand: 0.25 },
        // All of the town, in good light, with a line through the middle of it, and what has been standing at the edge of it all the time.
        { dur: 8, cam: [[-13, 19, 52], [-12, 23, 58]], look: (u, t, o) => { const k = ease.inOutCubic(clamp01((t - 1.6) / 4.6)), a = lerp(0.17, 0.795, k); o.set(-12 + Math.sin(a) * 300, lerp(-30, 38, k), 56 - Math.cos(a) * 300); }, fov: (t) => lerp(50, 30, ease.inOutCubic(clamp01((t - 2.2) / 4.6))), start: () => ctx.environment?.town?.tower?.set(876) /* company time, as in the halls two minutes later */, hand: 0.3, wait: () => !lines.notice?.done },
        // The table that was laid for breakfast.
        { dur: 5, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.5, 1.88, 26.2]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.3, 22.4]], fov: [48, 42], hand: 0.4, dof: { focus: [1.6, 2], aperture: 0.6 }, wait: () => !lines.lunch?.done, cues: [[0.5, () => { lines.lunch = m.say('lark_hq_1'); }]] },
        // The end of the company line: a stepped block, each floor further back than the last.
        { dur: 8.4, cam: [[-52, 7, 214], [-46, 9, 200]], look: [[4, 21, 20], [4, 30, 0]], fov: [40, 34], hand: 0.3, start: () => { change(); this._outside(true); skiff.visible = true; circle(0); }, on: (t) => circle(t), wait: () => !lines.tower?.done, cues: [[0.4, () => { lines.tower = m.say('lark_hq_2'); }], [1.2, () => ctx.ui.banner?.(...TITLE, 4)]] },
        // From its foot, at the front door. One has to look up a long way: the name, the seal, and then one step after another to the clock.
        { dur: 5.4, cam: [[-17, 1.7, 131], [-24, 3.4, 138], [-29.6, 17, 146]], look: (u, t, o) => { const k = ease.inOutCubic(clamp01((t - 0.9) / 3.6)); o.set(lerp(0, 5, k), lerp(4, 31, k), lerp(104, 50, k)); }, fov: (t) => lerp(34, 52, ease.inOutCubic(clamp01((t - 0.9) / 3.6))), hand: 0.5, on: (t) => circle(9 + t) },
        // Inside: the desk, the lamps, a hoist going up by itself.
        { dur: 4.8, frame: 'lobby', cam: [[-7, 2.1, 14.4], [-6.4, 2.2, 13.2]], look: [[0, 3.4, -8], [0, 8, -8]], fov: [62, 56], hand: 0.3, start: () => { change(); this._outside(false); skiff.visible = false; m.music('office_explore', 3); } },
      ]);
      dir.release(0); /* a skip must not show the tower through the old camera */ change(); skiff.visible = false; if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); m.music('office_explore', 2); } m.put('lobby', 'office_start'); yield 0.03;
    } finally { this._outside(false); ctx.weapons.setHidden?.(false); skiff.visible = false; dir.finish(); }
  },

  /** The blinds come down, and round the headrest of an empty chair the lamps come on one by one. Ends in the player's eyes, facing it. */
  *chairmanArrives() {
    const { m, ctx, dir } = this, B = ctx.chairman, real = !!B?.rig, P = ctx.convoy.get('boardroom'), eyes = P.markerWorld('chairman_eye'), seal = P.markerWorld('chairman_seal'), p = ctx.player, face = (o) => o.copy(B?.eyes ?? eyes), mid = (o) => o.copy(B?.center ?? seal); dir.begin(); ctx.weapons.setHidden?.(true); p.dismount?.();
    try {
      yield* dir.play([
        // Down the table, to nobody.
        { dur: 5, frame: 'boardroom', cam: [[0.9, 2.7, 31], [0.7, 2.6, 26.4]], look: [[0, 3.4, -20], [0, 5.4, -30]], fov: [50, 40], hand: 0.4, start: () => { if (B?.enter) m._try(() => B.enter({ seconds: 9 }), 'chairman enter'); m.blinds(1, 3.6); m.weather('blackout', 4); m.music('none', 1.5); }, cues: [[1.4, () => m.say('chair_boss_1', { priority: 'urgent' })]] },
        // The headrest. A lamp, another lamp, and then all of them.
        { dur: 4, frame: 'boardroom', lookFrame: 'convoy', cam: [[5.6, 6.6, -18.6], [5, 7, -20.2]], look: (u, t, o) => face(o), fov: [42, 34], hand: 0.5, on: (t) => ctx.cameraRig.setRumble(0.06 * t) },
        // All of it, from where a visitor would stand with their hat in their hands.
        { dur: 4.6, frame: 'boardroom', lookFrame: 'convoy', cam: [[6.4, 2.1, -4], [6.1, 2.1, -6.4]], look: (u, t, o) => { mid(o); o.y = P.position.y + lerp(2.4, 6.4, ease.inOutCubic(clamp01(t / 2.2))); o.x -= lerp(0, 4.5, smoothstep(0.4, 1.8, t)); /* room for the title on the left */ }, fov: [46, 54], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3), cues: [[1, () => { if (!real) m.sound('chairman_horn'); }], [1.3, () => { ctx.ui.banner?.('THE CHAIRMAN', 'In the chair since the line opened', 2.8); m.music('chairman_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.blinds(1, 0); m.weather('blackout', 0); m.music('chairman_1', 1); } m.put('boardroom', 'cp_chairman'); p.pitch = 0.05; yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** About ten seconds: the lamps go out round the ring, every clock stops, the floor settles, and the afternoon comes back in. */
  *chairmanFalls() {
    const { m, ctx, dir } = this, B = ctx.chairman, P = ctx.convoy.get('boardroom'), eyes = P.markerWorld('chairman_eye'), light = () => { m.weather('afternoon', 5); if (!B?.dying) m.blinds(0, 4.5); /* he pulls them up himself */ }; dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        { dur: 4, frame: 'boardroom', lookFrame: 'convoy', cam: [[-5.4, 6.4, -18.4], [-4.8, 6.8, -20]], look: (u, t, o) => o.copy(B?.eyes ?? eyes), fov: [46, 38], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.35) },
        // From the gallery, along the whole of the room that he was.
        { dur: 3.6, frame: 'boardroom', cam: [[-17.2, 6.4, -9.6], [-17.2, 6.5, -7.4]], look: [[-2, 4, -30], [0, 3, -28]], fov: [56, 50], hand: 0.7, on: (t) => ctx.cameraRig.setRumble(0.35 * clamp01(1.3 - t / 3)) },
        { dur: 3.8, frame: 'boardroom', cam: [[1.2, 2.6, 24.6], [1.4, 2.8, 27.6]], look: [[0, 5, -30], [0, 6, -30]], fov: [46, 52], hand: 0.4, start: light },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.weather('afternoon', 0); if (!B?.dying) m.blinds(0, 0.6); } m.put('boardroom', 'cp_chairman'); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** The gavel. The blinds go all the way up, the hoists stand still, and down on the line the first train of the afternoon does not leave. */
  *adjourned() {
    const { m, ctx, dir } = this, lines = {}; dir.begin(); ctx.weapons.setHidden?.(true); let quiet = false; const still = () => { if (quiet) return; quiet = true; m.blinds(0, 3.5); m.weather('afternoon', 3); };
    try {
      yield* dir.play([
        // A very small hammer.
        { dur: 4.4, frame: 'boardroom', cam: [[2.5, 2.35, -18.3], [2.2, 2.2, -18]], look: [[0, 1.55, -16.3], [0, 1.55, -16.3]], fov: [40, 34], hand: 0.35, dof: { focus: [3, 2.8], aperture: 0.5 }, cues: [[0.8, () => { lines.end = m.say('office_hq_adjourned', { priority: 'urgent' }); }]] },
        // The room, with the sun let in.
        { dur: 6, frame: 'boardroom', cam: [[-11.5, 6.4, 27], [-10.5, 6.8, 29.4]], look: [[4, 3, -10], [3, 4, -20]], fov: [58, 52], hand: 0.25, start: still },
        // The front hall, where nothing goes up any more.
        { dur: 6, frame: 'lobby', cam: [[8.4, 9.6, 20.4], [8.9, 10.4, 21]], look: [[-2, 4, -8], [-2, 5, -8]], fov: [54, 50], hand: 0.2, start: () => runHoists(m), wait: () => !lines.end?.done },
        // Out of a window on the right, down to the platform beside the line, and along it to the town.
        { dur: 8.6, frame: 'boardroom', cam: [[18.9, 6.5, -9.2], [20.4, 6.7, -9.8]], look: [[98, -38, 12], [180, -34, -44]], fov: [58, 42], hand: 0.3, wait: () => !lines.train?.done, cues: [[1, () => { lines.train = m.say('lark_win5_2'); }]] },
      ]);
      dir.release(0); still(); if (dir.skipped) { m.dialogue.clear(); m.blinds(0, 0); m.weather('afternoon', 0); }
    } finally { ctx.weapons.setHidden?.(true); dir.finish(); }
  },
};
