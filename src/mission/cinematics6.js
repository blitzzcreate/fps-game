// The cutscenes of part six, added to Cinematics. World frame as before. Three places: Head Office from within and from its foot with the headframe beside it (train 5, biomes 'office' and 'pithead'; the headframe stands at x -37, z 62,
// the town lies 280 m off on the right), the town itself (train 4), and the pit (train 6). Coordinates given with a `frame` are those of that hall, section or district.
import { Vector3 } from 'three';
import { clamp01, ease, lerp, smoothstep } from '../core/math.js';
import { facade } from './facade.js';
import { inOffice, onTown, runHoists, runLines } from './sections/common.js';
import { inPit, onCage } from './sections/pit.js';

const TITLE = ['NUMBER ONE PIT', 'Part six. Authorised persons only'], WHEELS = [-37, 37, 62];
/** A shot from a camera marker of the pit: it stands there and drifts a little towards what it looks at. */
const from = (ctx, id, name, o = {}) => { const k = ctx.convoy.get(id).marker(name), a = k.pos, b = new Vector3(...k.look), d = b.clone().sub(a).setY(0).normalize().multiplyScalar(o.drift ?? 0.9); return { frame: id, cam: [a.toArray(), a.clone().add(d).toArray()], look: k.look, fov: [60, 54], hand: 0.35, ...o }; };

export const partSixScenes = {
  /** Head Office from its foot: the tower from outside, the headframe beside it. */
  _pithead(weather, turns) { const { m, ctx } = this; if (ctx.convoy.train !== 5) inOffice(m, 'lobby', { weather }); m.biome('pithead', 0); m.weather(weather, 0); runHoists(m); this.shell ??= facade(ctx); this._outside(true); m._try(() => ctx.environment.headframe?.(turns, true), 'headframe'); },

  /** The buckets are still running. The boardroom shudders, the town moves, and the shaft the company was built round is at the foot of the tower. Ends on the cage, at the top. */
  *subsidence() {
    const { m, ctx, dir } = this, lines = {}; let there = false; dir.begin(); ctx.weapons.setHidden?.(true); const shake = (k) => (t) => ctx.cameraRig.setRumble(k * clamp01(1.4 - Math.abs(t - 2.4) / 1.8));
    const down = () => { if (there) return; there = true; this._outside(false); inPit(m, 'landing', { lamp: false, main: true }); onCage(m, 'top'); };
    try {
      yield* dir.play([
        // The table, just adjourned. The gavel is not quite still.
        { dur: 6.4, frame: 'boardroom', cam: [[2.4, 2.3, -18.2], [2.1, 2.15, -17.9]], look: [[0, 1.55, -16.3], [0, 1.6, -16.6]], fov: [42, 34], hand: 0.3, dof: { focus: [2.9, 2.7], aperture: 0.5 }, start: () => { m.blinds(0, 0); m.weather('afternoon', 0); }, on: shake(0.5), wait: () => !lines.pit?.done, cues: [[0.7, () => { lines.pit = m.say('office_pit', { priority: 'urgent' }); }]] },
        // Out of the window: the town, and a line of buckets that nobody has ordered.
        { dur: 7, frame: 'boardroom', cam: [[24.4, 6.5, -9.2], [25.4, 6.9, -9.8]], look: [[250, -32, -52], [250, -32, -58]], fov: [36, 22], hand: 0.25, wait: () => !lines.see?.done, cues: [[0.5, () => { lines.see = m.say('lark_pit_1'); }]] },
        // The table that was laid for breakfast.
        { dur: 4.6, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.5, 1.88, 26.2]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.3, 22.4]], fov: [46, 40], hand: 0.4, dof: { focus: [1.6, 2], aperture: 0.6 }, start: () => { onTown(m, null, { pressure: 0, weather: 'afternoon' }); runLines(m, 'halt'); }, on: shake(0.6), cues: [[0.4, () => m.sound('subside', { volume: 0.7 })]] },
        // The foot of the tower, from the other side: it has had a headframe beside it all the time.
        { dur: 7.4, cam: [[-96, 2.2, 176], [-88, 3.4, 166]], look: [[-24, 24, 60], [-26, 30, 60]], fov: [50, 42], hand: 0.3, start: () => this._pithead('afternoon', 0.35), wait: () => !lines.order?.done, cues: [[0.5, () => { lines.order = m.say('office_pit_order', { priority: 'urgent' }); }], [1.4, () => ctx.ui.banner?.(...TITLE, 4)]] },
        // From between its legs, up to the wheels, which are turning.
        { dur: 6.4, cam: [[-66, 1.7, 88], [-62, 1.9, 84]], look: (u, t, o) => o.set(WHEELS[0], lerp(12, WHEELS[1], ease.inOutCubic(clamp01((t - 0.4) / 3.4))), WHEELS[2]), fov: [58, 46], hand: 0.5, wait: () => !lines.down?.done, cues: [[0.4, () => { lines.down = m.say('lark_pit_2'); }]] },
      ]);
      dir.release(0); /* a skip must not show the shaft through the old camera */ down(); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); } yield 0.03;
    } finally { this._outside(false); ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** The main goes out, one lamp after another, over people who do not need it. */
  *lampsOut() {
    const { m, ctx } = this, out = () => { m.shudder(0.6, 3); m.main('landing', false, 2.2); };
    yield* this.glance([from(ctx, 'landing', 'cam_landing', { dur: 4.2, fov: [58, 50], cues: [[0.7, out]] })]); if (m.lit('landing')) out(); /* skipped at once */
  },
  /** The first look into a district. */
  *district(id, title, sub) { const { ctx } = this; yield* this.glance([from(ctx, id, `cam_${id}`, { dur: 3.8, cues: [[0.4, () => ctx.ui.caption?.(title, sub, 3.4, true)]] })]); },

  /** One looks for a machine in front of the wall, and it is the wall. Ends in the player's eyes, facing it. */
  *numberoneArrives() {
    const { m, ctx, dir } = this, B = ctx.numberone, real = !!B?.active || !!B?.center, P = ctx.convoy.get('face'), home = P.markerWorld('numberone_drum'), eyes = P.markerWorld('numberone_eye'), eye = (o) => o.copy(B?.eyes ?? eyes), p = ctx.player; dir.begin(); ctx.weapons.setHidden?.(true); p.dismount?.();
    try {
      yield* dir.play([
        // The length of the room. Props, pillars, a belt, and at the end of it salt. Then it moves.
        from(ctx, 'face', 'cam_face', { dur: 4.8, fov: [54, 42], start: () => { if (B?.enter) m._try(() => B.enter({ seconds: 9 }), 'numberone enter'); m.music('none', 1.5); }, on: (t) => ctx.cameraRig.setRumble(0.08 * t) }),
        // From in front of the rail, up it, to the big lamp.
        from(ctx, 'face', 'cam_face_2', { dur: 4, lookFrame: 'convoy', look: (u, t, o) => eye(o).lerp(home, 1 - ease.inOutCubic(clamp01(t / 2.8))), fov: [60, 48], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3), cues: [[0.6, () => { if (!real) m.say('pit_boss_1', { priority: 'key', once: true }); }]] }),
        // All of it: forty metres.
        { dur: 4.6, frame: 'face', lookFrame: 'convoy', cam: [[5.2, 2.2, -17], [5.4, 2.5, -13.8]], look: (u, t, o) => { eye(o); o.y = lerp(4.4, 5.2, u); o.x -= lerp(0, 5, smoothstep(0.4, 1.8, t)); /* room for the title on the left */ }, fov: [70, 80], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.35), cues: [[1, () => { if (!real) m.sound('numberone_horn'); }], [1.3, () => { ctx.ui.banner?.('NUMBER ONE', 'First machine of the company. Standing order: more', 2.8); m.music('numberone_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('numberone_1', 1); } m.put('face', 'cp_numberone', -12, 3); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** About ten seconds: the drum runs down, the lamps go out, the big one last, and the roof stays where it is. */
  *numberoneFalls() {
    const { m, ctx, dir } = this, B = ctx.numberone, P = ctx.convoy.get('face'), home = P.markerWorld('numberone_drum'), eyes = P.markerWorld('numberone_eye'); dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        { dur: 3.6, frame: 'face', lookFrame: 'convoy', cam: [[4.4, 2.8, -20.6], [4, 3, -21.6]], look: (u, t, o) => o.copy(home), fov: [50, 42], hand: 0.9, on: () => ctx.cameraRig.setRumble(0.4) },
        { dur: 3.6, frame: 'face', cam: [[5.4, 5.6, -5], [5.2, 5.8, -3]], look: [[-9, 4.4, -30], [-6, 4.8, -30]], fov: [58, 52], hand: 0.7, on: (t) => ctx.cameraRig.setRumble(0.35 * clamp01(1.3 - t / 3)) },
        // The last lamp.
        { dur: 3.8, frame: 'face', lookFrame: 'convoy', cam: [[-4.6, 3, -8], [-4.8, 3.2, -4]], look: (u, t, o) => o.copy(B?.eyes ?? eyes), fov: [44, 50], hand: 0.4 },
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('face', 'cp_numberone', -12); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** Twenty-four hours after the drop. The wheels run down, the ropeway stops, and the last bucket hangs over the market. */
  *oneBell() {
    const { m, ctx, dir } = this, lines = {}, E = ctx.environment, last = new Vector3(3.7, 6.7, -11); let town = false, held = false; dir.begin(); ctx.weapons.setHidden?.(true);
    /** The town, and the last of what is on the line. */
    const still = () => {
      if (town) return; town = true; this._outside(false); onTown(m, null, { pressure: 0, weather: 'evening' }); runLines(m, 'halt'); m._try(() => E.ropeway?.(0, true), 'far ropeway'); m.put('halt', 'cp_halt');
    };
    /** One more comes along the line and stays where the camera is looking; after four seconds whatever there is stays where it is. */
    const stay = (t) => { if (held) return; const H = ctx.convoy.get('halt'), at = new Vector3(); if (t > 4.2 || m.buckets('halt', 'a').some((b) => { H.toLocal(b.pos, at); return Math.hypot(at.x - last.x, at.z - last.z) < 0.4; })) { held = true; m.hold('halt', 'a', 90); } };
    try {
      yield* dir.play([
        // The wheels, and then no wheels.
        { dur: 6.6, cam: [[-66, 1.7, 88], [-65, 2.4, 87]], look: [WHEELS, [WHEELS[0], WHEELS[1] + 0.6, WHEELS[2]]], fov: [40, 34], hand: 0.35, start: () => { this._pithead('evening', 0.35); m._try(() => E.ropeway?.(1, true), 'far ropeway'); }, cues: [[1.4, () => m._try(() => E.headframe?.(0), 'headframe')]] },
        // Past the corner of the tower, over the salt to the town. Nothing goes out over it any more.
        { dur: 6.4, cam: [[38, 20, 150], [36, 25, 158]], look: [[285, 14, -215], [285, 18, -215]], fov: [36, 28], hand: 0.3, cues: [[2.6, () => { lines.sun = m.say('lark_win6_2', { priority: 'key' }); }], [1, () => m._try(() => E.ropeway?.(0), 'far ropeway')]] },
        // The last bucket.
        { dur: 6.4, frame: 'halt', cam: [[-1.5, 1.9, -1.6], [-1.5, 2.2, -0.8]], look: (u, t, o) => o.copy(last), fov: [58, 48], hand: 0.25, start: still, on: stay, wait: () => !lines.sun?.done },
      ]);
      dir.release(0); still(); stay(99); if (dir.skipped) m.dialogue.clear();
    } finally { this._outside(false); ctx.weapons.setHidden?.(true); dir.finish(); }
  },
};
