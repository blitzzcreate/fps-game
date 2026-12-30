// The cutscenes of part ten, added to Cinematics, and the ending of the game. World frame as before; the street is y 0. Two places: Basin Nine (train 4), at noon and again in the rain, and the electric works on the pan fields (train 10), at the level of the street and 640 m further on. Everything changes behind a cut. Coordinates given with a `frame` are those of that section.
import { Vector3 } from 'three';
import { clamp01, lerp, smoothstep } from '../core/math.js';
import { SD } from '../world/layout.js';
import { onTown } from './sections/common.js';
import { onStation } from './sections/station.js';

const TITLE = ['THE CHARGE', 'Part ten. Fixtures and fittings'];
/** A shot from a camera marker: it stands there and drifts a little towards what it looks at. */
const from = (ctx, id, name, o = {}) => { const k = ctx.convoy.get(id).marker(name), a = k.pos, b = new Vector3(...k.look), d = b.clone().sub(a).setY(0).normalize().multiplyScalar(o.drift ?? 0.9); return { frame: id, cam: [a.toArray(), a.clone().add(d).toArray()], look: k.look, fov: [60, 54], hand: 0.35, ...o }; };
/** The beds between two legs of the gantry, and the row of four pans in the yard clear of its columns: the camera markers have one of them in the picture. */ const BEDS = { cam: [[2.5, SD + 4.6, 33.6], [2.1, SD + 4.7, 32.6]], look: [-0.6, SD + 5.4, 0] }, ROW = { cam: [[-8, SD + 6.6, 7.5], [-7.2, SD + 6.5, 6]], look: [1.5, SD, -11] };
/** Basin Nine with breakfast on the table, so much crystal on it, and rain or none. */
const town = (m, { weather, crust, rain = false, cloud = 0 }) => { onTown(m, null, { pressure: 0, weather }); m._try(() => m.ctx.convoyArt.supper?.(false), 'supper'); m._try(() => m.ctx.convoyArt.breakfast?.(true, 0), 'breakfast'); m.rime(0, 0); m.crust(crust, 0); m.rainfall(rain); m.thunder(cloud, 0); m.townLights(0, 0); m.put('halt', 'cp_halt'); };

export const partTenScenes = {
  /** A first look at a section, from its camera marker. The player keeps standing where they are. */
  *look(id, name, title = null, sub = '') { const { ctx } = this; yield* this.glance([from(ctx, id, name, { ...(name === 'cam_switchyard_2' ? ROW : {}), dur: title ? 3.8 : 3, cues: title ? [[0.4, () => ctx.ui.caption?.(title, sub, 3.4, true)]] : [] })]); },

  /** Noon: a stove that bites, a telephone nobody connected, and the debenture. Crystal comes up over the breakfast, and the player goes out to the pans on foot. Ends at the end of the pipe track, in the player's own eyes. */
  *demand() {
    const { m, ctx, dir } = this, lines = {}; let street = '', out = false; dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false; const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done;
    const home = (weather, crust, cloud) => { if (street === weather) return; street = weather; town(m, { weather, crust, cloud }); };
    /** The works on stage, every pan at its rest. */ const works = (id = 'panfield') => { this._drips(false); m.biome(id === 'beds' ? 'station' : 'pans', 0); onStation(m, 'panfield'); m.put('panfield', 'cp_panfield'); };
    /** What the player sees when it is over. */ const down = () => { if (out) return; out = true; works(); m.put('panfield', 'panfield_start'); };
    try {
      yield* dir.play([
        // The table, where the last part left it. We kept your place.
        { dur: 6, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.4, 1.84, 26]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.1, 23.2]], fov: [54, 49], hand: 0.3, dof: { focus: [1.62, 1.4], aperture: 0.5 }, start: () => { home('thaw', 0, 0); m.grade('breakfast', 0); this._drips(true); }, wait: spoken('table'), cues: [[0.5, say('table', 'lark_win9_2')]] },
        // The stove, from close by. It goes blue-white from the ring out.
        { dur: 5.6, frame: 'halt', cam: [[-4.5, 1.85, 25.7], [-4.36, 1.74, 25.4]], look: [[-3.8, 1.14, 24.05], [-3.76, 1.16, 24.05]] /* it stands at -3.72, 24.05 */, fov: [42, 34], hand: 0.25, dof: { focus: [1.9, 1.6], aperture: 0.6 }, start: () => { this._drips(false); home('sultry', 0, 0.1); m.grade('breakfast', 0); }, wait: spoken('stove'), cues: [[0.2, () => { m.sound('shock_hit', { volume: 0.7 }); ctx.cameraRig.shake(0.2); }], [0.9, say('stove', 'lark_demand_1')], [1.6, () => { m.crust(0.35, 6); m.sound('pillar_grow', { volume: 0.5 }); }]] },
        // The street, and nobody in it. Something is ringing.
        { dur: 6, frame: 'halt', cam: [[1.75, 1.66, 7.8], [1.6, 1.74, 6.6]], look: [[4.2, 1.6, 17], [3.8, 1.8, 17]], fov: [48, 42], hand: 0.25, start: () => { m.grade('sultry', 0); m.crust(0.6, 8); }, wait: spoken('ring'), cues: [[0.4, say('ring', 'office_demand')]] },
        // From over the roofs. Somebody very pleasant is on every line there is.
        { dur: 8, cam: [[-16, 22, 118], [-15, 25, 106]], look: [[14, 8, -30], [8, 5, -80]], fov: [50, 42], hand: 0.2, start: () => { m.thunder(0.35, 8); m.sound('charge_horn', { volume: 0.6 }); }, wait: spoken('notice'), cues: [[1.2, say('notice', 'charge_notice')], [2.6, () => ctx.ui.banner?.(...TITLE, 4)]] },
        // The one window in the tower. She is reading it, all of it.
        { dur: 7, cam: [[-9, 17, 62], [-8.6, 17.6, 61]], look: [[269, 64, -231], [269, 70, -231]], fov: [26, 20], hand: 0.2, start: () => m.crust(0.85, 8), wait: spoken('deed'), cues: [[0.3, say('deed', 'office_demand_2')]] },
        // Behind the town, under a gantry: something that everybody took for the building.
        from(ctx, 'beds', 'cam_beds', { ...BEDS, dur: 6.4, fov: [60, 50], hand: 0.25, start: () => { works('beds'); m._try(() => ctx.charge?.park?.(), 'park'); m.sound('charge_meter', { volume: 0.6 }); }, on: () => ctx.cameraRig.setRumble(0.05), wait: spoken('secure'), cues: [[0.4, say('secure', 'charge_notice_2')]] }),
        // The chain of pans before it, and the hum in all of it.
        from(ctx, 'switchyard', 'cam_switchyard_2', { ...ROW, dur: 7.4, fov: [66, 58], hand: 0.25, start: () => m.biome('pans', 0), wait: spoken('float'), cues: [[0.3, say('float', 'lark_demand_2')], [3.4, () => m.lightning(0.35)]] }),
        // The pipe track. This time there is only one way to go, and it is on foot.
        { dur: 7.2, frame: 'panfield', cam: [[10.4, 2.1, 66], [10, 2, 52], [10, 2, 39]], look: [[9, 2.6, 20], [6, 3.4, 0], [2, 3, -20]], fov: [56, 64], ease: 'inOutQuad', hand: 0.7, wait: spoken('walk'), cues: [[0.2, say('walk', 'lark_demand_3')]] },
      ]);
      dir.release(0); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); } down(); yield 0.03;
    } finally { this._drips(false); ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** One looks for a machine in the battery house, and it comes round the ring overhead. Ends in the player's eyes, on the rear bank, facing it. */
  *chargeArrives() {
    const { m, ctx, dir } = this, R = ctx.charge, real = !!R && !R.standin, P = ctx.convoy.get('beds'), eyes = P.markerWorld('charge_eye'), eye = (o) => o.copy(R?.eyes ?? eyes), mid = (o) => o.copy(R?.center ?? P.markerWorld('charge_home')); dir.begin(); ctx.weapons.setHidden?.(true); ctx.player.dismount?.();
    try {
      yield* dir.play([
        // The beds, quite still, and round it goes.
        from(ctx, 'beds', 'cam_beds', { ...BEDS, dur: 4.4, fov: [66, 58], start: () => { if (R?.enter) m._try(() => R.enter({ seconds: 9 }), 'charge enter'); m.music('none', 1.5); }, on: (t) => ctx.cameraRig.setRumble(0.04 * t) }),
        // From down on the bank: two hundred jars, on four strings of china.
        from(ctx, 'beds', 'cam_beds_2', { dur: 4.2, lookFrame: 'convoy', look: (u, t, o) => { mid(o); o.y += 1; }, fov: [64, 48], hand: 0.7, on: () => ctx.cameraRig.setRumble(0.16), cues: [[0.5, () => { if (!real) m.sound('charge_horn'); }], [1.8, () => m.lightning(0.6)]] }),
        // The face: a switchboard, and one big meter in the middle of it.
        from(ctx, 'beds', 'cam_charge', { dur: 4.4, lookFrame: 'convoy', look: (u, t, o) => { eye(o); o.y -= lerp(1.2, 0.2, u); }, fov: [50, 34], hand: 0.45, on: () => ctx.cameraRig.setRumble(0.1), cues: [[1.2, () => { ctx.ui.banner?.('THE CHARGE', 'In favour of the bank, over everything', 2.8); m.music('charge_1', 0.6); m.sound('charge_meter'); }]] }),
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('charge_1', 1); } m.put('beds', 'cp_charge', 0, 6); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },
  /** It has come down, and it grows. Three seconds, in the middle of the fight. */
  *chargeSettles() { const { ctx } = this, R = ctx.charge, P = ctx.convoy.get('beds'); yield* this.glance([from(ctx, 'beds', 'cam_beds_2', { dur: 3.2, lookFrame: 'convoy', look: (u, t, o) => { o.copy(R?.center ?? P.markerWorld('charge_home')); o.y += 0.6; }, fov: [58, 48], hand: 0.8, on: (t) => ctx.cameraRig.setRumble(0.4 * clamp01(1.4 - t / 2)) })]); },
  /** The storm breaks over it. */
  *chargeEnforces() { const { m, ctx } = this; yield* this.glance([from(ctx, 'beds', 'cam_beds', { ...BEDS, dur: 3, fov: [66, 58], hand: 0.8, start: () => m.sound('rain_start', { volume: 0.8 }), on: () => ctx.cameraRig.setRumble(0.2), cues: [[0.7, () => m.lightning(1)]] })]); },

  /** About eleven seconds: the needle falls to the stop, the jars go out from the top, and it rains on the glass. */
  *chargeFalls(at = [8, SD, -30.8]) {
    const { m, ctx, dir } = this, R = ctx.charge, P = ctx.convoy.get('beds'), eyes = P.markerWorld('charge_eye'), eye = (o) => o.copy(R?.eyes ?? eyes), mid = (o) => o.copy(R?.center ?? P.markerWorld('charge_home')); dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        // The meter, once more.
        from(ctx, 'beds', 'cam_charge', { dur: 3.8, lookFrame: 'convoy', look: (u, t, o) => { eye(o); o.y -= 0.2; }, fov: [38, 26], hand: 0.5, on: () => ctx.cameraRig.setRumble(0.1), cues: [[1.4, () => { if (R?.standin) m.sound('charge_meter'); }]] }),
        // From the bank: tier by tier, from the top.
        from(ctx, 'beds', 'cam_beds_2', { dur: 4.8, lookFrame: 'convoy', look: (u, t, o) => { mid(o); o.y += lerp(1.4, -0.6, smoothstep(0.8, 4.2, t)); }, fov: [56, 48], on: (t) => ctx.cameraRig.setRumble(0.2 * clamp01(1 - t / 4)) }),
        // Behind it, on a wall: a switch, and one word.
        from(ctx, 'beds', 'cam_earth', { dur: 3.2, fov: [54, 42], hand: 0.25 }),
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('beds', at, 72); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** Everything it held goes to ground in one stroke, and then there is nothing. A whole bar of it. And then rain that is only rain, all the way back to the street. */
  *earth() {
    const { m, ctx, dir } = this, lines = {}; let home = false; dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false; const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done, street = () => { if (home) return; home = true; town(m, { weather: 'downpour', crust: 0.8, rain: true, cloud: 0.4 }); };
    try {
      yield* dir.play([
        // The switch, and the stroke.
        from(ctx, 'beds', 'cam_earth', { dur: 3.6, fov: [50, 60], hand: 0.5, start: () => m.lightning(1), on: (t) => ctx.cameraRig.setRumble(0.6 * clamp01(1 - t / 3)) }),
        // The cell house. The hum runs down, and nobody has ever heard it stop.
        from(ctx, 'cellhouse', 'cam_cellhouse_2', { dur: 5.4, fov: [62, 54], hand: 0.25, start: () => m.biome('pans', 0), on: (t) => ctx.cameraRig.setRumble(0.08 * clamp01(1 - t / 3)) }),
        // The row in the yard, and no light in any of it.
        from(ctx, 'switchyard', 'cam_switchyard_2', { ...ROW, dur: 6, fov: [66, 58], hand: 0.2, wait: spoken('hush'), cues: [[0.8, say('hush', 'lark_earth')]] }),
        // The pans, filling by themselves.
        from(ctx, 'panfield', 'cam_panfield_2', { dur: 7, fov: [62, 54], drift: 1.6, hand: 0.25, start: () => m.thunder(0.2, 8), wait: spoken('closed'), cues: [[0.4, say('closed', 'office_earth')]] }),
      ]);
      dir.release(0); if (dir.skipped) m.dialogue.clear(); street(); yield 0.03;
    } finally { ctx.weapons.setHidden?.(true); dir.finish(); }
  },

  // ── Ending ── As it was, in the rain, two days and some after the tail of the Meridian. The crystal goes off everything, and the last thing one sees is a table under an awning, and it is only hot.
  *ending() {
    const { m, ctx, dir } = this, lines = {}, street = () => { if (ctx.convoy.train !== 4 || ctx.environment.weather !== 'downpour') town(m, { weather: 'downpour', crust: 0.8, rain: true, cloud: 0.4 }); }, wreck = () => m._try(() => ctx.paymaster?.wreck?.(), 'wreck'); dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false;
    try {
      yield* dir.play([
        // Back the way we came: over the wall of the town to the yard, and to a train on the horizon that ought not to be there.
        { dur: 8.4, cam: [[-9, 17, 62], [-8, 21, 70]], look: [[4, 12, 240], [6, 13, 500]], fov: [46, 34], hand: 0.25, start: () => { street(); wreck(); m.crust(0, 24); m.thunder(0.1, 20); }, wait: () => !lines.end?.done, cues: [[0.8, () => { lines.end = m.say('lark_end'); }]] },
        // The whole town in the first rain in anybody's memory, and an announcement that nobody has switched off.
        { dur: 8.4, cam: [[-16, 22, 118], [-20, 34, 150]], look: [[27, 14, 4], [44, 19, -53]] /* Head Office on the right, all of it */, fov: [50, 42], hand: 0.2, wait: () => !lines.all?.done, cues: [[1.4, () => { lines.all = m.say('pa_terminus'); }]] },
        // The window in the tower. The chair has gone.
        { dur: 6.4, cam: [[-9, 17, 62], [-8.6, 17.6, 61]], look: [[269, 64, -231], [269, 70, -231]], fov: [26, 20], hand: 0.2, wait: () => !lines.rain?.done, cues: [[0.4, () => { lines.rain = m.say('office_rain'); }]] },
        // The street with its shutters up, and the gutters running.
        { dur: 5.6, frame: 'halt', cam: [[1.75, 1.66, 7.8], [1.6, 1.8, 5.8]], look: [[4.2, 1.6, 17], [3.6, 1.8, 17]], fov: [46, 50], hand: 0.25 },
        // The table. Eat.
        { dur: 9.4, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.2, 1.76, 25.8]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.1, 23.2]], fov: [54, 49], hand: 0.3, dof: { focus: [1.62, 1.36], aperture: 0.5 }, start: () => { m.crust(0, 0.1); m.grade('breakfast', 0); /* it is dry and warm under there */ }, wait: () => !lines.last?.done, cues: [[0.5, () => { lines.last = m.say('lark_win10_2', { priority: 'key' }); }]] },
      ]);
      street(); if (dir.skipped) m.dialogue.clear();
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
