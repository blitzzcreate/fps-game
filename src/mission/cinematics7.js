// The cutscenes of part seven, added to Cinematics, and the ending of the game. World frame as before; the street is y 0 and the ship hangs over it: her axis at y 421, her sections at 400 m and more. Four places: the pithead and the town
// from the ground (trains 5 and 4), the ship and the skiff (train 7, biome 'air'), and the salt beyond the last house, a kilometre off (biome 'flats'). From the ground the ship is a model of her own (`convoy/ship_far`), as the sections would be at the wrong place and too dear.
// Everything changes behind a cut. Coordinates given with a `frame` are those of that section.
import { Group, Vector3 } from 'three';
import { clamp01, ease, lerp, smoothstep } from '../core/math.js';
import { SHIP } from '../world/layout.js';
import { atSteps, onTown } from './sections/common.js';
import { inShip } from './sections/ship.js';

const TITLE = ['THE UNDERWRITER', 'Part seven. In respect of the claim'], FAR = 'convoy/ship_far';
/** A shot from a camera marker: it stands there and drifts a little towards what it looks at. */
const from = (ctx, id, name, o = {}) => { const k = ctx.convoy.get(id).marker(name), a = k.pos, b = new Vector3(...k.look), d = b.clone().sub(a).setY(0).normalize().multiplyScalar(o.drift ?? 0.9); return { frame: id, cam: [a.toArray(), a.clone().add(d).toArray()], look: k.look, fov: [60, 54], hand: 0.35, ...o }; };
/** Where she comes down on the flats: at the origin. The town lies 1400 m behind that (+Z), so the camera looks that way, past her tail. */ const REST = new Vector3(0, 0, 0);

export const partSevenScenes = {
  /** Fetch the model of the whole ship. Called some minutes before it is needed; without it the shots show the sky. */
  wantFar() { this.ctx.assets.loadModel?.(FAR); },
  /** The whole ship as scenery: x, y, z of her axis, or null to take her away. settled: lying on the salt. yaw: degrees. */
  _far(at, { settled = false, yaw = 0 } = {}) {
    if (!at) { if (this.far) this.far.visible = false; return; } if (!this.far) { const g = this.ctx.assets.instance?.(FAR); if (!g) return; this.far = new Group(); this.far.name = 'ship_far'; this.far.add(g); this.ctx.scene.add(this.far); this.farDown = g.getObjectByName('settled') ?? null; this.farUp = this.farDown ? this.farDown.parent.children.filter((o) => o !== this.farDown) : []; }
    this.far.visible = true; this.far.position.set(...at); this.far.rotation.y = (yaw * Math.PI) / 180; if (this.farDown) { this.farDown.visible = settled; for (const o of this.farUp) o.visible = !settled; } this.far.updateMatrixWorld(true);
  },
  /** While the flats are in the picture the real ship is still on stage, straight above: do not draw her. */
  _sections(on) { for (const P of this.ctx.convoy.trainCars(7)) P.object3D.visible = on && this.ctx.convoy.train === 7; },

  /** The pithead, supper, and why it has gone dark. The town stands still and looks up. Ends on the deck of the skiff, under way. */
  *shadow() {
    const { m, ctx, dir } = this, lines = {}; let there = false, town = false; dir.begin(); ctx.weapons.setHidden?.(true); const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done;
    const street = () => { if (town) return; town = true; this._outside(false); onTown(m, null, { pressure: 0, weather: 'evening' }); m.put('halt', 'cp_halt'); }, /* She is drawn lower than she flies: from the street 420 m up is a toy. */ over = (z = 60) => this._far([12, 250, z]);
    /** Up there: the ship on stage, the skiff at the beginning of her way, the player on her deck. */
    const up = () => { if (there) return; there = true; this._outside(false); this._far(null); inShip(m, 'skiff', { lie: { route: 'approach', at: 0 } }); m.put('skiff', 'skiff_start'); };
    try {
      yield* dir.play([
        // The wheels stand still. The last of the sun, and supper.
        { dur: 5.6, cam: [[-66, 1.8, 90], [-64, 1.9, 87]], look: [[-30, 15, 56], [-26, 18, 50]], fov: [50, 44], hand: 0.35, start: () => this._pithead('evening', 0), cues: [[0.5, say('supper', 'lark_ship_1')]] },
        // The table that has been laid since breakfast, and then the light goes off it.
        { dur: 4.4, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.4, 1.9, 26.1]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.5, 21.4]], fov: [46, 42], hand: 0.35, dof: { focus: [1.6, 2], aperture: 0.6 }, start: () => { street(); over(300); m.sound('hull_creak', { volume: 0.5 }); }, wait: spoken('supper'), cues: [[0.8, () => m.grade('dusk', 2.2)]] }, // only the picture gets darker: the sun of the two weathers stands in different places, so it changes with the cut
        // Up between the roofs: silver, and no end to it.
        { dur: 7.6, frame: 'halt', cam: [[-1.7, 1.75, 1.6], [-1.7, 1.8, 0.4]], look: [[10, 90, -46], [6, 110, -10]], fov: [64, 74], hand: 0.45, start: () => m.weather('dusk', 0), on: (t) => { over(lerp(120, 30, clamp01(t / 12))); ctx.cameraRig.setRumble(0.12 * clamp01(t / 3)); }, wait: spoken('form'), cues: [[0.3, say('form', 'office_ship')], [1.6, () => ctx.ui.banner?.(...TITLE, 4)]] },
        // From over the roofs: the town, and what hangs above it. (She is a few hundred metres further off and turned a little, or one would see only her tail.)
        { dur: 7.4, cam: [[-150, 34, 330], [-140, 40, 316]], look: [[50, 146, -300], [50, 158, -300]], fov: [48, 43], hand: 0.2, on: (t) => this._far([lerp(170, 120, clamp01(t / 12)), 285, -440], { yaw: 68 }), wait: spoken('notice'), cues: [[0.3, say('notice', 'writer_notice')]] },
        // In the rows somebody ought to be looking out of a window.
        { dur: 9, frame: 'rows', cam: [[6, 2.3, -3.4], [6.1, 2.7, -2]], look: [[8.2, 6, -20], [7.4, 11, -20]], fov: [54, 46], hand: 0.25, wait: spoken('remedy'), cues: [[0.2, say('remedy', 'writer_remedy')]] },
        // Under the belly: the doors, and the first ten tonnes. It is a long way down.
        { dur: 6.4, frame: 'back', cam: [[13, -50, 6], [12, -51, 9]], look: (u, t, o) => o.set(0, lerp(-46, -58, smoothstep(1.5, 3.2, t)) - 60 * smoothstep(2.8, 5.4, t), -8), fov: [56, 50], hand: 0.5, start: () => { up(); m._try(() => ctx.convoyArt.ballast?.drop?.('ballast_1', { warn: 1.4 }), 'ballast'); }, wait: spoken('board'), cues: [[0.3, say('board', 'office_ship_2')]] },
        // The skiff with her doors off, and all of it ahead.
        { dur: 7, frame: 'skiff', cam: [[1.5, 3, 7.4], [1.1, 2.5, 5.2]], look: [[-8, 6, -40], [-6, 8, -40]], fov: [62, 66], hand: 0.8, wait: spoken('get_on'), cues: [[0.3, say('get_on', 'lark_ship_2')]] },
      ]);
      dir.release(0); /* a skip must not show the ship through the old camera */ up(); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); } yield 0.03;
    } finally { this._outside(false); this._far(null); ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** One looks for a machine on the deck, and it is what hangs over it. Ends in the player's eyes, facing it. */
  *writerArrives() {
    const { m, ctx, dir } = this, B = ctx.underwriter, real = !!B?.active || !!B?.center, P = ctx.convoy.get('bow'), eyes = P.markerWorld('underwriter_eye'), eye = (o) => o.copy(B?.eyes ?? eyes), beam = P.markerWorld('beam_pivot'); dir.begin(); ctx.weapons.setHidden?.(true); ctx.player.dismount?.();
    try {
      yield* dir.play([
        // The length of the deck, and at the end of it a mast.
        from(ctx, 'bow', 'cam_bow', { dur: 4.6, fov: [56, 46], start: () => { if (B?.enter) m._try(() => B.enter({ seconds: 9 }), 'underwriter enter'); m.music('none', 1.5); }, on: (t) => ctx.cameraRig.setRumble(0.05 * t) }),
        // From the foot of it, along the beam to the lantern.
        from(ctx, 'bow', 'cam_bow_2', { dur: 4, lookFrame: 'convoy', look: (u, t, o) => eye(o).lerp(beam, 1 - ease.inOutCubic(clamp01(t / 2.8))), fov: [62, 44], hand: 0.6, on: () => ctx.cameraRig.setRumble(0.2), cues: [[0.6, () => { if (!real) m.sound('writer_horn'); }]] }),
        // All of it.
        { dur: 4.6, frame: 'bow', lookFrame: 'convoy', cam: [[7.4, 2.3, 24.4], [6.8, 2.1, 22]], look: (u, t, o) => { eye(o); o.y = P.position.y + lerp(9, 11, u); o.x -= lerp(0, 5, smoothstep(0.4, 1.8, t)); /* room for the title on the left */ }, fov: [58, 66], hand: 0.7, on: () => ctx.cameraRig.setRumble(0.25), cues: [[1.3, () => { ctx.ui.banner?.('THE UNDERWRITER', 'We are so very sorry for your loss', 2.8); m.music('writer_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('writer_1', 1); } m.put('bow', 'cp_underwriter', 0, 8); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** About ten seconds: the beam swings, slower and slower, and comes level; the lamps go out round the ring. */
  *writerFalls() {
    const { m, ctx, dir } = this, B = ctx.underwriter, P = ctx.convoy.get('bow'), beam = P.markerWorld('beam_pivot'), eyes = P.markerWorld(B?.active || B?.dying ? 'underwriter_head' : 'underwriter_eye'); dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        { dur: 3.6, frame: 'bow', lookFrame: 'convoy', cam: [[8.6, 3, -13.4], [8, 3.2, -14.4]], look: (u, t, o) => o.copy(B?.eyes ?? eyes), fov: [50, 42], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3) },
        // The beam, from end to end.
        { dur: 4, frame: 'bow', lookFrame: 'convoy', cam: [[1.4, 2.4, 25.4], [1.2, 2.6, 26.6]], look: (u, t, o) => o.copy(beam), fov: [62, 56], hand: 0.4, on: (t) => ctx.cameraRig.setRumble(0.2 * clamp01(1.3 - t / 3)) },
        // The last lamp.
        { dur: 3.4, frame: 'bow', lookFrame: 'convoy', cam: [[-6.4, 2.6, -9.4], [-6.8, 2.8, -7]], look: (u, t, o) => o.copy(B?.eyes ?? eyes), fov: [42, 50], hand: 0.25 },
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('bow', 'cp_underwriter'); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** She sits down where nobody lives, and somebody puts a lamp on. Ends in the town, at night. */
  *settlement() {
    const { m, ctx, dir } = this, lines = {}; let flat = false, street = false; dir.begin(); ctx.weapons.setHidden?.(true); const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done;
    const flats = () => { if (flat) return; flat = true; m.altitude(0, 0); m.biome('flats', 0); this._sections(false); }, home = () => { if (street) return; street = true; this._far(null); this._sections(true); night(m, 7); m.put('square', atSteps(m)); };
    /** Down onto the salt: quickly at first and then as slowly as anything that big. */ const sink = (t) => { const k = clamp01(t / 7.2), down = k >= 1; this._far([REST.x, REST.y + (down ? 0 : SHIP.r + 0.5 + 64 * (1 - ease.outCubic(k))), REST.z], { settled: down }); return down; };
    let dust = false;
    try {
      yield* dir.play([
        // The deck, and past the edge of it the town, coming up.
        { dur: 7, frame: 'bow', cam: [[18.2, 2.6, -25.6], [19.3, 2.2, -26.2]], look: [[54, -52, -4], [50, -64, 0]], fov: [62, 56], hand: 0.4, start: () => { m.altitude(150, 16); }, on: () => ctx.cameraRig.setRumble(0.12), wait: spoken('sign'), cues: [[0.8, say('sign', 'office_sign')]] },
        // Along the whole of her, over the last house.
        { dur: 5.6, cam: [[58, 412, 128], [62, 408, 112]], look: [[10, 418, -30], [6, 414, -60]], fov: [54, 48], hand: 0.3, start: () => m.altitude(60, 14) },
        // From the salt. She sits down.
        { dur: 10.6, cam: [[-240, 2.2, -290], [-233, 2.6, -280]], look: (u, t, o) => o.set(REST.x, lerp(54, 24, smoothstep(0, 7, t)), -16), fov: [52, 47], hand: 0.3, start: () => { flats(); sink(0); }, on: (t) => { const down = sink(t); if (down && !dust) { dust = true; m.sound('ship_settle'); m._try(() => ctx.fx.spawn?.('ship_settle', { pos: REST.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(0, 0, 1), scale: 1 }), 'dust'); } ctx.cameraRig.setRumble(0.3 * clamp01(1 - Math.abs(t - 7.4) / 2)); }, wait: spoken('settled'), cues: [[7.6, say('settled', 'office_settled')]] },
        // The street. A lamp, and another one.
        { dur: 8, frame: 'halt', cam: [[-1.7, 2.7, 0.8], [-1.6, 2.9, -0.4]], look: [[2.2, 3.3, 20], [2, 3, 20]], fov: [58, 52], hand: 0.3, start: home, wait: spoken('windows'), cues: [[1.6, say('windows', 'lark_win7_2')]] },
      ]);
      dir.release(0); flats(); home(); if (dir.skipped) { m.dialogue.clear(); night(m, 0); }
    } finally { this._far(null); if (ctx.convoy.train === 7) this._sections(true); ctx.weapons.setHidden?.(true); dir.finish(); }
  },

  // ── Ending ── As it was, some kilometres further on and two days later. It is night, and the town is lit. The last thing one sees is people standing about.
  *ending() {
    const { m, ctx, dir } = this, lines = {}, town = () => { if (ctx.convoy.train === 4) return; night(m, 0); m.put('square', atSteps(m)); }, wreck = () => m._try(() => ctx.paymaster?.wreck?.(), 'wreck'); dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false;
    try {
      yield* dir.play([
        // Back the way we came: over the wall of the town to the yard, and to a train on the horizon that ought not to be there.
        { dur: 8.4, cam: [[-9, 17, 62], [-8, 21, 70]], look: [[4, 12, 240], [6, 13, 500]], fov: [46, 34], hand: 0.25, start: () => { town(); wreck(); }, wait: () => !lines.end?.done, cues: [[0.8, () => { lines.end = m.say('lark_end'); }]] },
        // The whole town with its windows lit, and an announcement that nobody has switched off.
        { dur: 8.4, cam: [[-16, 22, 118], [-20, 34, 150]], look: [[27, 14, 4], [44, 19, -53]] /* Head Office on the right, all of it */, fov: [50, 42], hand: 0.2, cues: [[1.4, () => { lines.all = m.say('pa_terminus'); }]] },
        // The table. It has been laid for a day and a half, and now somebody is going to sit down at it.
        { dur: 4.6, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.5, 1.88, 26.2]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.3, 22.4]], fov: [46, 42], hand: 0.3, dof: { focus: [1.7, 2], aperture: 0.6 } },
        // People. They are only standing about.
        { dur: 8.4, frame: 'halt', cam: [[1.75, 1.66, 7.8], [1.6, 1.8, 5.8]], look: [[4.2, 1.6, 17], [3.6, 1.8, 17]], fov: [46, 50], hand: 0.25, wait: () => !lines.all?.done },
      ]);
      town(); if (dir.skipped) { m.dialogue.clear(); night(m, 0, false); }
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
/** Basin Nine at night, everything still, with supper on: the windows come on over so many seconds. fresh: bring the town on stage first. */
function night(m, seconds, fresh = true) { if (fresh) onTown(m, null, { pressure: 0, weather: 'lamplight' }); m._try(() => m.ctx.convoyArt.supper?.(true, seconds), 'supper'); }
