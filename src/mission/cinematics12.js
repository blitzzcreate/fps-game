// The cutscenes of part twelve, added to Cinematics: the second campaign begins in the first and ends in the last. All of it at sea (train 12, biome 'sea'): the empty mooring lies 118 m astern of the ship and is filmed away from her, the ship herself from far off with a long lens. World frame unless a shot has a `frame`; the calm sea is LODESTAR.sea.
// Lark's skiff is here twice: as the platform one stands on (ctx.convoy.skiff, with her on it) wherever the camera is on board, and as the model of part one (getSkiff) wherever she flies past. What is on board for the occasion (a compass, breakfast) and the bar buoy are built below, on first use.
import { Box3, BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { clamp01, ease, lerp, smoothstep } from '../core/math.js';
import { mergeStatic } from '../core/geometry.js';
import { boxUV, ensureWearAttributes, getMaterial } from '../render/materials.js';
import { LD, LODESTAR } from '../world/layout.js';
import { onShip } from './sections/lodestar.js';

const TITLE = ['THE LODESTAR', 'Part twelve. No cure, no pay'], SEA = LODESTAR.sea, /** Where the buoy belongs. (environment/sea.js puts what is left of its mooring there.) */ MOOR = new Vector3(-54, SEA, -2178), /** And where it floats when it is back: beside the drum, not on it. */ BACK = new Vector3(-52.1, SEA, -2179.4), /** The middle of the skiff's deck while she waits there. */ BESIDE = [-47.6, SEA + 1.45, -2181], /** Her decks, for the table and the compass. */ TABLE = [-0.3, 0, 1.6], COMPASS = [-0.95, 0, -0.2];
/** How far round the needle stands when it points at the ship instead of north, radians. */ const LIES = 2.35;
/** A shot from a camera marker: it stands there and drifts a little towards what it looks at. */
const from = (ctx, id, name, o = {}) => { const k = ctx.convoy.get(id).marker(name), a = k.pos, b = new Vector3(...k.look), d = b.clone().sub(a).setY(0).normalize().multiplyScalar(o.drift ?? 0.9); return { frame: id, cam: [a.toArray(), a.clone().add(d).toArray()], look: k.look, fov: [60, 54], hand: 0.35, ...o }; };

// ── things to look at
const piece = (g, mat, geo, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = geo.index ? geo.toNonIndexed() : geo; boxUV(q); ensureWearAttributes(q); const m = new Mesh(q, typeof mat === 'string' ? getMaterial(mat) : mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const _c = new Vector3(), /** Plain colours, for what is looked at from a hand's width. */ flat = (color, rough = 0.5, metal = 0) => { const k = `${color} ${rough} ${metal}`; return (FLAT[k] ??= new MeshStandardMaterial({ name: `cine_${color.toString(16)}`, color, roughness: rough, metalness: metal })); }, FLAT = {}, CARD = 0xd9d0b8, INK = 0x15171a, RED = 0xb3200f, STEEL = 0xb9bcc0, YOLK = 0xe08a0a, WHITE = 0xf0ece0;
const cyl = (a, b, h, n = 20) => new CylinderGeometry(a, b, h, n), box = (w, h, d) => new BoxGeometry(w, h, d);
/** The bar buoy, the very one that is tied down on the after deck (node static_4* of lodestar_afterdeck.glb), or a red can with a cone on it. Origin on the water line, `DRAWS` metres over its foot. */
const DRAWS = 0.8;
function buildBuoy(ctx) {
  const g = new Group(), P = ctx.convoy.get('afterdeck'), own = []; g.name = 'bar_buoy'; P.object3D.updateWorldMatrix(true, true); P.object3D.traverse((o) => { if (!o.isMesh) return; for (let n = o; n && n !== P.object3D; n = n.parent) if (/^static_4\d/.test(n.name)) return void own.push(o); });
  if (own.length) { const inv = P.object3D.matrixWorld.clone().invert(), box_ = new Box3(); for (const o of own) { const m = new Mesh(o.geometry, o.material); m.matrix.multiplyMatrices(inv, o.matrixWorld); m.matrix.decompose(m.position, m.quaternion, m.scale); m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(true); box_.expandByObject(m); g.add(m); } const c = box_.getCenter(new Vector3()); for (const m of g.children) m.position.sub(_c.set(c.x, box_.min.y + DRAWS, c.z)); return g; }
  piece(g, 'M_paint_red', cyl(1.6, 1.6, 1.3, 28), 0, -0.1, 0); piece(g, 'M_paint_white', cyl(0.45, 1.3, 1.7, 28), 0, 1.4, 0); piece(g, 'M_brass', cyl(0.1, 0.26, 0.36, 18), 0, 2.5, 0); mergeStatic(g); return g;
}
/** Lark's compass on a box: a brass bowl, a card and a needle a hand long, red at the end that ought to be north. `needle` turns; 0 is north, which out here is astern of nothing in particular (-z). */
function buildCompass() {
  const g = new Group(), needle = new Group(); g.name = 'larks_compass'; piece(g, 'M_paint_teal', box(0.56, 0.62, 0.5), 0, 0.31, 0); piece(g, 'M_steel_dark', box(0.6, 0.04, 0.54), 0, 0.64, 0); piece(g, 'M_brass', cyl(0.2, 0.15, 0.12, 32), 0, 0.72, 0); piece(g, 'M_brass', new TorusGeometry(0.2, 0.014, 8, 40), 0, 0.782, 0, Math.PI / 2); piece(g, flat(CARD, 0.75), cyl(0.182, 0.182, 0.006, 36), 0, 0.782, 0);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, long = i % 4 ? (i % 2 ? 0.016 : 0.026) : 0.042; piece(g, flat(INK, 0.7), box(i % 4 ? 0.003 : 0.007, 0.002, long), -Math.sin(a) * (0.172 - long / 2), 0.7865, -Math.cos(a) * (0.172 - long / 2), 0, a, 0); } /* and an arrow head for north */ piece(g, flat(INK, 0.7), cyl(0, 0.016, 0.03, 3), 0, 0.7865, -0.112, -Math.PI / 2, 0, 0);
  needle.position.set(0, 0.797, 0); piece(needle, flat(RED, 0.4), cyl(0.0005, 0.017, 0.15, 4), 0, 0, -0.07, -Math.PI / 2); piece(needle, flat(STEEL, 0.3, 0.6), cyl(0.0005, 0.017, 0.15, 4), 0, 0, 0.07, Math.PI / 2); piece(needle, 'M_brass', cyl(0.012, 0.014, 0.014, 14), 0, 0.004, 0); g.add(needle); mergeStatic(g, { skip: (o) => o.parent === needle }); g.userData.needle = needle; return g;
}
/** Breakfast: a hatch board on a crate, one pan with two eggs, two plates, two mugs, two forks, and something to sit on. */
function buildTable() {
  const g = new Group(); g.name = 'skiff_breakfast'; piece(g, 'M_paint_dark', box(0.6, 0.56, 0.46), 0, 0.28, 0); piece(g, 'M_paint_orange', box(1.24, 0.05, 0.74), 0, 0.585, 0); piece(g, 'M_paint_teal', box(0.46, 0.4, 0.42), 0.1, 0.2, 0.82); piece(g, 'M_paint_yellow', box(0.42, 0.4, 0.42), -0.95, 0.2, -0.1); const y = 0.61;
  piece(g, 'M_steel_dark', cyl(0.17, 0.14, 0.05, 28), 0, y + 0.025, -0.06); piece(g, 'M_steel_dark', box(0.035, 0.022, 0.26), 0.17, y + 0.05, -0.24, 0.05, -0.75, 0); piece(g, flat(0x1b1b1c, 0.4, 0.5), cyl(0.155, 0.155, 0.004, 28), 0, y + 0.052, -0.06);
  for (const [x, z, r] of [[-0.05, -0.09, 0.075], [0.06, -0.03, 0.07]]) { piece(g, flat(WHITE, 0.35), cyl(r, r + 0.008, 0.01, 18), x, y + 0.058, z); piece(g, flat(YOLK, 0.25), new SphereGeometry(0.026, 14, 8), x + 0.008, y + 0.062, z - 0.006); }
  for (const [x, z, a] of [[0.12, 0.22, 0], [-0.42, -0.04, Math.PI / 2]]) { const s = Math.sin(a), c = Math.cos(a), put = (u, v) => [x + u * c + v * s, z - u * s + v * c]; piece(g, flat(CARD, 0.3), cyl(0.12, 0.085, 0.016, 28), x, y + 0.01, z); const [fx, fz] = put(0.18, 0); piece(g, flat(STEEL, 0.25, 0.9), box(0.012, 0.005, 0.12), fx, y + 0.006, fz + (a ? 0 : 0.03), 0, a, 0); for (const t of [-0.009, 0, 0.009]) { const [tx, tz] = put(0.18 + t, a ? -0.08 : -0.06); piece(g, flat(STEEL, 0.25, 0.9), box(0.003, 0.004, 0.05), tx, y + 0.006, tz, 0, a, 0); } const [mx, mz] = put(-0.19, -0.06); piece(g, flat(0x24466e, 0.35), cyl(0.042, 0.038, 0.09, 18), mx, y + 0.045, mz); piece(g, 'M_dark', cyl(0.036, 0.036, 0.002, 18), mx, y + 0.086, mz); piece(g, flat(0x24466e, 0.35), new TorusGeometry(0.026, 0.006, 6, 12), mx + 0.05, y + 0.048, mz); }
  mergeStatic(g); return g;
}
const LIB = { buoy: buildBuoy, compass: buildCompass, table: buildTable };

export const partTwelveScenes = {
  /** One of the things above, on a parent (the scene, or a platform's object). Nothing in a test without a screen. */
  _thing(name, parent, at) { if (this.ctx.headless) return null; const T = (this.things ??= {}), g = (T[name] ??= LIB[name](this.ctx)); if (g.parent !== parent) parent.add(g); g.position.set(...(at.isVector3 ? at.toArray() : at)); g.rotation.set(0, 0, 0); g.visible = true; g.updateMatrixWorld(true); return g; },
  /** How much of the ship's roll the sea has (render/sea.js turns it about her): none for a camera that is out there itself, or it would go up and down by metres round a skiff that does not. */ _sway(v) { const S = this.ctx.render?.sea; if (S) S.sway = v; },
  /** All of it away, the skiff as well. */
  _clearSea() { this._sway(1); for (const g of Object.values(this.things ?? {})) g.visible = false; if (this.line) this.line.visible = false; if (this.skiff) this.skiff.visible = false; if (this.ctx.convoy.train === 12 && this.ctx.convoy.skiff?.state !== 'catching') this.ctx.convoy.skiff?.hide?.(); },
  /** The bar buoy set down on a deck, at a marker. */
  buoyAt(platform, marker) { this.m._try(() => this.ctx.convoyArt.harbourBuoy?.(false), 'buoy'); const P = this.ctx.convoy.get(platform), p = P.marker(marker).pos; const g = this._thing('buoy', P.object3D, [p.x, p.y + DRAWS, p.z]); if (g) g.rotation.y = 0.5; return g; },
  /** World height of the water at a place. */ _water(x, z) { return this.ctx.render?.sea?.heightAt?.(x, z) ?? SEA; },
  /** The buoy afloat: up and down with the swell. k: how much of it is in the water. */
  _float(t, k = 1, y = 0) { const g = this.things?.buoy; if (!g) return; g.position.set(BACK.x, lerp(SEA + y, this._water(BACK.x, BACK.z) - 0.05, k), BACK.z); const a = Math.sin(t * 1.15), b = Math.sin(t * 0.83 + 1); g.rotation.set(a * 0.1 * k + 0.02 * b, 0.3, b * 0.09 * k); },
  /** The needle: where it points, 0 north and 1 at the ship. */ _needle(k, t = 0, shake = 0.04) { const n = this.things?.compass?.userData.needle; if (n) n.rotation.y = LIES * k + Math.sin(t * 5.3) * shake + Math.sin(t * 2.1 + 1) * shake * 1.4; },
  /** Lark on station at the mooring, her deck under the camera. */ _lieOff(at = BESIDE) { this._sway(0); this.ctx.convoy.skiff.put(at); return this.ctx.convoy.skiff.platform.object3D; },
  /** The model of her flying: a line between two places (world, the middle of her keel), k 0..1, and which way she looks. */ _wing(a, b, k, t, yaw = 0) { const s = this.getSkiff(), e = ease.inOutCubic(clamp01(k)); s.visible = true; this.tilt = lerp(-0.7, 0, smoothstep(0.4, 1, k)); s.position.set(lerp(a[0], b[0], e), lerp(a[1], b[1], e) + Math.sin(t * 1.3) * 0.08, lerp(a[2], b[2], e)); s.rotation.set(lerp(-0.14, 0.01, e), yaw, Math.sin(t * 0.9) * 0.02); s.updateMatrixWorld(true); return s; },

  /** The bridge from nowhere: a contract one line long, a mooring with nothing on it, a voice, and a ship that Lark had on the chart as a rock. About a minute; ends in the player's own eyes, on her stern. */
  *buoy() {
    const { m, ctx, dir } = this, lines = {}; let out = false; dir.begin(); m.music('adrift', 1); ctx.weapons.setHidden?.(true); const say = (k, id, o) => () => { lines[k] = m.say(id, { priority: 'key', ...o }); }, spoken = (k) => () => !lines[k]?.done, S = (o) => ({ frame: 'skiff', hand: 0.3, ...o });
    const stage = () => { onShip(m, 'afterdeck'); m.biome('sea', 0); m._try(() => ctx.lift?.park?.(), 'park'); m.put('afterdeck', 'afterdeck_start'); }; stage();
    /** What the player sees when it is over. */ const down = () => { if (out) return; out = true; this._clearSea(); stage(); };
    try {
      yield* dir.play([
        // A drum, a shackle, and a cut link. Behind it the coast, as a line.
        { dur: 9, cam: [[MOOR.x - 3.6, SEA + 1.5, MOOR.z - 7.4], [MOOR.x - 2.8, SEA + 1.35, MOOR.z - 5.6]], look: [[MOOR.x, SEA + 0.7, MOOR.z], [MOOR.x + 0.1, SEA + 0.6, MOOR.z]], fov: [48, 40], hand: 0.5, start: () => this._sway(0), wait: spoken('contract'), cues: [[1.2, say('contract', 'lark_buoy_1')], [0.8, () => ctx.ui.caption?.('THE BAR', 'Nine miles short of nothing. Early', 3.4)]] },
        // On board: the compass, and what it thinks.
        S({ dur: 7.5, cam: [[COMPASS[0] + 0.62, 1.5, COMPASS[2] + 0.74], [COMPASS[0] + 0.4, 1.3, COMPASS[2] + 0.5]], look: [COMPASS[0], 0.76, COMPASS[2]], fov: [42, 32], start: () => { this._thing('compass', this._lieOff(), COMPASS); }, on: (t) => this._needle(lerp(0.1, 1, smoothstep(2.6, 5.2, t)) + 0.05 * Math.sin(t * 3) * smoothstep(5, 3, t), t, 0.06), dof: { focus: [1.1, 0.8], aperture: 0.5 }, wait: spoken('north'), cues: [[0.3, say('north', 'lark_buoy_2')], [2.7, () => m.sound('compass_swing')]] }),
        // Past her shoulder, over the water. There is nothing there, and it is in a very good mood.
        S({ dur: 8, cam: [[1.62, 2.5, 4.4], [1.5, 2.35, 3.7]], look: [[-9, 1.6, -5], [-12, 1.8, -5]], fov: [60, 52], hand: 0.45, start: () => this._lieOff(), wait: spoken('hail'), cues: [[0.5, () => m.sound('lift_horn', { volume: 0.5 })], [1.6, say('hail', 'lift_hail')]] }),
        // Then something is: a rock, with a gantry on it.
        { dur: 10, cam: [[-330, SEA + 5.5, -2060], [-318, SEA + 7.5, -2080]], look: [[0, 9, -2424], [0, 8, -2424]], fov: [30, 21], hand: 0.18, start: () => { this._clearSea(); this._sway(0); }, wait: spoken('charter'), cues: [[0.4, say('charter', 'office_buoy')], [1.2, () => ctx.ui.banner?.(...TITLE, 4.2)]] },
        // Her after deck, and what is tied down on it.
        from(ctx, 'afterdeck', 'cam_buoy', { dur: 6.5, start: () => this._sway(1), fov: [56, 46], hand: 0.25, wait: spoken('earlier'), cues: [[0.4, say('earlier', 'lift_hail_2')]] }),
        // Up along her: the hatch with the lid off, the tank, the gantry at the other end, and nobody anywhere.
        { dur: 12, cam: [[-44, 17, -2262], [-46, 21, -2330], [-40, 25, -2392]], look: [[-2, 2, -2340], [0, 5, -2420], [0, 9, -2500]], fov: [56, 50], ease: 'inOutQuad', hand: 0.3, wait: spoken('nobody'), cues: [[0.4, say('nobody', 'lark_buoy_3')]] },
        // The bow. It hangs there, and it is what is speaking.
        from(ctx, 'magnethouse', 'cam_magnethouse_2', { dur: 5.4, fov: [58, 46], hand: 0.2, start: () => { m.put('magnethouse', 'cp_magnethouse'); m._try(() => ctx.lift?.park?.(), 'park'); }, on: () => ctx.cameraRig.setRumble(0.04) }),
        // Round the stern, and no further than that.
        { dur: 8, cam: [[15, 5.4, -2286], [13, 4.8, -2290]], look: (u, t, o) => o.copy(this.getSkiff().position).setY(this.getSkiff().position.y + 1.6), fov: [56, 48], hand: 0.5, start: () => { m.put('afterdeck', 'afterdeck_start'); this._wing([-52, 7, -2196], [-1.5, 1.9, -2290.4], 0, 0, -1.2); }, on: (t) => { this._wing([-52, 7, -2196], [-1.5, 1.9, -2290.4], t / 6.6, t, lerp(-1.1, 0.05, smoothstep(2.5, 6.2, t))); ctx.cameraRig.setRumble(0.12 * smoothstep(3, 6, t)); }, wait: spoken('drop'), cues: [[0.4, say('drop', 'lark_buoy_4')]] },
        // Off her deck, over the bulwark, and on teak.
        { dur: 2.6, cam: [[-0.6, 4.7, -2292.4], [-0.3, 4.4, -2295.4], [0, LD + 1.66, -2298.4]], look: [[-1, 1, -2312], [0, 1.4, -2318], [0, LD + 1.6, -2320]], fov: [64, 72], ease: 'inQuad', hand: 0.6 },
      ]);
      dir.release(0); if (dir.skipped) { m.dialogue.clear(); ctx.ui.banner?.(...TITLE, 2.6); m.music('lodestar_explore', 2); } else m.sound('step_teak'); down(); yield 0.03;
    } finally { this._clearSea(); ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  /** From the stage: a clear deck, a gantry, and something with half a steamer round it that is delighted to see one. Ends in the player's eyes, at the rail, facing it. */
  *liftArrives() {
    const { m, ctx, dir } = this, B = ctx.lift, real = !!B && !B.standin, P = ctx.convoy.get('magnethouse'), eyes = P.markerWorld('lift_eye'), eye = (o) => o.copy(B?.eyes ?? eyes), mid = (o) => o.copy(B?.center ?? P.markerWorld('lift_home')); dir.begin(); ctx.weapons.setHidden?.(true); ctx.player.dismount?.(); m.put('magnethouse', 'cp_magnethouse');
    try {
      yield* dir.play([
        // The foredeck from the door of the tower.
        from(ctx, 'magnethouse', 'cam_magnethouse', { dur: 4, fov: [66, 58], start: () => { if (B?.enter) m._try(() => B.enter({ seconds: 8 }), 'lift enter'); m.music('none', 1.5); }, on: (t) => ctx.cameraRig.setRumble(0.03 * t) }),
        // From down there: five metres of yellow pot, and it comes along its rail.
        from(ctx, 'magnethouse', 'cam_magnethouse_2', { dur: 4.2, lookFrame: 'convoy', look: (u, t, o) => { mid(o); o.y += 0.4; }, fov: [62, 48], hand: 0.7, on: () => ctx.cameraRig.setRumble(0.16), cues: [[0.4, () => { if (!real) m.sound('lift_horn'); }]] }),
        // The cab. It has one lamp and no window.
        { dur: 4, frame: 'magnethouse', lookFrame: 'convoy', cam: [[-3.4, LD + 16.4, 26.6], [-2.6, LD + 16.2, 25.6]], look: (u, t, o) => { eye(o); o.y -= lerp(1.4, 0.2, u); }, fov: [54, 36], hand: 0.4, on: () => ctx.cameraRig.setRumble(0.07), cues: [[0.9, () => { ctx.ui.banner?.('THE LIFT', 'Everything recovered', 2.8); m.music('lift_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('lift_1', 1); } m.put('magnethouse', 'cp_magnethouse', 0, -16); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  },
  /** The rest of the steamer goes over the side, and it finds its legs. Three seconds, in the middle of the fight. */
  *liftLands() { const { ctx } = this, B = ctx.lift, P = ctx.convoy.get('magnethouse'); yield* this.glance([from(ctx, 'magnethouse', 'cam_lift', { dur: 3.2, lookFrame: 'convoy', look: (u, t, o) => { o.copy(B?.center ?? P.markerWorld('lift_home')); o.y -= 0.6 * u; }, fov: [66, 54], hand: 0.8, on: (t) => ctx.cameraRig.setRumble(0.4 * clamp01(1.4 - t / 2)) })]); },
  /** Everything on the deck goes to it at once. */
  *liftHolds() { const { ctx } = this, B = ctx.lift, P = ctx.convoy.get('magnethouse'); yield* this.glance([from(ctx, 'magnethouse', 'cam_magnethouse_2', { dur: 3, lookFrame: 'convoy', look: (u, t, o) => { o.copy(B?.center ?? P.markerWorld('lift_home')); o.y += 0.4; }, fov: [66, 54], hand: 0.8, on: () => ctx.cameraRig.setRumble(0.3) })]); },

  /** About ten seconds. Somebody tells it that the job is done, and it lets go: everything in a neat row, itself last. Ends beside its bed. */
  *liftLetsGo(at = [7.6, LD, -21]) {
    const { m, ctx, dir } = this, B = ctx.lift, P = ctx.convoy.get('magnethouse'), mid = (o) => o.copy(B?.center ?? P.markerWorld('lift_home')), lines = {}, say = (k, id) => () => { lines[k] = m.say(id, { priority: 'key', beat: null }); }, spoken = (k) => () => !lines[k]?.done; dir.begin(); ctx.weapons.setHidden?.(true);
    try {
      yield* dir.play([
        // It stands there with both arms full, so to speak.
        from(ctx, 'magnethouse', 'cam_lift', { dur: 4.4, lookFrame: 'convoy', look: (u, t, o) => { mid(o); o.y += 0.8; }, fov: [60, 50], hand: 0.4, on: (t) => ctx.cameraRig.setRumble(0.2 * clamp01(1 - t / 4)), wait: spoken('done'), cues: [[0.5, say('done', 'lark_lift_letgo')]] }),
        // Down on its bed, beside an anchor that somebody will want back.
        from(ctx, 'magnethouse', 'cam_bed', { dur: 6, lookFrame: 'convoy', look: (u, t, o) => { mid(o); o.y += lerp(0.4, 1.2, u); }, fov: [60, 44], hand: 0.25, wait: spoken('row'), cues: [[0.6, say('row', 'lift_die')]] }),
      ]);
      if (dir.skipped) m.dialogue.clear(); m.put('magnethouse', at, 160); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  },

  // ── Ending of the second campaign ── The buoy goes back, the bell rings, the needle comes round to north and stays there, and breakfast is on the skiff.
  *letgo() {
    const { m, ctx, dir } = this, lines = {}, say = (k, id) => () => { lines[k] = m.say(id, { priority: 'key' }); }, spoken = (k) => () => !lines[k]?.done, S = (o) => ({ frame: 'skiff', hand: 0.18, ...o }), scene = ctx.scene; dir.begin(); ctx.weapons.setHidden?.(true);
    /** She holds still over the place with it on a line, and lets it down. h: metres from the water to it. */ const lower = (t) => { const h = 4.6 * (1 - ease.inOutCubic(clamp01(t / 5))), k = smoothstep(4.4, 5.6, t); this._wing([BACK.x, SEA + 11, BACK.z], [BACK.x, SEA + 11, BACK.z], 1, t, 0.6); this._float(t, k, h); this._rope(BACK, SEA + 11.6, SEA + h + 2.7, t < 6.4); };
    const lie = () => { this._clearSea(); const P = this._lieOff(); this._thing('buoy', scene, BACK); this._thing('compass', P, COMPASS); this._thing('table', P, TABLE); };
    try {
      const shots = [
        // Back where it belongs. It takes the water, and leans, and then one hears it.
        { dur: 8.5, cam: [[MOOR.x - 7, SEA + 1.6, MOOR.z - 9.5], [MOOR.x - 5.6, SEA + 1.4, MOOR.z - 7.8]], look: (u, t, o) => o.set(BACK.x, SEA + lerp(4, 1.7, smoothstep(0.5, 5, t)), BACK.z), fov: [54, 44], hand: 0.4, start: () => { m._try(() => ctx.lift?.wreck?.(), 'wreck'); this._sway(0); this._thing('buoy', scene, BACK); lower(0); }, on: lower, wait: spoken('bell'), cues: [[5, () => m.sound('buoy_bell', { pos: BACK })], [5.8, say('bell', 'lark_buoy_bell')], [7.6, () => m.sound('buoy_bell', { pos: BACK })]] },
        // The bow of the ship. One lamp, left on.
        from(ctx, 'magnethouse', 'cam_bed', { dur: 7.5, fov: [54, 40], hand: 0.12, start: () => this._clearSea(), wait: spoken('paid'), cues: [[0.8, say('paid', 'office_letgo')]] }),
        // On board. The needle has made up its mind.
        S({ dur: 7.5, cam: [[COMPASS[0] + 0.5, 1.42, COMPASS[2] + 0.66], [COMPASS[0] + 0.34, 1.24, COMPASS[2] + 0.46]], look: [COMPASS[0], 0.76, COMPASS[2]], fov: [40, 32], start: lie, on: (t) => { const k = Math.max(0, t - 1); this._needle(Math.exp(-k * 0.8) * Math.cos(k * 2.6), t, 0.03 * Math.exp(-k)); this._float(t); }, dof: { focus: [1, 0.76], aperture: 0.5 }, wait: spoken('north'), cues: [[0.9, () => m.sound('compass_swing')], [3, say('north', 'lark_compass')]] }),
        // Two eggs, one pan, and the view.
        S({ dur: 9, cam: [[1.45, 1.9, 2.35], [1.3, 1.84, 2.25]], look: [[-0.5, 0.72, 1.62], [-1.2, 0.84, 1.66]], fov: [62, 56], on: (t) => this._float(t), start: lie, dof: { focus: [2, 3.4], aperture: [0.25, 0.12] }, wait: spoken('eggs'), cues: [[0.5, say('eggs', 'lark_win12_2')], [3.4, () => m.sound('buoy_bell', { pos: BACK, volume: 0.7 })]] }),
        // And back, and up: a skiff, a buoy, and a good deal of sea.
        { dur: 15, cam: [[-48.6, SEA + 2.7, -2168.5], [-46, SEA + 4.4, -2158], [-37, SEA + 9.5, -2130]], look: [[-50, SEA + 1.9, -2180.6], [-49.6, SEA + 2.2, -2182], [-42, SEA + 3.4, -2200]], fov: [46, 42], ease: 'inOutQuad', hand: 0.1, on: (t) => this._float(t), start: lie, cues: [[4, () => m.sound('buoy_bell', { pos: BACK })], [10.5, () => m.sound('buoy_bell', { pos: BACK })]] },
      ]; yield* dir.play(shots);
      if (dir.skipped) { /* the report stands before the last picture, whichever was on */ m.dialogue.clear(); dir.cut(shots.at(-1)); yield 0.05; }
    } finally { ctx.ui.letterbox?.(false); ctx.ui.skippable?.(false); }
  },
  /** The line that it hangs on. */ _rope(at, y1, y0, on) { if (this.ctx.headless) return; if (!this.line) { const g = new Group(); piece(g, 'M_steel_dark', cyl(0.025, 0.025, 1, 6), 0, 0.5, 0); this.line = g; this.ctx.scene.add(g); } this.line.visible = on; this.line.position.set(at.x, y0, at.z); this.line.scale.y = Math.max(0.01, y1 - y0); },
};
