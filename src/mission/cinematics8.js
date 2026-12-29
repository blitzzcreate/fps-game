// The cutscenes of part eight, added to Cinematics, and the ending of the game. World frame as before; the street is y 0. Two places: Basin Nine (train 4), at supper and again at first light, and the Cut (train 8), which starts at street level and goes down to the sea: its sections stand
// at y -5, -17, -21 and -25, so a camera there is below the street and that is right. Everything changes behind a cut. Coordinates given with a `frame` are those of that section.
// Every picture of the Cut is of the real sections, the one from high over the trench as well: `convoy/cut_far` is not used.
import { Vector3 } from 'three';
import { clamp01, ease, lerp, smoothstep } from '../core/math.js';
import { onTown } from './sections/common.js';
import { bed, CUTS, onCut, quay } from './sections/cut.js';
import { night } from './cinematics7.js';

const TITLE = ['THE RECEIVER', 'Part eight. In liquidation'], Q = quay(0), B = bed(0);
/** A shot from a camera marker: it stands there and drifts a little towards what it looks at. */
const from = (ctx, id, name, o = {}) => { const k = ctx.convoy.get(id).marker(name), a = k.pos, b = new Vector3(...k.look), d = b.clone().sub(a).setY(0).normalize().multiplyScalar(o.drift ?? 0.9); return { frame: id, cam: [a.toArray(), a.clone().add(d).toArray()], look: k.look, fov: [60, 54], hand: 0.35, ...o }; };
/** Basin Nine in the morning, the town on stage, breakfast laid. */
const morning = (m) => { onTown(m, null, { pressure: 0, weather: 'firstlight' }); m._try(() => m.ctx.convoyArt.supper?.(false), 'supper'); m._try(() => m.ctx.convoyArt.breakfast?.(true, 0), 'breakfast'); m.townLights(0.5, 0); m.townLights(0, 24); /* nobody needs them any more */ m.put('halt', 'cp_halt'); };
/** Pounds that are full at rest, from the sea up to the town. */ const UP = [['flight', 'f3'], ['flight', 'f2'], ['flight', 'f1'], ['wharf', 'w2']];

export const partEightScenes = {
  /** The lamps of the Cut from the wharf down to the sea, 0..1: how far they are on. */
  _lamps(k) { this.m._try(() => this.ctx.convoyArt.cutLamps?.(k), 'lamps of the Cut'); },
  /** The same one by one, with a click for every third; and a halo where the art can not do it. done: {n: how many are on, halos}. */
  _lampsTo(k, done) {
    this._lamps(k); const all = (this.lampList ??= CUTS.flatMap((id) => { const P = this.ctx.convoy.get(id); return P.markersOf('light').map((l) => ({ at: P.toWorld(l.pos, new Vector3()) })); }).sort((a, b) => b.at.z - a.at.z)), n = Math.floor(k * all.length);
    for (; done.n < n; done.n++) { const { at } = all[done.n]; if (done.n % 3 === 0) this.m.sound('lamp_click', { pos: at, volume: 0.5 }); const h = !this.ctx.convoyArt.cutLamps && this.m._try(() => this.ctx.fx.spawn?.('lamp_halo', { pos: at }), 'halo'); if (h?.stop) done.halos.push(h); }
  },

  /** Supper, the stroke of twelve, the deed, and down at the bottom of the hill something that has been waiting for sixty years. Ends on the wharf, in the player's own eyes. */
  *midnight() {
    const { m, ctx, dir } = this, lines = {}, lit = { n: 0, halos: [] }; let street = false, down = false; dir.begin(); ctx.weapons.setHidden?.(true); const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done;
    const home = () => { if (street) return; street = true; night(m, 0); m.put('halt', 'cp_halt'); };
    /** The Cut on stage, dark, its locks drawn off; the player on the wharf. */
    const cut = () => { if (down) return; down = true; m._try(() => ctx.convoyArt.supper?.(false), 'supper'); onCut(m, 'wharf'); m.shaft(0.02, 0); m.biome('cut', 0); m.put('wharf', 'cp_wharf'); for (const [p, id] of UP) { m.poundTo(p, id, 'low', 0.05); m.holdPound(p, id, true); } this._lamps(0); };
    /** One lock after the other, uphill. */ const climb = (i) => () => { const [p, id] = UP[i]; m.poundTo(p, id, 'high', 3.4); };
    try {
      yield* dir.play([
        // The table that has been laid since breakfast. Two plates, and they match.
        { dur: 5, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.5, 1.88, 26.2]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.3, 22.6]], fov: [46, 42], hand: 0.3, dof: { focus: [1.6, 1.9], aperture: 0.6 }, start: home, wait: spoken('soup'), cues: [[0.6, say('soup', 'lark_cut_1')]] },
        // The street, every window lit. It strikes twelve, and nobody has moved.
        { dur: 8.2, frame: 'halt', cam: [[1.75, 1.66, 7.8], [1.6, 1.8, 6.2]], look: [[4.2, 1.6, 17], [3.6, 2.2, 17]], fov: [48, 54], hand: 0.25, wait: spoken('books'), cues: [[1.6, say('books', 'office_cut')]] },
        // From over the roofs, past the brine works, to where the tannoy is speaking from.
        { dur: 8, cam: [[-16, 22, 118], [-15, 25, 106]], look: [[14, 8, -30], [8, 5, -80]], fov: [50, 42], hand: 0.2, start: () => m.sound('receiver_horn', { volume: 0.7 }), wait: spoken('notice'), cues: [[1.4, say('notice', 'receiver_notice')], [2.4, () => ctx.ui.banner?.(...TITLE, 4)]] },
        // The one window that is lit in the tower: she is reading it.
        { dur: 5.6, cam: [[-9, 17, 62], [-8.6, 17.6, 61]], look: [[269, 64, -231], [269, 70, -231]], fov: [26, 20], hand: 0.2, wait: spoken('deed'), cues: [[0.3, say('deed', 'office_cut_2')]] },
        // The Cut, in the dark. The lamps come on one by one, down to the sea, and at the bottom one of them is green.
        { dur: 8.4, cam: [[-32, 32, 112], [-28, 44, 80], [-22, 58, 46]], look: [[2, -10, 4], [3, -20, -70], [3, -22, -122]], fov: [58, 52], ease: 'inOutQuad', hand: 0.25, start: cut, on: (t) => this._lampsTo(clamp01((t - 0.6) / 6.4), lit), wait: spoken('order'), cues: [[0.6, say('order', 'receiver_notice_2')]] },
        // The bottom lock fills, and the one above it, and the one above that.
        { dur: 9.6, frame: 'flight', cam: [[9.4, Q + 6.4, -33.4], [7.4, Q + 7.6, -33.8]], look: [[-1.4, B + 1.6, -17], [-0.6, quay(1), 8]], fov: [64, 56], hand: 0.3, start: () => this._lampsTo(1, lit), on: () => ctx.cameraRig.setRumble(0.06), wait: spoken('uphill'), cues: [[0.3, say('uphill', 'lark_cut_2')], [0.5, climb(0)], [3.4, climb(1)], [6.3, climb(2)]] },
        // Behind the works it stands at the edge already.
        { dur: 6.4, frame: 'wharf', cam: [[14.2, Q + 2.3, 20.8], [13.4, Q + 1.8, 19.6]], look: [[2, Q - 1, 0], [4, Q + 0.6, -10]], fov: [60, 64], hand: 0.4, start: climb(3), wait: spoken('oven'), cues: [[0.3, say('oven', 'lark_cut_3')]] },
      ]);
      dir.release(0); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); } cut(); this._lamps(1); onCut(m, 'wharf'); /* every pound as it is at the start of the wharf, however far the pictures had come */ m.put('wharf', 'cp_wharf'); yield 0.03;
    } finally { for (const h of lit.halos) h.stop(); this._lamps(1); ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** One looks for a man, and it is a crane. Ends in the player's eyes, on the rear quay, facing it. */
  *receiverArrives() {
    const { m, ctx, dir } = this, R = ctx.receiver, real = !!R && !R.standin, P = ctx.convoy.get('harbour'), eyes = P.markerWorld('receiver_eye'), pivot = P.markerWorld('jib_pivot'), eye = (o) => o.copy(R?.eyes ?? eyes); dir.begin(); ctx.weapons.setHidden?.(true); ctx.player.dismount?.();
    try {
      yield* dir.play([
        // Basin One, quite still, and something standing in it with its feet in the water.
        from(ctx, 'harbour', 'cam_harbour', { dur: 4.4, fov: [58, 50], start: () => { if (R?.enter) m._try(() => R.enter({ seconds: 9 }), 'receiver enter'); m.music('none', 1.5); } }),
        // From low over the water, up a leg, along the hull to the lamp. It turns round.
        { dur: 4.4, frame: 'harbour', lookFrame: 'convoy', cam: [[-19, 5.8, 15.4], [-18, 6.3, 13.8]], look: (u, t, o) => eye(o).lerp(_v.copy(pivot).setY(pivot.y - 9), 1 - ease.inOutCubic(clamp01(t / 3))), fov: [60, 44], hand: 0.5, on: () => ctx.cameraRig.setRumble(0.12), cues: [[0.5, () => { if (!real) m.sound('receiver_horn'); }]] },
        // All of it, and a ticket.
        { dur: 4.4, frame: 'harbour', lookFrame: 'convoy', cam: [[4.4, Q + 1.8, 34.6], [3.6, Q + 1.7, 33.2]], look: (u, t, o) => { eye(o); o.y -= lerp(3.4, 1.6, u); o.x -= lerp(0, 5, smoothstep(0.4, 1.8, t)); /* room for the title on the left */ }, fov: [56, 64], hand: 0.6, on: () => ctx.cameraRig.setRumble(0.12), cues: [[1.2, () => { ctx.ui.banner?.('THE RECEIVER', 'Appointed by the bank on the stroke of twelve', 2.8); m.music('receiver_1', 0.6); m.sound('receiver_ticket'); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('receiver_1', 1); } m.put('harbour', 'cp_receiver', 0, 5); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** About ten seconds: the drum runs out, the jib comes down across the basin, the lamp turns once more. */
  *receiverFalls() {
    const { m, ctx, dir } = this, R = ctx.receiver, P = ctx.convoy.get('harbour'), eyes = P.markerWorld('receiver_eye'), pivot = P.markerWorld('jib_pivot'), eye = (o) => o.copy(R?.eyes ?? eyes); dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        // Into the house: the drum, running out.
        { dur: 3.4, frame: 'harbour', cam: [[3.6, Q + 2.6, 3.4], [3, Q + 2.4, 1.8]], look: [[0, Q + 1.8, -8], [0, Q + 1.7, -8]], fov: [54, 44], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3) },
        // The jib, all the way down.
        { dur: 4.2, frame: 'harbour', lookFrame: 'convoy', cam: [[27.6, Q + 3.4, 29.8], [28.4, Q + 3.2, 30.6]], look: (u, t, o) => o.copy(pivot).setY(pivot.y - lerp(0, 5, smoothstep(0.6, 3.6, t))), fov: [64, 58], hand: 0.35, on: (t) => ctx.cameraRig.setRumble(0.25 * clamp01(1.4 - Math.abs(t - 3) / 2)) },
        // The lamp, once round, and a last ticket that nobody takes.
        { dur: 3.4, frame: 'harbour', lookFrame: 'convoy', cam: [[-12.6, Q + 1.4, 20.6], [-13, Q + 1.6, 22]], look: (u, t, o) => eye(o), fov: [42, 50], hand: 0.25, cues: [[1.2, () => m.sound('receiver_ticket')]] },
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('harbour', [20.4, Q, -28.6], 60); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** The whole flight goes home: lock by lock past the camera, out at the gate, and the sea takes it. Then it gets light. */
  *ebb() {
    const { m, ctx, dir } = this, lines = {}; dir.begin(); ctx.weapons.setHidden?.(true); const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done; let light = false; const dawn = () => { if (light) return; light = true; m.weather('firstlight', 0); };
    const out = (list) => () => { for (const [p, id] of list) { m.poundTo(p, id, 'low', 5); m.holdPound(p, id, true); } }, /** Let go through its paddle, foam and all. */ race = (gate) => () => m._try(() => ctx.convoyArt.gates?.open?.('flight', gate, 'script', { warn: 0.05 }), 'ebb race');
    try {
      yield* dir.play([
        // The sea gate, from the quay beside it.
        { dur: 4.6, frame: 'harbour', cam: [[-12, Q + 3, -30.6], [-11, Q + 2.8, -31.6]], look: [[2, Q - 3, -36], [1, Q - 4, -39]], fov: [58, 52], hand: 0.6, start: () => m._try(() => ctx.fx.spawn?.('sea_gate_rush', { pos: ctx.convoy.get('harbour').markerWorld('valve_h_sea'), dir: new Vector3(0, 0, -1) }), 'rush'), on: (t) => ctx.cameraRig.setRumble(0.35 * clamp01(t)) },
        // Up the hill. Nine basins, all going downhill at once.
        { dur: 8, frame: 'flight', cam: [[7.4, Q + 7.6, -33.8], [9, Q + 5.6, -33.2]], look: [[-0.6, quay(1), 8], [-1.4, B + 1.2, -18]], fov: [58, 66], hand: 0.35, start: () => { out([['wharf', 'w2'], ['flight', 'f1']])(); m.holdPound('flight', 'f2', false); m.poundTo('flight', 'f2', 'high', 0.05); m.poundTo('flight', 'f3', 'low', 0.05); }, on: () => ctx.cameraRig.setRumble(0.2), wait: spoken('ebb'),
          cues: [[0.4, say('ebb', 'lark_ebb')], [0.5, race('f2')], [4.4, race('f3')], [4.5, out([['flight', 'f4'], ['dock', 'd1']])]] },
        // The dial in the pump hall goes back past the halfway line, and on.
        { dur: 6, frame: 'dock', cam: [[3.9, B + 3.1, -31.6], [4.2, B + 3.1, -32.2]], look: [[5.2, B + 3, -35.3], [5.2, B + 3, -35.3]], fov: [44, 38], hand: 0.25, start: () => m.shaft(0, 9), wait: spoken('lot'), cues: [[0.5, say('lot', 'office_lot')]] },
        // Out over the gate. The tide has gone, there is a line along the sea, and it is not dark any more.
        { dur: 9, frame: 'harbour', cam: [[10, Q + 5.2, -26], [6, Q + 6.4, -31]], look: [[-2, Q - 1, -90], [-8, Q + 3, -140]], fov: [54, 46], hand: 0.2, start: () => { dawn(); m.music('ebb', 1); }, wait: spoken('door'), cues: [[1.4, say('door', 'office_last')]] },
      ]);
      dir.release(0); dawn(); if (dir.skipped) m.dialogue.clear(); morning(m); yield 0.03;
    } finally { ctx.weapons.setHidden?.(true); dir.finish(); }
  },

  // ── Ending ── As it was, and twenty-four hours after the tail of the Meridian. It is morning, the shutters are up, and the last thing one sees is a table with two chairs.
  *ending() {
    const { m, ctx, dir } = this, lines = {}, town = () => { if (ctx.convoy.train !== 4 || ctx.environment.weather !== 'firstlight') morning(m); }, wreck = () => m._try(() => ctx.paymaster?.wreck?.(), 'wreck'); dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false;
    try {
      yield* dir.play([
        // Back the way we came: over the wall of the town to the yard, and to a train on the horizon that ought not to be there.
        { dur: 8.4, cam: [[-9, 17, 62], [-8, 21, 70]], look: [[4, 12, 240], [6, 13, 500]], fov: [46, 34], hand: 0.25, start: () => { town(); wreck(); }, wait: () => !lines.end?.done, cues: [[0.8, () => { lines.end = m.say('lark_end'); }]] },
        // The whole town in the first of the light, and an announcement that nobody has switched off.
        { dur: 8.4, cam: [[-16, 22, 118], [-20, 34, 150]], look: [[27, 14, 4], [44, 19, -53]] /* Head Office on the right, all of it */, fov: [50, 42], hand: 0.2, cues: [[1.4, () => { lines.all = m.say('pa_terminus'); }]] },
        // Behind the works: the top pound, full to the edge and quite still. That is where it belongs.
        { dur: 5.6, cam: [[-57.5, 5.2, -53.2], [-58.6, 5, -53.5]], look: [[-92, 0, -62.5], [-92, 0, -62.5]], fov: [60, 56], hand: 0.2 },
        // The street with its shutters up. People, and they are going somewhere.
        { dur: 6, frame: 'halt', cam: [[1.75, 1.66, 7.8], [1.6, 1.8, 5.8]], look: [[4.2, 1.6, 17], [3.6, 1.8, 17]], fov: [46, 50], hand: 0.25, start: () => m.grade('breakfast', 0), wait: () => !lines.all?.done },
        // The table. This is breakfast.
        { dur: 9.4, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.2, 1.76, 25.8]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.1, 23.2]], fov: [54, 49], hand: 0.3, dof: { focus: [1.8, 1.6], aperture: 0.6 }, wait: () => !lines.last?.done, cues: [[0.5, () => { lines.last = m.say('lark_win8_2', { priority: 'key' }); }]] },
      ]);
      town(); if (dir.skipped) m.dialogue.clear();
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
const _v = new Vector3();
