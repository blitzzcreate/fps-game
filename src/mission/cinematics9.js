// The cutscenes of part nine, added to Cinematics, and the ending of the game. World frame as before; the street is y 0. Three places: Basin Nine (train 4), at breakfast and again at noon, the flight of the Cut under ice (train 8), and the mole (train 9), whose quay lies at y -19 and its frozen sea at -20.5: a camera
// there is below the street and that is right. Everything changes behind a cut. Coordinates given with a `frame` are those of that section.
// The mole in the pictures is the real one: `convoy/mole_far` is not used, all four sections stand on stage.
import { Group, Mesh, PlaneGeometry, Vector3 } from 'three';
import { clamp01, ease, lerp, smoothstep } from '../core/math.js';
import { WD } from '../world/layout.js';
import { onTown } from './sections/common.js';
import { onCut } from './sections/cut.js';
import { onWorks } from './sections/icework.js';

const TITLE = ['THE TRUSTEE', 'Part nine. Frozen assets'];
/** A shot from a camera marker: it stands there and drifts a little towards what it looks at. */
const from = (ctx, id, name, o = {}) => { const k = ctx.convoy.get(id).marker(name), a = k.pos, b = new Vector3(...k.look), d = b.clone().sub(a).setY(0).normalize().multiplyScalar(o.drift ?? 0.9); return { frame: id, cam: [a.toArray(), a.clone().add(d).toArray()], look: k.look, fov: [60, 54], hand: 0.35, ...o }; };
/** Basin Nine with breakfast on the table and so much rime on it. */
const town = (m, { weather, rime }) => { onTown(m, null, { pressure: 0, weather }); m._try(() => m.ctx.convoyArt.supper?.(false), 'supper'); m._try(() => m.ctx.convoyArt.breakfast?.(true, 0), 'breakfast'); m.rime(rime, 0); m.townLights(0, 0); m.put('halt', 'cp_halt'); };
/** The flight as one slide: sheets over its chambers at the height of high water, and a frozen fall from each to the next. [x0, x1, z0, y0, z1, y1] in its frame. */
const FALLS = [[-6, 6, 30, 12.7, 16.2, 12.7], [-6, 6, 15.1, 13.4, 10.6, 9.62], [-6, 6, 9, 8.7, -10, 8.7], [-6, 6, -16.7, 10.4, -19.4, 4.7], [-8, 8, -17, 4.7, -31.6, 4.7]];

export const partNineScenes = {
  /** Noon in the street: water off the edge of every awning that hangs over it, and down the fronts of the two low houses. */
  _drips(on) {
    for (const h of this.wet ?? []) h?.stop?.(); this.wet = []; const { fx, convoy, headless } = this.ctx; if (!on || headless || !fx?.spawn) return; const P = convoy.get('halt'), Z = new Vector3(0, 0, 1);
    const hang = (name, x, y, z0, z1, wall) => { const side = Math.sign(-x) || 1, pos = P.toWorld(new Vector3(x + side * 0.04, y, (z0 + z1) / 2)), o = { pos, platform: P, width: (z1 - z0) * 0.94, along: Z, dir: new Vector3(side, 0, 0), normal: new Vector3(side, 0, 0) }; if (!wall) o.height = y; this.m._try(() => this.wet.push(fx.spawn(name, o)), 'drips'); };
    for (const c of P.colliders) { const b = c.aabb, z = [b.min.z, b.max.z]; if (c.kind === 'awning') { hang('thaw_drip', b.max.x < 0 ? b.max.x : b.min.x, b.min.y, ...z); } } for (const id of ['house_l1', 'house_r1']) { const w = P.colliders.filter((c) => c.name.startsWith(id)); if (!w.length) continue; const x = id === 'house_l1' ? Math.max(...w.map((c) => c.aabb.max.x)) : Math.min(...w.map((c) => c.aabb.min.x)), y = Math.max(...w.map((c) => c.aabb.max.y)), z0 = Math.min(...w.map((c) => c.aabb.min.z)); for (let i = 0; i < 3; i++) hang('thaw_run', x, y, z0 + 0.6 + i * 4, z0 + 3.8 + i * 4, true); }
  },
  /** Ice on the flight for one shot, or away with it. There is nothing to stand on: only the camera goes down there. */
  _frozenFlight(on) {
    if (!on) { if (this.slide) this.slide.visible = false; return; } if (this.ctx.headless) return; if (!this.slide) { const mat = this.m._try(() => this.ctx.render.ice?.material?.({ glaze: false }), 'ice'); if (!mat) return; this.slide = new Group(); this.slide.name = 'frozen_flight'; for (const [x0, x1, z0, y0, z1, y1] of FALLS) { const l = Math.hypot(z1 - z0, y1 - y0), p = new Mesh(new PlaneGeometry(x1 - x0, l), mat); p.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.06, (z0 + z1) / 2); p.rotation.x = -Math.PI / 2 - Math.atan2(y0 - y1, z0 - z1); p.receiveShadow = true; this.slide.add(p); } this.ctx.convoy.get('flight').object3D.add(this.slide); }
    this.slide.visible = true;
  },

  /** Breakfast, a pot that will not pour, and the order. The frost comes up the hill, and the player goes down it. Ends sliding out through the sea gate, in the player's own eyes. */
  *frost() {
    const { m, ctx, dir } = this, lines = {}; let street = '', out = false; dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false; const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done;
    const home = (weather, rime) => { if (street === weather) return; street = weather; town(m, { weather, rime }); };
    /** The mole on stage, every sheet at its rest. */ const works = (id = 'mole') => { m.biome(id, 0); onWorks(m, 'mole'); m.compressors(true); m.put('mole', 'cp_mole'); };
    /** What the player sees when it is over. */ const down = () => { if (out) return; out = true; this._frozenFlight(false); works(); m.put('mole', 'mole_start'); };
    try {
      yield* dir.play([
        // The table. This is breakfast.
        { dur: 5.4, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.5, 1.86, 26.1]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.2, 23.3]], fov: [50, 45], hand: 0.3, dof: { focus: [1.8, 1.6], aperture: 0.6 }, start: () => { home('firstlight', 0); m.grade('breakfast', 0); m.frostline(0, 0); }, wait: spoken('table'), cues: [[0.5, say('table', 'lark_win8_2')]] },
        // The pot, from close by. It goes white from the handle on.
        { dur: 5, frame: 'halt', cam: [[-5.3, 1.62, 25.9], [-5.15, 1.55, 25.7]], look: [[-5, 1.3, 24.82], [-4.98, 1.32, 24.82]], fov: [36, 30], hand: 0.25, dof: { focus: [1.1, 0.95], aperture: 0.7 }, wait: spoken('pot'), cues: [[0.3, say('pot', 'lark_frost_1')], [1.2, () => { m.rime(0.4, 5); m.sound('frost_creep', { volume: 0.8 }); }]] },
        // Behind the works: the top pound, and that is how it has come.
        { dur: 7.6, cam: [[-57.5, 5.2, -53.2], [-58.6, 5, -53.5]], look: [[-92, 0, -62.5], [-92, 0, -62.5]], fov: [60, 52], hand: 0.2, start: () => m.grade('firstlight', 0), wait: spoken('order'), cues: [[0.3, say('order', 'office_frost')], [0.6, () => m.rime(0.75, 7)]] },
        // From over the roofs, to where the tannoy is speaking from. It is morning by now, and quite white.
        { dur: 8, cam: [[-16, 22, 118], [-15, 25, 106]], look: [[14, 8, -30], [8, 5, -80]], fov: [50, 42], hand: 0.2, start: () => { home('frost', 0.85); m.frostline(0.85, 0); m.sound('trustee_horn', { volume: 0.7 }); }, wait: spoken('notice'), cues: [[1.2, say('notice', 'trustee_notice')], [2.4, () => ctx.ui.banner?.(...TITLE, 4)]] },
        // The one window in the tower. She is reading it, and she is sitting down.
        { dur: 5.6, cam: [[-9, 17, 62], [-8.6, 17.6, 61]], look: [[269, 64, -231], [269, 70, -231]], fov: [26, 20], hand: 0.2, start: () => { m.rime(1, 6); m.frostline(1, 5); }, wait: spoken('chair'), cues: [[0.3, say('chair', 'office_frost_2')]] },
        // The end of the mole: a pond, and something on it that everybody took for part of the building.
        from(ctx, 'pond', 'cam_pond', { dur: 6.4, fov: [52, 40], hand: 0.25, start: () => { works('pond'); m._try(() => ctx.trustee?.park?.(), 'park'); }, on: () => ctx.cameraRig.setRumble(0.05), wait: spoken('keep'), cues: [[0.4, say('keep', 'trustee_notice_2')], [1.4, () => m.sound('trustee_stamp', { volume: 0.7 })]] }),
        // Back along it from over the ice: the sea gate, the Cut behind it, and the white going up from step to step.
        { dur: 8.6, frame: 'mole', cam: [[-20, 13, -30], [-17, 16, -20], [-12, 19, -10]], look: [[0, 8, 40], [0, 26, 130]], fov: [56, 48], ease: 'inOutQuad', hand: 0.2, start: () => { m.biome('mole', 0); m.frostline(0, 0); m.frostline(1, 9); m.sound('freeze_run', { volume: 0.6 }); }, wait: spoken('brine'), cues: [[0.3, say('brine', 'lark_frost_2')]] },
        // The flight: three locks, and one sheet of ice. All the way down.
        { dur: 7.4, frame: 'flight', cam: [[-1, 16, 33], [0, 15.9, 18.6], [0.3, 15.6, 14.2], [0.6, 12.6, 7], [0, 12, -9], [-1, 11.9, -15], [-1.4, 9, -24]], look: (u, t, o) => o.set(lerp(0.4, -0.6, u), lerp(9.4, 3.4, smoothstep(0.15, 0.9, u)), lerp(4, -46, ease.inOutQuad(u))), fov: [60, 78], ease: 'inQuad', hand: 0.5, start: () => { onCut(m, 'flight', { weather: 'frost' }); m.biome('cut', 0); for (const id of ['f2', 'f3']) { m.poundTo('flight', id, 'high', 0.05); m.holdPound('flight', id, true); } m.put('flight', 'cp_flight'); this._frozenFlight(true); }, on: (t, u) => ctx.cameraRig.setRumble(0.05 + 0.25 * u), wait: spoken('slide'), cues: [[0.2, say('slide', 'lark_frost_3')], [3.6, () => m.sound('ice_boom', { volume: 0.6 })]] },
      ]);
      dir.release(0); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); } down(); yield 0.03;
    } finally { this._frozenFlight(false); ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** One looks for a machine in the engine house, and it comes round the kiosk. Ends in the player's eyes, on the near bank, facing it. */
  *trusteeArrives() {
    const { m, ctx, dir } = this, R = ctx.trustee, real = !!R && !R.standin, P = ctx.convoy.get('pond'), eyes = P.markerWorld('trustee_eye'), eye = (o) => o.copy(R?.eyes ?? eyes), mid = (o) => o.copy(R?.center ?? P.markerWorld('trustee_home')); dir.begin(); ctx.weapons.setHidden?.(true); ctx.player.dismount?.();
    try {
      yield* dir.play([
        // The pond, quite still, and round it goes.
        from(ctx, 'pond', 'cam_pond_2', { dur: 4.4, fov: [58, 50], start: () => { if (R?.enter) m._try(() => R.enter({ seconds: 9 }), 'trustee enter'); m.music('none', 1.5); }, on: (t) => ctx.cameraRig.setRumble(0.04 * t) }),
        // From down on the bank, beside the ice: sixty tonnes on four runners.
        { dur: 4.2, frame: 'pond', lookFrame: 'convoy', cam: [[-24.4, 7.7, 21.4], [-24.6, 7.9, 19]], look: (u, t, o) => { mid(o); o.y += 1; }, fov: [62, 46], hand: 0.7, on: () => ctx.cameraRig.setRumble(0.16), cues: [[0.5, () => { if (!real) m.sound('trustee_horn'); }]] },
        // The head: a press, a die, and a purple lamp over it.
        { dur: 4.4, frame: 'pond', lookFrame: 'convoy', cam: [[4.2, 8, 31.6], [3.2, 7.8, 30.8]], look: (u, t, o) => { eye(o); o.y -= lerp(1.6, 0.6, u); }, fov: [50, 34], hand: 0.45, on: () => ctx.cameraRig.setRumble(0.1), cues: [[1.2, () => { ctx.ui.banner?.('THE TRUSTEE', 'Appointed by the court, for the time being', 2.8); m.music('trustee_1', 0.6); m.sound('trustee_stamp'); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('trustee_1', 1); } m.put('pond', 'cp_trustee', 0, 2); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },

  /** About eleven seconds: the press comes down and leaves no mark, the purple goes out, and the pond lets go under it. */
  *trusteeFalls() {
    const { m, ctx, dir } = this, R = ctx.trustee, P = ctx.convoy.get('pond'), eyes = P.markerWorld('trustee_eye'), eye = (o) => o.copy(R?.eyes ?? eyes), mid = (o) => o.copy(R?.center ?? P.markerWorld('trustee_home')); dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        // The press, once more.
        { dur: 3.6, frame: 'pond', lookFrame: 'convoy', cam: [[2.4, 12.6, -22.5], [1.6, 12.2, -21.6]] /* between the kiosks, wherever it has turned its head */, look: (u, t, o) => { eye(o); o.y -= 0.6; }, fov: [38, 27], hand: 0.5, on: () => ctx.cameraRig.setRumble(0.12), cues: [[1.5, () => { if (R?.standin) m.sound('trustee_stamp'); }]] },
        // From over the bank: one crack, from side to side, and down it goes.
        from(ctx, 'pond', 'cam_pond', { dur: 4.6, lookFrame: 'convoy', look: (u, t, o) => { mid(o); o.y -= lerp(0, 1.6, smoothstep(1, 4, t)); }, fov: [58, 50], on: (t) => ctx.cameraRig.setRumble(0.3 * clamp01(1.3 - Math.abs(t - 2) / 2)), cues: [[1.4, () => { if (R && !R.standin) return; /* it takes the pond with it by itself */ m.sound('pond_let_go'); m.sheetTo('pond', 'p1', 'water', 2.4); }]] }),
        // The lamp, going out. Behind it, on the wall, a wheel.
        { dur: 3.2, frame: 'pond', cam: [[9.6, WD + 3.4, -31], [9.2, WD + 3, -32]], look: [[2, WD + 1.6, -38], [0, WD + 1.2, -38.8]], fov: [56, 46], hand: 0.25 },
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('pond', [9.4, WD, -34.4], 60); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** The engines run down, and everything that was held lets go at once: the pond, the sea, the Cut, the skiff. Then the street, at noon. */
  *thaw() {
    const { m, ctx, dir } = this, lines = {}, skiff = this.getSkiff(), M = ctx.convoy.get('mole'); dir.begin(); ctx.weapons.setHidden?.(true); const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done; let noon = false, home = false;
    const sun = () => { if (noon) return; noon = true; m.weather('thaw', 0); }, street = () => { if (home) return; home = true; skiff.visible = false; town(m, { weather: 'thaw', rime: 0.7 }); };
    /** Lark, coming in along the mole: k 0 is over the sea gate, 1 beside the quay. */ const fly = (k, t) => { const e = ease.inOutCubic(clamp01(k)); skiff.visible = true; this.tilt = lerp(-0.7, 0, smoothstep(0.4, 1, k)); skiff.position.set(lerp(-6, -17.4, e), lerp(21, WD + 1.4, e) + Math.sin(t * 1.3) * 0.1, lerp(40, 3, e)); M.toWorld(skiff.position, skiff.position); skiff.rotation.set(lerp(-0.16, 0.02, e), lerp(0.1, -0.5, e), lerp(-0.2, 0.02, e)); skiff.updateMatrixWorld(true); };
    try {
      yield* dir.play([
        // The engine house: two flywheels, and a long time until they stand.
        { dur: 5, frame: 'coldstore', cam: [[0.8, 8.1, -32.8], [-1.8, 7.9, -32.2]], look: [[-16, 7.8, -30.4], [-16, 7.8, -30.6]], fov: [56, 48], hand: 0.35, start: () => m.grade('coldroom', 0), on: (t) => ctx.cameraRig.setRumble(0.2 * clamp01(1 - t / 4.6)) },
        // Outside: every edge drips, and then it runs.
        from(ctx, 'pond', 'cam_pond_2', { dur: 6.4, fov: [60, 52], start: () => { sun(); m.sound('ice_boom', { volume: 0.7 }); }, on: (t) => ctx.cameraRig.setRumble(0.12 * clamp01(1 - Math.abs(t - 2) / 2)), wait: spoken('drip'), cues: [[0.4, say('drip', 'lark_thaw')]] }),
        // The mole, the sea gate, the Cut: the white goes down the hill faster than it came up.
        { dur: 7, frame: 'mole', cam: [[-12, 19, -10], [-17, 17, -18], [-20, 14, -27]], look: [[0, 26, 130], [0, 10, 44]], fov: [48, 56], ease: 'inOutQuad', hand: 0.25, start: () => { m.frostline(0, 6); m._try(() => ctx.convoyArt.sheets?.set?.('mole', 'm1', 'water', { seconds: 2, by: 'script' }), 'dock'); } },
        // And somebody comes for us who was frozen to her mooring this morning.
        { dur: 6, frame: 'mole', lookFrame: 'convoy', cam: [[-4.6, WD + 1.7, 7.6], [-5.4, WD + 1.8, 7]], look: (u, t, o) => { o.copy(skiff.position); o.y += 1.6; }, fov: [64, 50], hand: 0.5, on: (t) => fly(t / 5, t) },
        // The window in the tower. There is nobody in the chair.
        { dur: 6, cam: [[-9, 17, 62], [-8.6, 17.6, 61]], look: [[269, 64, -231], [269, 70, -231]], fov: [26, 20], hand: 0.2, start: street, wait: spoken('stood'), cues: [[0.4, say('stood', 'office_thaw')]] },
      ]);
      dir.release(0); sun(); if (dir.skipped) m.dialogue.clear(); street(); yield 0.03;
    } finally { skiff.visible = false; ctx.weapons.setHidden?.(true); dir.finish(); }
  },

  // ── Ending ── As it was, at noon, two days and some after the tail of the Meridian. Everything drips, the shutters are up, and the last thing one sees is a table, and the pot pours.
  *ending() {
    const { m, ctx, dir } = this, lines = {}, street = () => { if (ctx.convoy.train !== 4 || ctx.environment.weather !== 'thaw') town(m, { weather: 'thaw', rime: 0.7 }); }, wreck = () => m._try(() => ctx.paymaster?.wreck?.(), 'wreck'); dir.begin(); ctx.weapons.setHidden?.(true); this.getSkiff().visible = false;
    try {
      yield* dir.play([
        // Back the way we came: over the wall of the town to the yard, and to a train on the horizon that ought not to be there.
        { dur: 8.4, cam: [[-9, 17, 62], [-8, 21, 70]], look: [[4, 12, 240], [6, 13, 500]], fov: [46, 34], hand: 0.25, start: () => { street(); wreck(); m.rime(0, 24); this._drips(true); }, wait: () => !lines.end?.done, cues: [[0.8, () => { lines.end = m.say('lark_end'); }]] },
        // The whole town at noon, and an announcement that nobody has switched off.
        { dur: 8.4, cam: [[-16, 22, 118], [-20, 34, 150]], look: [[27, 14, 4], [44, 19, -53]] /* Head Office on the right, all of it */, fov: [50, 42], hand: 0.2, cues: [[1.4, () => { lines.all = m.say('pa_terminus'); }]] },
        // Behind the works: the top pound, and it is water.
        { dur: 5.6, cam: [[-57.5, 5.2, -53.2], [-58.6, 5, -53.5]], look: [[-92, 0, -62.5], [-92, 0, -62.5]], fov: [60, 56], hand: 0.2 },
        // The street with its shutters up. Water off every edge.
        { dur: 6, frame: 'halt', cam: [[1.75, 1.66, 7.8], [1.6, 1.8, 5.8]], look: [[4.2, 1.6, 17], [3.6, 1.8, 17]], fov: [46, 50], hand: 0.25, wait: () => !lines.all?.done },
        // The table. We kept your place.
        { dur: 9.4, frame: 'halt', cam: [[-5.7, 1.95, 26.4], [-5.2, 1.76, 25.8]], look: [[-4.9, 1.2, 23.4], [-4.9, 1.1, 23.2]], fov: [54, 49], hand: 0.3, dof: { focus: [1.62, 1.36], aperture: 0.5 }, start: () => m.rime(0, 0.1), wait: () => !lines.last?.done, cues: [[0.5, () => { lines.last = m.say('lark_win9_2', { priority: 'key' }); }]] },
      ]);
      street(); if (dir.skipped) m.dialogue.clear();
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
};
