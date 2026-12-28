// The cutscenes of part four, added to Cinematics. World frame as before: the town takes the place of the yard, its rear wall at z = 104, the works at
// z = -24 to -84, the square behind them with the pay hall at z = -160. Coordinates given with a `frame` are those of that section.
import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp01, ease, lerp, noise1, smoothstep } from '../core/math.js';
import { atSteps, onTown, runLines, TD } from './sections/common.js';

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3();
const DRAG = new Vector3(52, 0, 154);
/** Where the skiff stands on its skids (world), nose to the right, door towards the street, clear of the pylon and the tables. */ const LANDED = { pos: new Vector3(1.6, TD, 98.9), yaw: -Math.PI / 2 };
const matinsAt = (ctx, out) => { const n = ctx.convoyArt.matins?.node; return n?.visible !== false && n?.getWorldPosition ? n.getWorldPosition(out) : out.copy(DRAG); };
/** The skiff over its landing place, h metres up. */
const above = (cine, h, t) => { const s = cine.skiff, w = (a, b) => noise1(t * a, b) * Math.min(1, h * 0.5); cine.tilt = 0; s.position.set(LANDED.pos.x + w(0.5, 1) * 0.3, LANDED.pos.y + h, LANDED.pos.z + w(0.4, 3) * 0.25); s.rotation.set(w(0.7, 4) * 0.02, LANDED.yaw + w(0.3, 6) * 0.04, w(0.6, 5) * 0.03); s.updateMatrixWorld(true); };

/**
 * Camera places round something that may stand anywhere on the square: the first spot of a ring, going outwards from the angle `prefer`, that is inside the square, free of
 * everything along the whole of its little move, and sees its subject. Returns [from, to] in the frame of the square.
 */
export function ring(ctx, P, centre, { r, y, prefer, drift = 1.2 }) {
  const c = P.toLocal(centre, new Vector3()), at = new Vector3(); let best = null, bs = -1e9;
  for (const rr of [r, r * 0.86, r * 1.15]) for (let i = 0; i < 24; i++) {
    const a = prefer + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 12, from = new Vector3(c.x + Math.sin(a) * rr, y, c.z + Math.cos(a) * rr), to = from.clone().add(_a.set(Math.cos(a) * drift, 0.3, -Math.sin(a) * drift)); let free = 9;
    for (const k of [0, 0.5, 1]) { at.lerpVectors(from, to, k); if (Math.abs(at.x) > 14.2 || at.z > 35 || at.z < -29.5) free = -1; else for (const o of P.colliders) if (o.enabled && o.solid) free = Math.min(free, o.distance(at, _b)); if (free < 0.45) break; }
    if (free < 0.45) continue; const s = (ctx.physics.clearLine(P.toWorld(from, _b), _c.copy(centre)) ? 0 : -6) - Math.ceil(i / 2) * 0.4 - Math.abs(rr - r) * 0.3; if (s > bs) { bs = s; best = [from.toArray(), to.toArray()]; }
  }
  return best ?? [[c.x * 0.4, 7.2, clampZ(c.z + 10)], [c.x * 0.4, 7.4, clampZ(c.z + 9)]];
}
const clampZ = (z) => Math.min(34, Math.max(-29, z));

export const partFourScenes = {
  /** The Matins in the sand, a town with its shutters down, a table for two, and an announcement. The yard gives way to the town at the second cut. */
  *breakfast() {
    const { m, ctx, dir } = this, skiff = this.getSkiff(), lines = {}; let done = false; dir.begin(); ctx.weapons.setHidden?.(true);
    const change = () => { if (done) return; done = true; onTown(m, null, { pressure: 0.1 }); m.put('halt', 'cp_halt'); }, start = () => runLines(m, 'halt');
    const come = new CatmullRomCurve3([[52, 32, 96], [32, 27, 92], [13, 23, 95], [0.9, 20, 99]].map((p) => new Vector3(...p)), false, 'centripetal');
    try {
      yield* dir.play([
        // The Matins, up to its axles. This used to be how it ended.
        { dur: 8.6, cam: [[70, 3.4, 190], [76, 5, 188]], look: (u, t, o) => { matinsAt(ctx, o); o.y += 3; }, fov: [46, 40], hand: 0.3, start: () => m.weather('morning', 6), wait: () => !lines.sand?.done, cues: [[0.7, () => { lines.sand = m.say('lark_win3_2'); }]] },
        // The town from above, all of it, up to the stacks of the works.
        { dur: 6.8, cam: [[-15, 31, 152], [-11, 26, 134]], look: [[3, 4, 40], [2, 5, 10]], fov: [54, 46], hand: 0.35, start: () => { change(); skiff.visible = true; m.music('curfew', 2); }, on: (t) => { const u = clamp01(t / 6.8); come.getPointAt(ease.outCubic(u), skiff.position); this.tilt = lerp(-1, 0, smoothstep(0.3, 1, u)); skiff.rotation.set(lerp(-0.2, 0, u), lerp(Math.PI / 2, LANDED.yaw + Math.PI * 2, smoothstep(0.55, 1, u)), 0); skiff.updateMatrixWorld(true); }, cues: [[0.8, () => ctx.ui.banner?.('BASIN NINE', 'Part four. Population: indoors', 4)]] },
        // From the street: down it comes, between the café and the platform.
        { dur: 5, frame: 'halt', lookFrame: 'convoy', cam: [[-3.5, 1.4, 15.2], [-3.3, 1.5, 15.9]], look: (u, t, o) => o.copy(skiff.position).setY(skiff.position.y + 1.8), fov: [64, 56], hand: 0.6, on: (t) => above(this, 13 * (1 - ease.inOutQuad(clamp01(t / 4.4))), t) },
        // The one table that is laid (`table_1`, by the canteen), and nobody to cook.
        { dur: 7.6, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.5, 1.88, 26.2]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.3, 22.4]], fov: [48, 42], hand: 0.35, dof: { focus: [1.6, 2], aperture: 0.6 }, start: () => { above(this, 0, 0); this.still = true; }, wait: () => !lines.eggs?.done, cues: [[0.7, () => { lines.eggs = m.say('lark_breakfast'); }]] },
        // The chime. The street, and the ropeway starting up over it.
        { dur: 6.2, frame: 'halt', cam: [[-1.6, 1.9, 9.8], [-1.6, 2.9, 9]], look: [[0.6, 4.6, -6], [1.4, 6.4, -8]], fov: [58, 52], hand: 0.25, start, cues: [[0.4, () => { lines.notice = m.say('office_notice', { priority: 'urgent' }); }]] },
        // The rows.
        { dur: 5.4, frame: 'rows', cam: [[6.5, 1.7, 26.6], [6.5, 1.8, 24.4]], look: [[7.4, 3.2, -6], [7.4, 3.4, -10]], fov: [46, 42], hand: 0.2 },
        // The works, and the first of the steam.
        { dur: 5, frame: 'works', cam: [[0.6, 1.7, 26.8], [0.4, 2.1, 25.6]], look: [[0, 9, -10], [0, 13, -14]], fov: [56, 50], hand: 0.2, start: () => m.pressure(0.2, 5), wait: () => !lines.notice?.done },
        // Back at the table.
        { dur: 4.8, frame: 'halt', cam: [[-6.1, 1.8, 23.1], [-6, 1.76, 23.2]], look: [[-4.6, 1.25, 25.6], [-4.5, 1.3, 25.7]], fov: [52, 46], hand: 0.5, dof: { focus: [1.8, 2], aperture: 0.5 }, wait: () => !lines.voice?.done, cues: [[0.4, () => { lines.voice = m.say('lark_office_1'); }]] },
        // From the door of the skiff as it goes up: what stands over the town.
        { dur: 10.6, cam: [[-1.8, 7, 97], [-1.6, 20, 95], [-0.6, 31, 90]], look: [[0, 8, 20], [0, 9, -30], [0, 9, -70]], fov: [58, 40], hand: 0.7, start: () => { this.still = false; skiff.visible = false; }, on: () => ctx.cameraRig.setRumble(0.15), wait: () => !lines.off?.done, cues: [[0.4, () => { lines.off = m.say('lark_office_2'); }]] },
      ]);
      dir.release(0); /* a skip must not show the town through the old camera */ change(); start(); if (dir.skipped) { m.dialogue.clear(); skiff.visible = false; ctx.ui.banner?.('BASIN NINE', 'Part four. Population: indoors', 2.6); m._try(() => ctx.environment.setWeather?.('noon', 0), 'weather'); } m.put('halt', 'cp_halt'); yield 0.03; if (!dir.skipped) m.detach(this._skiffUp(), 'skiff leaves');
    } finally { this.still = false; ctx.weapons.setHidden?.(false); if (dir.skipped) skiff.visible = false; dir.finish(); }
  },
  /** Up and away over the roofs. Lark watches the rest from there. */
  *_skiffUp() { const s = this.skiff; s.visible = true; try { for (let t = 0; t < 8; ) { const k = t / 8; above(this, 17 + k * 34, t); s.position.x += k * k * 90; s.position.z -= k * k * 60; this.tilt = lerp(0, -1, smoothstep(0.2, 0.6, k)); s.updateMatrixWorld(true); yield; t += this.ctx.time.dt; } } finally { s.visible = false; } },

  /** The pay hall, the lamps in a ring, and then all of it. Ends in the player's eyes, facing it. */
  *paymasterArrives() {
    const { m, ctx, dir } = this, B = ctx.paymaster, real = !!B?.rig, P = ctx.convoy.get('square'), home = P.toWorld(new Vector3(0, 5, -26)), mid = (o) => o.copy(B?.center ?? home), eyes = (o) => o.copy(B?.eyes ?? mid(o)), p = ctx.player; dir.begin(); ctx.weapons.setHidden?.(true); p.dismount?.();
    try {
      yield* dir.play([
        // Past the bandstand to the pay hall. The clock says eight minutes to noon, and noon is when the town is written off.
        { dur: 4.8, frame: 'square', cam: [[7.4, 1.7, 16], [7, 1.9, 11.4]], look: [[0, 8.6, -36], [0, 5, -30]], fov: [40, 32], hand: 0.5, start: () => { if (B?.enter) m._try(() => B.enter({ seconds: 9 }), 'paymaster enter'); }, cues: [[0.5, () => m.say('office_boss_1', { priority: 'urgent' })]], on: (t) => ctx.cameraRig.setRumble(0.1 + 0.03 * t) },
        // The ring of lamps where a safe has its dial.
        { dur: 3.6, frame: 'square', lookFrame: 'convoy', cam: [[6.6, 2.5, -13.6], [5.8, 2.7, -15]], look: (u, t, o) => eyes(o), fov: [46, 40], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3) },
        // All of it, from where a person stands.
        { dur: 4.4, frame: 'square', lookFrame: 'convoy', cam: [[7, 2.1, -1], [6.6, 2, -3]], look: (u, t, o) => { mid(o); o.y = lerp(2.4, o.y, ease.inOutCubic(clamp01(t / 2))); o.x -= lerp(0, 4.5, smoothstep(0.4, 1.8, t)); /* room for the title on the left */ }, fov: [48, 54], hand: 0.9, on: () => ctx.cameraRig.setRumble(0.35), cues: [[1, () => { if (!real) m.sound('paymaster_horn'); }], [1.3, () => { ctx.ui.banner?.('THE PAYMASTER', 'Company strongroom, Basin Nine', 2.6); m.music('paymaster_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('paymaster_1', 1); } if (p.body.platform !== P || m.local('square').z < 22) m.put('square', 'cp_paymaster'); const l = m.local('square'); p.yaw = Math.atan2(l.x, l.z + 26); p.pitch = 0.05; yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** About ten seconds, wherever it stands: the lamps go out round the ring, the legs lock, the belly comes down, and then the coin. */
  *paymasterFalls() {
    const { m, ctx, dir } = this, B = ctx.paymaster, P = ctx.convoy.get('square'), home = P.toWorld(new Vector3(0, 5, -13)), mid = (o) => o.copy(B?.center ?? home), c = mid(new Vector3()), face = B?.yaw !== undefined ? B.yaw + Math.PI : 0, follow = (dy) => (u, t, o) => { mid(o); o.y += dy; }; dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        { dur: 4.4, frame: 'square', lookFrame: 'convoy', cam: ring(ctx, P, c, { r: 9.5, y: 2.2, prefer: face + 0.3 }), look: follow(0.4), fov: [48, 40], hand: 0.9, on: () => ctx.cameraRig.setRumble(0.35) },
        { dur: 3.4, frame: 'square', lookFrame: 'convoy', cam: ring(ctx, P, c, { r: 11, y: 5.4, prefer: face + 1.5 }), look: follow(-1.2), fov: [50, 44], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.4) },
        { dur: 3.6, frame: 'square', lookFrame: 'convoy', cam: ring(ctx, P, c, { r: 10, y: 1.6, prefer: face - 0.4 }), look: follow(-1.6), fov: [52, 44], hand: 0.6, on: (t) => ctx.cameraRig.setRumble(0.3 * clamp01(1.4 - t / 2)) },
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('square', atSteps(m), 0, 4); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** The cord. Every stack and safety valve lets go, the whistle sounds over the town, the shutters go up, and Head Office closes. */
  *steamGoes() {
    const { m, ctx, dir } = this, lines = {}, w = ctx.paymaster?.center, side = w && ctx.convoy.get('square').toLocal(w, new Vector3()).x > 1 ? -1 : 1; /* the wreck may be in the way */ let let_go = false; dir.begin(); ctx.weapons.setHidden?.(true); const vent = () => { if (let_go) return; let_go = true; m._try(() => ctx.convoyArt.boilers?.vent?.(), 'boilers vent'); };
    try {
      yield* dir.play([
        // The cord, and up past the clock to the whistle.
        { dur: 4, frame: 'square', cam: [[3.4, 2.6, -28.6], [3.1, 2.3, -27.4]], look: (u, t, o) => o.set(lerp(1.4, 1.9, smoothstep(0.5, 2, t)), lerp(3, 11.6, ease.inOutCubic(clamp01((t - 0.4) / 1.8))), -35.8), fov: [46, 58], hand: 0.6 },
        // Back over the square to the works: all of it goes up at once.
        { dur: 6.4, frame: 'square', cam: [[side * 6.6, 2, -24], [side * 6.8, 2.4, -22]], look: [[side * 6, 11, 40], [side * 5, 21, 48]], fov: [52, 62], hand: 0.7, start: vent, on: (t) => ctx.cameraRig.setRumble(0.5 * clamp01(1.3 - t / 6)) },
        // Over the roofs, with the steam behind them.
        { dur: 8, cam: [[-13, 19, 52], [-12, 23, 58]], look: [[2, 6, -30], [2, 13, -66]], fov: [50, 44], hand: 0.3, start: () => m.weather('noon', 14), wait: () => !lines.up?.done, cues: [[0.3, () => { lines.up = m.say('lark_win4_2'); }]] },
        // Down in the rows, where the shutters are.
        { dur: 6.4, frame: 'rows', cam: [[6, 2.3, -3.4], [6.1, 2.6, -2]], look: [[8.2, 3.2, -20], [8.2, 3.6, -20]], fov: [50, 44], hand: 0.25, wait: () => !lines.closed?.done, cues: [[0.9, () => { lines.closed = m.say('office_closed', { priority: 'urgent' }); }]] },
      ]);
      dir.release(0); vent(); if (dir.skipped) { m.dialogue.clear(); m._try(() => ctx.environment.setWeather?.('noon', 0), 'weather'); m.pressure(0, 1); }
    } finally { ctx.weapons.setHidden?.(true); dir.finish(); }
  },

  // ── Ending ── As it was, a few kilometres further on and a day later: the sun is where it was when all this began. Whoever comes from the pit is in the town already.
  *ending() {
    const { m, ctx, dir } = this, lines = {}, town = () => { if (ctx.convoy.train === 4) return; onTown(m, null, { pressure: 0, weather: 'evening' }); m.put('square', atSteps(m)); }, wreck = () => m._try(() => ctx.paymaster?.wreck?.(), 'wreck'); dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false;
    try {
      yield* dir.play([
        // Back the way we came: over the wall of the town to the yard, and to a train on the horizon that ought not to be there.
        { dur: 8.4, cam: [[-9, 17, 62], [-8, 21, 70]], look: [[4, 12, 240], [6, 13, 500]], fov: [46, 34], hand: 0.25, start: () => { town(); wreck(); m.weather('evening', 4); }, wait: () => !lines.end?.done, cues: [[0.8, () => { lines.end = m.say('lark_end'); }]] },
        // The table, still laid.
        { dur: 4.6, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.5, 1.88, 26.2]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.3, 22.4]], fov: [46, 42], hand: 0.3, dof: { focus: [1.7, 2], aperture: 0.6 } },
        // The whole town, and an announcement that nobody has switched off.
        { dur: 9.5, cam: [[-16, 22, 118], [-20, 34, 150]], look: [[27, 14, 4], [44, 19, -53]] /* Head Office on the right, all of it */, fov: [50, 42], hand: 0.2, wait: () => !lines.all?.done, cues: [[1.4, () => { lines.all = m.say('pa_terminus'); }]] },
      ]);
      town(); if (dir.skipped) { m.dialogue.clear(); m._try(() => ctx.environment.setWeather?.('evening', 0), 'weather'); }
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
