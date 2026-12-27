// The cutscenes of part three, added to Cinematics. World frame as before: the yard takes the place of the trains, its rear wall at z = 104, the
// tower at z = -136, the main line with the Matins outside the right wall (x = 34) and the town a kilometre ahead.
import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp01, ease, lerp, noise1, smoothstep, wrapPi } from '../core/math.js';
import { meridianBeside, onYard, spurCrew, YD } from './sections/common.js';

const _a = new Vector3(), _t = new Vector3();
/** Beside the balcony of the Vesper, door towards the train. */ const PICKUP = { pos: new Vector3(14.6, 6.7, -80), yaw: 0 };
/** Over the rear wall of the yard, door towards the tower. As close as Lark gets. */ const SETDOWN = { pos: new Vector3(0.5, 5.9, 105.6), yaw: -1.35 };
const CABIN = new Vector3(0, 15.6, -136.4), MAIN_LINE = 34, BLADES = 44, DRAG = new Vector3(52, 0, 154);

/** The skiff along a line of points: nose where it is going, banking into turns, flaring into a hover with a given heading when there is one. */
function flight(points, end = null) {
  const c = new CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new Vector3(...p))), false, 'centripetal'); c.arcLengthDivisions = 100;
  return (cine, k, t) => {
    const s = cine.skiff, u = clamp01(k), w = (a, b) => noise1(t * a, b); c.getPointAt(u, s.position); c.getTangentAt(Math.min(u, 0.995), _t); const head = Math.atan2(-_t.x, -_t.z); c.getTangentAt(Math.min(u + 0.05, 1), _t); const turn = wrapPi(Math.atan2(-_t.x, -_t.z) - head), late = end ? smoothstep(0.55, 1, u) : 0;
    s.position.x += w(0.5, 1) * 0.14; s.position.y += w(0.6, 2) * 0.12; s.position.z += w(0.4, 3) * 0.1; cine.tilt = lerp(-1.2, 0, late); s.rotation.set(lerp(-0.2, 0.02, late) + (end ? Math.sin(clamp01((u - 0.4) / 0.6) * Math.PI) * 0.28 : 0) + w(0.7, 4) * 0.012, end ? head + wrapPi(end.yaw - head) * late : head, Math.max(-0.6, Math.min(0.6, turn * 3)) * (1 - late) + w(0.6, 5) * 0.02); s.updateMatrixWorld(true);
  };
}
/** Hanging in the air at a spot. */
const hover = (cine, { pos, yaw }, t) => { const s = cine.skiff, w = (a, b) => noise1(t * a, b); cine.tilt = 0; s.position.set(pos.x + w(0.5, 1) * 0.14, pos.y + w(0.6, 2) * 0.12, pos.z + w(0.4, 3) * 0.1); s.rotation.set(0.02 + w(0.7, 4) * 0.012, yaw, 0.03 + w(0.6, 5) * 0.02); s.updateMatrixWorld(true); };
/** Where the Matins is, or would be. */
const matinsAt = (ctx, out, guess) => { const n = ctx.convoyArt.matins?.node; return n?.visible !== false && n?.getWorldPosition ? n.getWorldPosition(out) : out.copy(guess); };

export const partThreeScenes = {
  /** The lever is down. Both trains roll to a stop on the Char, the sun comes up, and then the yard speaks. Lark comes round with the skiff. */
  *theCall() {
    const { m, ctx, dir } = this, C = ctx.convoy, skiff = this.getSkiff(); dir.begin(); ctx.weapons.setHidden?.(true); if (!m.stage.ghost) meridianBeside(m); const squeal = m.sound('brake_squeal_loop', { volume: 0.5, loop: true }), come = flight([[70, 46, 70], [48, 26, 6], [26, 11, -52], PICKUP.pos], PICKUP); const lines = {};
    try {
      yield* dir.play([
        // The console. It moves this time.
        { dur: 3.2, frame: 'vesper', cam: [[3.0, 9.6, 26.2], [2.6, 9.3, 25.2]], look: [[0, 8.3, 20], [0, 8.6, 19.6]], fov: [46, 40], hand: 0.8, start: () => { C.targetSpeed = 13; m.weather('dawn', 10); }, on: () => ctx.cameraRig.setRumble(0.45) },
        // Between the two lines, both trains in the picture.
        { dur: 6.4, cam: [[-36, 6, -146], [-40, 9, -164], [-43, 12, -176]], look: [[-20, 10, -90], [-34, 10, -76]], fov: [62, 54], hand: 0.4, start: () => { C.targetSpeed = 4; }, on: (t) => ctx.cameraRig.setRumble(0.2 * (1 - t / 6.4)), cues: [[0.8, () => m.say('lark_win2_2')]] },
        // She rolls to a stop.
        { dur: 3.8, frame: 'ground', lookFrame: 'convoy', cam: [[13.5, 0.9, -154], [13, 1, -154]], look: [[5, 5, -130], [4, 7, -128]], fov: [46, 42], hand: 0.3, start: () => { C.targetSpeed = 0; squeal?.stop?.(2.5); } },
        // Both of them, very small, and the sun. It would be a good place to end.
        { dur: 10.5, cam: [[-122, 5, -236], [-134, 11, -250], [-142, 19, -258]], look: [[-46, 12, -116], [-46, 15, -104]], fov: [40, 36], hand: 0.2, start: () => { C.targetSpeed = 0; }, wait: () => !lines.call?.done, cues: [[1.7, () => m.sound('dispatch_horn', { volume: 0.5 })], [3, () => { lines.call = m.say('dispatch_call', { priority: 'urgent' }); }]] },
        // From the ground: the skiff comes in over the stopped train.
        { dur: 8, cam: [[36, 1.2, -116], [35, 1.5, -112]], look: (u, t, o) => o.copy(skiff.position).lerp(_a.set(6, 9, -80), 0.35), fov: [54, 44], hand: 0.6, start: () => { C.speed = Math.min(C.speed, 0.3); skiff.visible = true; }, on: (t) => come(this, ease.outCubic(clamp01(t / 8)), t), cues: [[0.4, () => { m.say('lark_matins_1'); }]] },
        // The door, from the balcony.
        { dur: 8.4, frame: 'vesper', lookFrame: 'convoy', cam: [[-3.6, 9.2, 25.2], [-2.2, 9.1, 24.6]], look: (u, t, o) => o.copy(skiff.position).setY(skiff.position.y + 1.9), fov: [50, 40], hand: 0.8, on: (t) => { hover(this, PICKUP, 8 + t); ctx.cameraRig.setRumble(0.15); }, wait: () => !lines.skiff?.done, cues: [[1.6, () => { lines.skiff = m.say('lark_matins_2'); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m._try(() => ctx.environment.setWeather?.('dawn', 0), 'weather'); } C.targetSpeed = C.speed = 0;
    } finally { squeal?.stop?.(0.3); skiff.visible = false; dir.finish(); }
  },

  /** The flight. The cut at the start is where the yard takes the place of the trains. Ends with a jump over the wall, in the player's own body. */
  *intoTheYard() {
    const { m, ctx, dir } = this, skiff = this.getSkiff(), P = ctx.convoy.get('throat'); let done = false; dir.begin(); ctx.weapons.setHidden?.(true);
    const change = () => { if (done) return; done = true; m.stage.dropGhost(); onYard(m); m.put('throat', 'yard_start'); spurCrew(m); }, arrive = flight([[-46, 30, 252], [-30, 22, 180], [-10, 13, 130], SETDOWN.pos], SETDOWN), over = flight([[-20, 40, 330], [-8, 30, 230], [4, 24, 150], [10, 24, 70], [-4, 27, -20]]);
    try {
      yield* dir.play([
        // The whole yard, and the town behind it.
        { dur: 6.6, cam: [[-34, 33, 196], [-29, 29, 172]], look: [[2, 5, 10], [1, 6, -30]], fov: [52, 46], hand: 0.4, start: () => { change(); skiff.visible = true; m.music('yard_explore', 3); }, on: (t) => over(this, t / 6.6, t), cues: [[0.8, () => ctx.ui.banner?.('THE TERMINUS', 'Part three. Marshalling yard, Basin Nine', 4)], [3.4, () => m.sound('matins_horn', { volume: 0.5 })]] },
        // From the footbridge, back towards the wall it will not cross.
        { dur: 4.6, frame: 'sorting', lookFrame: 'convoy', cam: [[7, 6.4, 14.2], [6.4, 6.3, 14.4]], look: (u, t, o) => o.copy(skiff.position).lerp(_a.set(0, 3, 70), 0.3), fov: [44, 34], hand: 0.7, on: (t) => arrive(this, ease.outCubic(clamp01(t / 4.6)), t), cues: [[1.2, () => m.say('lark_yard')]] },
        // In the door. Up the yard to the tower, then down.
        { dur: 4.8, cam: (u, t, o) => this._doorEye(o, lerp(0.2, 0, smoothstep(0, 3, t)), 1.62, lerp(-0.5, 0.3, ease.inOutCubic(clamp01(t / 3.2)))), look: (u, t, o) => o.set(lerp(1, 0.2, smoothstep(1.4, 3.6, t)), lerp(9, 0.6, ease.inOutCubic(clamp01((t - 1.2) / 2.8))), lerp(-60, 98.5, smoothstep(0, 1, ease.inOutCubic(clamp01((t - 1.2) / 2.8))))), fov: [60, 68], hand: 0.9, on: (t) => { hover(this, SETDOWN, 4.6 + t); ctx.cameraRig.setRumble(0.2); } },
      ]);
      dir.release(0); /* a skip must not show the yard through the old camera */ change();
      if (dir.skipped) { m.dialogue.clear(); skiff.visible = false; ctx.weapons.setHidden?.(false); ctx.ui.banner?.('THE TERMINUS', 'Part three. Marshalling yard, Basin Nine', 2.6); m.say('lark_yard', { delay: 0.6 }); yield 0.03; }
      else {
        const p = ctx.player, from = this._doorEye(new Vector3(), 0, 0, 0.6); p.teleport(from, 0, -0.6); p.body.vel.set(0.1, 1.4, -2.8); p.lookAt?.(new Vector3(0, 2.4, 60), 0.95); m.sound('jump'); m.sound('fall_wind', { volume: 0.5 }); m.detach(this._skiffLeaves(), 'skiff leaves'); yield* m.until(() => p.body.grounded, 3); ctx.cameraRig.shake(0.35); ctx.weapons.setHidden?.(false); if (p.body.platform !== P) m.put('throat', 'yard_start'); yield 0.12;
      }
    } finally { ctx.weapons.setHidden?.(false); if (dir.skipped) skiff.visible = false; dir.finish(); }
  },

  /** Lamps come on, one ring at a time, then the arms. Ends in the player's eyes, facing the tower. */
  *dispatchReveal() {
    const { m, ctx, dir } = this, D = ctx.dispatch, real = !!D?.rig, P = ctx.convoy.get('tower'), mid = (o) => o.copy(D?.center ?? CABIN), p = ctx.player; dir.begin(); ctx.weapons.setHidden?.(true); p.dismount?.();
    try {
      yield* dir.play([
        // The foot of it, then up. Dark.
        { dur: 4.8, frame: 'tower', lookFrame: 'convoy', cam: [[1.4, 2.7, 32.4], [1, 2.5, 27.6]], look: (u, t, o) => { mid(o); o.y = lerp(3, o.y, ease.inOutCubic(clamp01(t / 3.4))); }, fov: [46, 34], hand: 0.6, start: () => { if (D?.enter) m._try(() => D.enter({ seconds: 9 }), 'dispatch enter'); }, cues: [[0.9, () => m.say('dispatch_boss_1', { priority: 'urgent' })], [2.2, () => { if (!real) m.sound('dispatch_lamps'); }]] },
        // Beside the cabin, above the crane.
        { dur: 3.8, frame: 'tower', lookFrame: 'convoy', cam: [[-15, 19.5, -8], [-12.5, 18.4, -11]], look: (u, t, o) => mid(o), fov: [48, 42], hand: 0.8, start: () => m.weather('smoke', 24), on: () => ctx.cameraRig.setRumble(0.2) },
        // All of it, from where a person stands.
        { dur: 4.6, frame: 'tower', lookFrame: 'convoy', cam: [[5.4, 2.1, 5.6], [4.8, 2, 3.4]], look: (u, t, o) => { mid(o); o.y = lerp(6, o.y - 3, ease.inOutCubic(clamp01(t / 2.2))); o.x -= lerp(0, 9, smoothstep(0.5, 2, t)); /* room for the title on the left */ }, fov: [48, 54], hand: 0.9, on: () => ctx.cameraRig.setRumble(0.25), cues: [[1.1, () => { m.sound('dispatch_horn'); }], [1.4, () => { ctx.ui.banner?.('DISPATCH', 'Signal tower, Basin Nine yard', 2.6); m.music('dispatch_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('dispatch_1', 1); } if (p.body.platform !== P || m.local('tower').z < 20) m.put('tower', 'cp_dispatch'); const l = m.local('tower'); p.yaw = Math.atan2(l.x, l.z + 30.4); p.pitch = 0.2; yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** It takes about ten seconds: the lamps die, the cabin runs down the mast, the bang. The player ends up in front of the console. */
  *dispatchFalls() {
    const { m, ctx, dir } = this, D = ctx.dispatch, mid = (o) => o.copy(D?.center ?? CABIN); dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        { dur: 3.6, frame: 'tower', lookFrame: 'convoy', cam: [[-13.4, 5.2, -4.6], [-12.4, 5.8, -6.4]], look: (u, t, o) => mid(o), fov: [50, 42], hand: 1, on: () => ctx.cameraRig.setRumble(0.4) },
        { dur: 3.6, frame: 'tower', lookFrame: 'convoy', cam: [[13.6, 14.2, -4], [12.6, 13.6, -6]], look: (u, t, o) => mid(o), fov: [48, 40], hand: 0.9, on: () => ctx.cameraRig.setRumble(0.4) },
        { dur: 3.8, frame: 'tower', lookFrame: 'convoy', cam: [[2.6, 2.2, 4.4], [2.2, 2.4, 6]], look: (u, t, o) => { mid(o); o.y = Math.min(o.y, 9); }, fov: [52, 46], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3) },
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('tower', [0, YD, -21.2] /* AT_CONSOLE in sections/dispatch.js: off the road */, 0, 2); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** The master points. The Matins has come down the main line; the blades go over in front of it, and it runs into the sand. */
  *matinsDerails() {
    const { m, ctx, dir } = this, M = ctx.convoyArt.matins, guess = new Vector3(MAIN_LINE, 0, -40); let sent = false; dir.begin(); ctx.weapons.setHidden?.(true); const over = () => { if (sent) return; sent = true; m.matins('derail', 12); };
    try {
      yield* dir.play([
        // The lever, all the way over.
        { dur: 2.4, frame: 'tower', cam: [[2.6, 2.7, -21.4], [2.1, 2.5, -21.8]], look: [[0, 1.6, -24.4], [0, 1.7, -24.4]], fov: [46, 40], hand: 0.7 },
        // Outside the wall: here it comes.
        { dur: 3.6, cam: [[27, 1.6, 40], [27.4, 1.8, 38]], look: (u, t, o) => { guess.set(MAIN_LINE, 0, lerp(-46, -20, u)); matinsAt(ctx, o, guess); o.y += 4; }, fov: [30, 24], hand: 0.8, start: () => m.music('terminus', 1), on: (t) => ctx.cameraRig.setRumble(0.2 + 0.1 * t), cues: [[0.5, () => m.sound('matins_horn')]] },
        // The blades.
        { dur: 2.2, cam: [[31, 1, BLADES + 9], [31.2, 1, BLADES + 8]], look: [[36.4, 0.6, BLADES - 1], [36.6, 2, BLADES - 10]], fov: [48, 44], hand: 0.6, start: over /* it comes up to the blades at the cut */, on: (t) => ctx.cameraRig.setRumble(0.3 + 0.25 * t), cues: [[0.3, () => m.sound('points_throw', { volume: 1 })]] },
        // The drag.
        { dur: 10.2, cam: [[84, 7, 186], [88, 10, 192]], look: (u, t, o) => { guess.set(lerp(MAIN_LINE, DRAG.x, smoothstep(0, 5, t)), 0, lerp(BLADES, DRAG.z, smoothstep(0, 5, t))); matinsAt(ctx, o, guess); o.y += 3; }, fov: [50, 40], hand: 0.7, on: (t) => ctx.cameraRig.setRumble(0.45 * clamp01(1.3 - t / 8)), wait: () => M?.node && M.state === 'departing' },
      ]);
      dir.release(0); over(); if (dir.skipped) m.dialogue.clear();
    } finally { dir.finish(); }
  },

  // ── Ending ── The sun is up over the yard, and everything in it stands still. The town is still there.
  *ending() {
    const { m, ctx, dir } = this, lines = {}; dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        // The Matins, up to its axles.
        { dur: 8.6, cam: [[70, 3.4, 190], [76, 5, 188]], look: (u, t, o) => { matinsAt(ctx, o, DRAG); o.y += 3; }, fov: [46, 40], hand: 0.3, start: () => m.weather('morning', 6), wait: () => !lines.sand?.done, cues: [[0.7, () => { lines.sand = m.say('lark_win3_2'); }]] },
        // Back up the yard: the shed, the tower with its lamps out.
        { dur: 8.4, cam: [[-26, 17, 36], [-27, 21, 8]], look: [[2, 6, -90], [2, 9, -170]], fov: [50, 44], hand: 0.25, wait: () => !lines.end?.done, cues: [[0.6, () => { lines.end = m.say('lark_end'); }]] },
        // The town, the smoke going straight up, and an announcement that nobody has switched off.
        { dur: 9.5, cam: [[-24, 24, -112], [-20, 30, -150]], look: [[4, 8, -420], [6, 14, -900]], fov: [44, 32], hand: 0.2, wait: () => !lines.all?.done, cues: [[1.6, () => { lines.all = m.say('pa_terminus'); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m._try(() => ctx.environment.setWeather?.('morning', 0), 'weather'); }
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
