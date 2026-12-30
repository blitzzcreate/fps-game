// The cutscenes of part eleven, added to Cinematics, and the ending of the game. World frame as before; the street is y 0. Two places: Basin Nine (train 4), in the rain and again when it has stopped, and the minster (train 11) on the hill behind it. Everything changes behind a cut. Coordinates given with a `frame` are those of that section.
import { Vector3 } from 'three';
import { clamp01, lerp, smoothstep } from '../core/math.js';
import { KD } from '../world/layout.js';
import { onTown } from './sections/common.js';
import { onMinster } from './sections/minster.js';

const TITLE = ['THE CROWN', 'Part eleven. Vacant goods'];
/** A shot from a camera marker: it stands there and drifts a little towards what it looks at. */
const from = (ctx, id, name, o = {}) => { const k = ctx.convoy.get(id).marker(name), a = k.pos, b = new Vector3(...k.look), d = b.clone().sub(a).setY(0).normalize().multiplyScalar(o.drift ?? 0.9); return { frame: id, cam: [a.toArray(), a.clone().add(d).toArray()], look: k.look, fov: [60, 54], hand: 0.35, ...o }; };
/** The crossing from between the two rear piers, which cam_crossing has in the middle of the picture. */ const HALL = { cam: [[3.4, KD + 5.8, 33.8], [2.8, KD + 5.6, 32.2]], look: [0, KD + 5.4, 0] };
/** Basin Nine with the table laid, in this weather, and so much of its salt washed away. */
const town = (m, { weather, washed = 0, rain = true }) => { onTown(m, null, { pressure: 0, weather }); m._try(() => m.ctx.convoyArt.supper?.(false), 'supper'); m._try(() => m.ctx.convoyArt.breakfast?.(true, 0), 'breakfast'); m.rime(0, 0); m.crust(0, 0); m.rainfall(rain); m.washed(washed, 0); m.thunder(0, 0); m.townLights(0, 0); m.put('halt', 'cp_halt'); };
/** The table under the awning, and the one window in the tower: as they have been filmed since part five. */
const TABLE = { frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.4, 1.84, 26]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.1, 23.2]], fov: [54, 49], hand: 0.3, dof: { focus: [1.62, 1.4], aperture: 0.5 } }, WINDOW = { cam: [[-9, 17, 62], [-8.6, 17.6, 61]], look: [[269, 64, -231], [269, 70, -231]], fov: [26, 20], hand: 0.2 }, STREET = { frame: 'halt', cam: [[1.75, 1.66, 7.8], [1.6, 1.8, 5.8]], look: [[4.2, 1.6, 17], [3.6, 1.8, 17]], fov: [46, 50], hand: 0.25 }, ROOFS = { cam: [[-16, 22, 118], [-15, 25, 106]], look: [[14, 8, -30], [8, 5, -80]], fov: [50, 42], hand: 0.2 };

export const partElevenScenes = {
  /** The rest of the first meal in the rain. The rain does not stop, the salt goes, a letter comes, and there is somebody on top of the tower. Ends under the lych gate, in the player's own eyes. */
  *letter() {
    const { m, ctx, dir } = this, lines = {}; let out = false; dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false; const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done;
    /** The minster on stage. */ const hill = (id = 'close', at = 'cp_close') => { this._drips(false); m.biome('minster', 0); onMinster(m, id); m._try(() => ctx.crown?.park?.(), 'park'); m.put(id, at); };
    /** What the player sees when it is over. */ const down = () => { if (out) return; out = true; hill(); m.put('close', 'close_start'); };
    try {
      yield* dir.play([
        // Where the last part left it. She has moved her chair out from under the awning.
        { ...WINDOW, dur: 8, start: () => town(m, { weather: 'downpour' }), wait: spoken('rain'), cues: [[0.4, say('rain', 'office_rain')]] },
        // The table. Eat.
        { ...TABLE, dur: 8, start: () => { m.grade('breakfast', 0); /* it is dry and warm under there */ this._drips(true); }, wait: spoken('eat'), cues: [[0.4, say('eat', 'lark_win10_2')]] },
        // The street, some days on. It is still raining, and what was white is running down the middle of it.
        { ...STREET, dur: 7, start: () => { this._drips(false); town(m, { weather: 'steady', washed: 0.35 }); m.washed(0.6, 9); m.music('dissolved', 3); }, wait: spoken('jar'), cues: [[0.8, say('jar', 'lark_letter_1')]] },
        // The window. A letter by hand, with a seal on it.
        { ...WINDOW, dur: 10, fov: [24, 17], start: () => m.washed(0.7, 10), wait: spoken('letter'), cues: [[0.4, say('letter', 'office_letter')]] },
        // From over the roofs, and past them: there is a hill behind the town, and something on it that has begun to speak.
        { ...ROOFS, dur: 12, cam: [[-16, 22, 118], [-14, 27, 92]], start: () => { m.washed(0.8, 12); m.sound('crown_horn', { volume: 0.6 }); }, wait: spoken('notice'), cues: [[1.6, say('notice', 'crown_notice')], [3, () => ctx.ui.banner?.(...TITLE, 4)]] },
        // One penny.
        { ...WINDOW, dur: 5, cam: [[-8.6, 17.6, 61], [-8.4, 17.9, 60.4]], fov: [18, 15], wait: spoken('penny'), cues: [[0.3, say('penny', 'office_letter_2')]] },
        // The churchyard on the hill, and all of it white, and all of it wet.
        from(ctx, 'close', 'cam_close', { dur: 9, fov: [64, 54], drift: 1.8, hand: 0.25, start: () => { hill(); }, wait: spoken('standing'), cues: [[0.5, say('standing', 'crown_notice_2')]] }),
        // The nave, with the rain coming in.
        from(ctx, 'nave', 'cam_nave', { dur: 7, fov: [66, 58], drift: 1.8, hand: 0.25, start: () => { hill('nave', 'cp_nave'); }, wait: spoken('minster'), cues: [[0.4, say('minster', 'lark_letter_2')]] }),
        // Up under the tower: something gold, asleep, that everybody took for the ornament.
        { dur: 8, frame: 'crossing', cam: [[9, KD + 2, 24], [7.4, KD + 2.4, 21]], look: [[0, KD + 11, 2], [0, KD + 13.6, 2]], fov: [58, 44], hand: 0.3, start: () => hill('crossing', 'cp_crossing'), on: () => ctx.cameraRig.setRumble(0.04), wait: spoken('umbrella'), cues: [[0.3, say('umbrella', 'lark_letter_3')]] },
        // The way up. It is on foot.
        { dur: 5, frame: 'close', cam: [[7.4, 2.9, 34.3], [3.4, 2.5, 34.7], [0, 2.26, 34.2]], look: [[-2, 2.6, 26], [-0.6, 2.8, 21], [0, 2.3, 20]], fov: [60, 66], ease: 'inOutQuad', hand: 0.7, start: () => hill() },
      ]);
      dir.release(0); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); m.music('minster_explore', 2); } down(); yield 0.03;
    } finally { this._drips(false); ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** A quiet room with a hole in the roof, and it comes down through it. Ends in the player's eyes, by the door, facing it. */
  *crownArrives() {
    const { m, ctx, dir } = this, R = ctx.crown, real = !!R && !R.standin, P = ctx.convoy.get('crossing'), eyes = P.markerWorld('crown_eye'), eye = (o) => o.copy(R?.eyes ?? eyes), mid = (o) => o.copy(R?.center ?? P.markerWorld('crown_home')); dir.begin(); ctx.weapons.setHidden?.(true); ctx.player.dismount?.(); m.put('crossing', 'cp_crossing');
    try {
      yield* dir.play([
        // The floor, white between the dark, and the altar behind it. Then a trumpet too few.
        from(ctx, 'crossing', 'cam_crossing', { ...HALL, dur: 4, fov: [66, 58], start: () => { if (R?.enter) m._try(() => R.enter({ seconds: 8.4 }), 'crown enter'); m.music('none', 1.5); }, on: (t) => ctx.cameraRig.setRumble(0.03 * t) }),
        // From down on the granite: eight arches, a ball and a cross, on four chains.
        from(ctx, 'crossing', 'cam_crossing_2', { dur: 4.2, lookFrame: 'convoy', look: (u, t, o) => { mid(o); o.y += 0.6; }, fov: [62, 50], hand: 0.7, on: () => ctx.cameraRig.setRumble(0.14), cues: [[0.4, () => { if (!real) m.sound('crown_horn'); }]] }),
        // Up into it. There is a chair in there, and nobody.
        { frame: 'crossing', cam: [[-4.4, KD + 1.9, 30.6], [-3.8, KD + 1.8, 29.8]], dur: 4.2, lookFrame: 'convoy', look: (u, t, o) => { eye(o); o.y += lerp(-0.8, 0, u); }, fov: [58, 42], hand: 0.45, on: () => ctx.cameraRig.setRumble(0.08), cues: [[1.1, () => { ctx.ui.banner?.('THE CROWN', 'In right of nobody in particular', 2.8); m.music('crown_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('crown_1', 1); } m.put('crossing', 'cp_crown', 6, 10); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },
  /** The canopy tears, and it comes down. Three seconds, in the middle of the fight. */
  *crownDescends() { const { ctx } = this, R = ctx.crown, P = ctx.convoy.get('crossing'); yield* this.glance([from(ctx, 'crossing', 'cam_crossing_2', { dur: 3.2, lookFrame: 'convoy', look: (u, t, o) => { o.copy(R?.center ?? P.markerWorld('crown_home')); o.y += 0.4; }, fov: [60, 50], hand: 0.8, on: (t) => ctx.cameraRig.setRumble(0.4 * clamp01(1.4 - t / 2)) })]); },
  /** The roof goes. */
  *crownAbeyance() { const { ctx } = this, R = ctx.crown, P = ctx.convoy.get('crossing'); yield* this.glance([from(ctx, 'crossing', 'cam_crossing', { ...HALL, dur: 3, lookFrame: 'convoy', look: (u, t, o) => { o.copy(R?.center ?? P.markerWorld('crown_home')); o.y += lerp(6, 0.5, smoothstep(0.4, 2.2, t)); }, fov: [66, 56], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3) })]); },

  /** About eleven seconds: it goes back over the altar and sets itself down, the last salt runs off, and what is left is a small iron ring with a chair in it. */
  *crownFalls(at = [9.6, KD + 0.3, -27]) {
    const { m, ctx, dir } = this, R = ctx.crown, P = ctx.convoy.get('crossing'), mid = (o) => o.copy(R?.center ?? P.markerWorld('crown_home')); dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        // Back to the altar, on what it has left for legs.
        { dur: 4, frame: 'crossing', lookFrame: 'convoy', cam: [[-3.4, KD + 3.2, -4], [-3, KD + 3, -6.4]], look: (u, t, o) => { mid(o); }, fov: [60, 48], hand: 0.5, on: (t) => ctx.cameraRig.setRumble(0.2 * clamp01(1 - t / 5)) },
        // Arch by arch.
        { dur: 4.4, frame: 'crossing', lookFrame: 'convoy', cam: [[2.8, KD + 1.7, -13.4], [2.4, KD + 1.9, -15]], look: (u, t, o) => { mid(o); o.y += lerp(0.6, -1.4, smoothstep(0.6, 4, t)); }, fov: [56, 46], hand: 0.35 },
        // The step, with an iron ring on it, and a chair.
        from(ctx, 'crossing', 'cam_altar', { dur: 3.4, look: [[0, 2.2, -28.6], [0, 2.2, -30]], fov: [50, 38], hand: 0.2 }),
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('crossing', at, 65); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** A penny. Then the gutters stop, and then the rain does, and one has forgotten what that sounds like. All of it in the minster; the town comes after. */
  *disclaim() {
    const { m, ctx, dir } = this, lines = {}; dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false; const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done;
    try {
      yield* dir.play([
        // The dish, with one penny in it.
        { dur: 4.6, frame: 'crossing', cam: [[0.9, 3.05, -29.9], [0.62, 2.86, -30.3]], look: [[0, 2.4, -31.2], [0, 2.38, -31.2]], fov: [42, 32], hand: 0.18, dof: { focus: [1.6, 1.2], aperture: 0.5 } },
        // Up through the open tower. It gets lighter, and nothing is coming down.
        { dur: 6, frame: 'crossing', cam: [[3, KD + 1.3, 9], [2.4, KD + 1.5, 7.6]], look: [[0, 21, 2], [0, 24, 1]], fov: [70, 60], hand: 0.2, wait: spoken('quiet'), cues: [[2.2, say('quiet', 'lark_quiet')]] },
        // The nave, and the last drops.
        from(ctx, 'nave', 'cam_nave', { dur: 6.4, fov: [66, 56], drift: 1.6, hand: 0.18, wait: spoken('ours'), cues: [[1.4, say('ours', 'office_disclaim')]] }),
        // Out of the west door and over the churchyard wall, the way one came. Nobody says anything.
        { dur: 5.4, frame: 'close', cam: [[-3, 5.4, -26], [-2, 6.4, -14]], look: [[1, 3.4, 20], [1, 5, 60]], fov: [58, 50], ease: 'inOutQuad', hand: 0.18 },
      ]);
      dir.release(0); if (dir.skipped) m.dialogue.clear(); yield 0.03;
    } finally { ctx.weapons.setHidden?.(true); dir.finish(); }
  },

  // ── Ending ── The last thing one sees of all this. The flats are a hand deep in still water from edge to edge, Basin Nine stands on them with the whole evening under it, and supper is outside.
  *ending() {
    const { m, ctx, dir } = this, lines = {}, A = ctx.convoyArt, say = (k, id) => () => { lines[k] = m.say(id, { priority: 'key' }); }, spoken = (k) => () => !lines[k]?.done; let there = false; dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false;
    const street = () => { if (there) return; there = true; town(m, { weather: 'clear_evening', rain: false }); m.biome('mirror', 0); m.mirror(true); m._try(() => ctx.paymaster?.wreck?.(), 'wreck'); };
    street(); // where the table is, one only knows now
    const T = A.mirror?.table ?? null, C = A.mirror?.cam ?? null, v = (p) => (p.isVector3 ? p.clone() : Array.isArray(p) ? new Vector3(...p) : new Vector3(p.x, p.y, p.z));
    /** The last shot. Out on the water if the table is laid out there: from beside the player's chair, slowly back and up until the town, both of them, and both skies are in it. Otherwise from the table under the awning, and up over the roofs. */
    const last = () => {
      if (!T || !C) return [{ ...TABLE, dur: 9, cam: [[-5.7, 1.95, 26.4], [-5.2, 1.76, 25.8]], dof: { focus: [1.62, 1.36], aperture: 0.5 }, wait: spoken('sit'), cues: [[0.5, say('sit', 'lark_win11_2')]] }, { dur: 13, cam: [[-20, 9, 124], [-34, 15, 150], [-52, 23, 176]], look: [[2, 6, 40], [4, 5, 10], [4, 3, -10]], fov: [50, 46], ease: 'inOutQuad', hand: 0.12 }];
      const a = v(C.pos), t = v(C.look ?? T), back = a.clone().sub(t).setY(0).normalize(), f = C.fov ?? 48, at = (d, y) => a.clone().addScaledVector(back, d).setY(y).toArray() /* never over three metres: the lower, the more sky there is in it */; return [{ dur: 22, cam: [at(0, a.y), at(2.4, a.y + 0.1), at(9, a.y + 0.5), at(27, 2.8)], look: [t.toArray(), t.clone().setY(t.y + 0.5).toArray(), t.clone().setY(t.y + 2.2).toArray()], fov: [f, f - 14], ease: 'inOutQuad', hand: 0.08, wait: spoken('sit'), cues: [[1, say('sit', 'lark_win11_2')]] }];
    };
    try {
      yield* dir.play([
        // Over the wall of the town: a train on the horizon that ought not to be there, twice.
        { dur: 7.4, cam: [[-9, 17, 62], [-8, 21, 70]], look: [[4, 12, 240], [6, 13, 500]], fov: [46, 34], hand: 0.2, start: street, wait: spoken('end'), cues: [[0.8, say('end', 'lark_end')]] },
        // The whole town with the water standing in it, and an announcement that nobody has switched off.
        { dur: 6.4, cam: [[-16, 22, 118], [-20, 30, 142]], look: [[27, 14, 4], [44, 19, -53]], fov: [50, 42], hand: 0.12, wait: spoken('all'), cues: [[1, say('all', 'pa_terminus')]] },
        // From behind it, a hand above the flats: the white houses, and all of them again underneath, and not a breath of wind.
        { dur: 11, cam: [[-210, 2.2, -420], [-196, 1.8, -398]], look: [[0, 14, -60], [2, 10, -60]], fov: [44, 36], hand: 0.08, wait: spoken('mirror'), cues: [[1.4, say('mirror', 'lark_mirror')]] },
        // The window in the tower. There is nobody in it: she is down there with an egg.
        { ...WINDOW, dur: 9, hand: 0.15, wait: spoken('egg'), cues: [[0.6, say('egg', 'office_mirror')]] },
        ...last(),
      ]);
      if (dir.skipped) m.dialogue.clear();
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
