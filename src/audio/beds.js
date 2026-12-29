// The sound of being on a moving machine: engine, tracks, wind, outriders alongside, storm, and the odd groan from the frame.
import { Vector3 } from 'three';
import { clamp, clamp01, damp, lerp, smoothstep } from '../core/math.js';
import { CONFIG } from '../core/config.js';

const _l = new Vector3(), _d = new Vector3(), _w = new Vector3();
const RAYS = []; for (let i = 0; i < 8; i++) RAYS.push(new Vector3(Math.sin((i * Math.PI) / 4), 0.06, Math.cos((i * Math.PI) / 4)).normalize()); RAYS.push(new Vector3(0, 1, 0), new Vector3(0.35, 0.93, 0.1).normalize());
/** Small machines at their place in layout.js: [platform, collider, sound, volume, rate]. Out of earshot they cost nothing. */
const SPOTS = [['tail', 'generator_1', 'generator_loop', 1, 1], ['tail', 'cont_1', 'rattle_loop', 1, 1], ['tail', 'cont_6', 'rattle_loop', 0.9, 0.9], ['refinery', 'pump_1', 'pump_loop', 1, 1], ['refinery', 'pump_2', 'pump_loop', 0.9, 1.13], ['refinery', 'pump_3', 'pump_loop', 1, 0.88], ['crane', 'cont_k1', 'rattle_loop', 1, 1.08], ['gundeck', 'capacitor_1', 'hum_loop', 1, 1], ['gundeck', 'capacitor_2', 'hum_loop', 1, 1.004], ['gundeck', 'hut', 'hum_loop', 0.7, 0.5],
  ['slagcar', 'kiln_1', 'fire_loop', 1, 0.72], ['slagcar', 'kiln_2', 'fire_loop', 1, 0.66], ['foundry', 'kiln_f1', 'fire_loop', 1.1, 0.7]];
/** The troughs of a car as platform-local rectangles. */
function troughs(ctx, P) {
  let list = null; try { list = ctx.convoyArt?.slag?.zones?.(P.id); } catch { /* the art may not be there yet */ } const out = [], put = (c, h, i) => { if ([c?.x, c?.y, c?.z, h?.x, h?.z].every(Number.isFinite)) out.push({ x0: c.x - h.x, x1: c.x + h.x, y: c.y + (h.y ?? 0), z0: c.z - h.z, z1: c.z + h.z, rate: 0.9 + 0.09 * (i % 4), v: clamp(0.8 + h.x * h.z * 0.02, 0.8, 1.25), h: null }); };
  if (Array.isArray(list)) list.forEach((z, i) => put(z.center ?? z.collider?.center, z.half ?? z.collider?.half, i)); if (out.length) for (const s of out) s.art = true; else P.colliders.filter((c) => c.kind === 'slag').forEach((c, i) => put(c.center, c.half, i)); return out;
}
export class Beds {
  constructor(ctx, eng) { this.ctx = ctx; this.eng = eng; this.loops = {}; this.lv = {}; this.near = new Float32Array(RAYS.length).fill(20); this.ray = 0; this.edge = 0; this.air = 0; this.nextGroan = 6; this.riders = new Map(); this.enclosed = 0; this.trench = 0; this.fall = 0; /** 0 on the salt, 1 on the Char */ this.char = 0; this.nextEmber = 1; this.pools = []; /** 1 where the ground stands still (the Terminus): the machine falls silent and the yard is heard */ this.still = 0; this.shed = 0; this.nextShunt = 14; }
  _bed(name, vol, { rate, low, tc = 0.25 } = {}) {
    let h = this.loops[name]; if (!h || h.state === 'done') { if (vol < 0.004) return; h = this.loops[name] = this.eng.play(name, { loop: true, volume: 0, fade: 0.05, bus: 'ambience' }); if (!h.set) return; } h.set({ volume: vol, rate, low }, tc);
  }
  /** How boxed in the listener is, one or two rays a tick. */
  _surroundings() {
    const { ctx, eng } = this, n = RAYS.length; for (let k = 0; k < 2; k++) { const i = (this.ray = (this.ray + 1) % n), h = ctx.physics.raycast(eng.earPos, RAYS[i], 16, { salt: false, solidOnly: true }); this.near[i] = h ? h.distance : 16; }
    let e = 0; for (let i = 0; i < 8; i++) e += clamp01(1 - this.near[i] / 9); const up = Math.max(clamp01(1 - this.near[8] / 8), clamp01(1 - this.near[9] / 8)); this.roof = clamp01(1 - this.near[8] / 8) * clamp01(1 - this.near[9] / 8); return clamp01(e / 8 * 1.5 + up * 0.35);
  }
  update(dt, realDt) {
    this.dt = dt; const { ctx, eng } = this, st = ctx.game.state; if (st === 'loading' || !eng.live) return; const cam = eng.earPos, C = ctx.convoy, body = ctx.player?.body, k = clamp(C.speed / CONFIG.speed, 0, 1.3), cine = ctx.cameraRig.overridden;
    const P = body?.platform && !cine ? body.platform : null, V = P ? C.vehicle(P.id) : null, onRider = V && !V.isCar; const inPlay = st === 'playing' || st === 'dead' || st === 'paused' || st === 'choosing' || st === 'victory';
    // Distance to the edge of whatever is underfoot
    let edge = 0; if (P) { P.toLocal(cam, _l); edge = smoothstep(2.6, 0.5, Math.min(P.size[0] / 2 - Math.abs(_l.x), P.size[2] / 2 - Math.abs(_l.z))); } else edge = 1; this.edge = damp(this.edge, edge, 4, realDt);
    const flying = body && !body.grounded && !ctx.player.mounted && !cine; this.air = damp(this.air, flying ? clamp01(body.airTime * 1.8) : 0, flying ? 6 : 5, realDt); const sp = body && !cine ? Math.hypot(body.vel.x, body.vel.z) : 0;
    if ((this.tick = (this.tick ?? 0) + 1) % 2 === 0) { const e = this._surroundings(); this.enclosed = damp(this.enclosed, e, 3, realDt * 2); const tr = P?.id === 'gundeck' && cam.y < 7.9 && Math.abs(_l.x - 2.7) < 1.2 ? 1 : 0; this.trench = damp(this.trench, tr, 6, realDt * 2); if (C.train === 4) this._places(P, realDt * 2); else if (C.train === 5) this._halls(cam); else if (C.train === 6) this._galleries(cam, realDt * 2); else if (C.train === 7) this._aloft(cam, realDt * 2); else if (C.train === 8) this._cut(cam, realDt * 2); else eng.surround(1 - 0.55 * this.enclosed, smoothstep(0.15, 0.75, this.enclosed) * (1 - this.trench), this.trench); }
    // The yard: no engine, no tracks, no wind of our own making. The cut hides the change, so it is quick
    this.still = damp(this.still, C.still ? 1 : 0, 3, realDt); if (C.still && this.still > 0.99) this.still = 1; const run = 1 - this.still; this.shed = damp(this.shed, P?.id === 'depot' ? 1 : 0, 2.5, realDt); const fighting = ctx.dispatch?.active && !ctx.dispatch.dead;
    this._bed('yard_amb_loop', C.still && C.train < 4 && st !== 'menu' ? this.still * (1 - 0.45 * this.shed) * (fighting ? 0.55 : 1) : 0, { low: lerp(16000, 1500, this.shed), tc: 0.6 });
    const town = C.train === 4, within = this.within ?? 0; this.supper = damp(this.supper ?? 0, this._supper() ? 1 : 0, 0.7, realDt); this._bed('supper_amb_loop', st !== 'menu' && this.supper > 0.01 ? this.supper : 0, { tc: 0.6 }); this._bed('town_amb_loop', town && st !== 'menu' ? (1 - this.supper) * (1 - (this.morning ?? 0)) * this.still * (1 - 0.5 * within) * (ctx.paymaster?.active && !ctx.paymaster.dead ? 0.5 : 1) : 0, { low: lerp(16000, 1300, within), tc: 0.6 });
    /* Head Office: until its clocks are stopped */ const tower = C.train === 5; this.ticking = damp(this.ticking ?? 1, this.clocks === false ? 0 : 1, 6, realDt); this._bed('office_amb_loop', tower && st !== 'menu' ? this.still * this.ticking * (this.room === 'boardroom' ? 0.45 : 1) * (ctx.chairman?.active && !ctx.chairman.dead ? 0.4 : 1) : 0, { low: this.room === 'boardroom' ? 1600 : 16000, tc: 0.5 });
    /* Number One Pit: the same air all the way down, but more of it is heard in a road, and less where something is working; in the rooms it is mostly room */ const pit = C.train === 6 && !!this.gallery, busy = ctx.numberone?.active && !ctx.numberone.dead ? 0.4 : 1; this._bed('pit_amb_loop', pit && st !== 'menu' ? this.still * busy * ({ landing: 0.85, beltroad: 0.75, rooms: 1.15, face: 0.8 }[this.gallery] ?? 1) : 0, { rate: { landing: 1.04, beltroad: 1, rooms: 0.92, face: 0.86 }[this.gallery] ?? 1, low: lerp(3200, 15000, this.high ?? 0), tc: 0.6 });
    /* The Underwriter: the wind follows the needle of the gauge; at an edge it thins out, because there is nothing below that could answer. On Lark's deck her own fans and plates take over, in the keel the wind is on the other side of a sheet */ const up = C.train === 7 && st !== 'menu' ? this.still : 0, down = ctx.environment?.biome === 'flats' ? 1 : 0, on_ = (this.aboard = damp(this.aboard ?? 0, up && C.skiff?.aboard && !cine ? 1 : 0, C.skiff?.aboard ? 5 : 2.2, realDt)), out = this.outside ?? 1, held = ctx.underwriter?.active && !ctx.underwriter.dead ? 0.7 : 1, needle = (this.needle = damp(this.needle ?? 0.12, up ? this._needle() : 0.12, 3, realDt)), falling = ctx.player?.overboard ? 0.3 : 1;
    this._bed('air_amb_loop', up * out * held * falling * (1 - 0.55 * on_) * (0.72 + 0.85 * needle) * (1 - 0.3 * this.edge * (1 - on_)) * (1 - 0.4 * down), { rate: 0.95 + 0.14 * needle, low: lerp(3800, 16000, clamp01(0.45 + needle)), tc: 0.3 }); this._bed('wires_loop', up * (0.25 + 0.75 * out) * held * falling * (1 - 0.8 * on_) * (0.7 + 0.8 * needle) * (1 - down), { rate: 0.98 + 0.05 * needle, tc: 0.5 }); this._bed('keel_amb_loop', up * (1 - out) * falling, { tc: 0.5 }); this._bed('skiff_deck_loop', up * on_ * falling, { rate: 0.93 + 0.1 * clamp(this._way() / 9, 0, 1.1), low: lerp(7000, 16000, clamp(this._way() / 9, 0, 1)), tc: 0.3 });
    /* The Cut: a bed for the open locks, one for the dock under its roof (duller and further off in the culvert), one for the basin; with the head under there is none. When the sea gate is open the tide is what is left */ const low = C.train === 8 && st !== 'menu' ? this.still * (ctx.player?.under ? 0.12 : 1) : 0, fight = ctx.receiver?.active && !ctx.receiver.dead ? 0.55 : 1, sea = (this.ebbing = damp(this.ebbing ?? 0, C.train === 8 && ctx.convoyArt?.capstan?.pulled ? 1 : 0, 0.15, realDt)), dock = this.docked ?? 0, wide = this.basin ?? 0;
    this._bed('cut_amb_loop', low * (1 - dock) * (1 - wide), { tc: 0.6 }); this._bed('dock_amb_loop', low * dock, { low: lerp(16000, 900, this.pipe ?? 0), tc: 0.5 }); this._bed('harbour_amb_loop', low * (1 - dock) * wide * fight * (1 - 0.4 * sea), { tc: 0.6 }); this._bed('tide_loop', low * (1 - dock) * sea, { tc: 0.8 }); this.morning = damp(this.morning ?? 0, st !== 'menu' && this._breakfast() ? 1 : 0, 0.7, realDt); this._bed('breakfast_amb_loop', this.morning > 0.01 ? this.morning : 0, { tc: 0.6 });
    // Part two has its own air (wind over glass, ash) and its own floor (draught fans, furnaces, a hammer that never stops)
    const two = C.train === 2; this.char = damp(this.char, ctx.environment?.biome === 'char' ? 1 : 0, 0.8, realDt); const ch = this.char;
    // The prime mover sits at the front: the walk forward is a walk into its noise
    const ez = two ? -104 : -132, de = Math.max(0, Math.hypot(cam.x, cam.z - ez) - 14), eng_ = clamp01(46 / (46 + de)) * run; const hush = 1 - 0.25 * this.enclosed; const menu = st === 'menu' ? 0.55 : 1;
    this._bed('engine_loop', (0.16 + 1.35 * eng_ ** 1.5) * menu * k ** 0.5, { rate: (0.82 + 0.18 * k) * (two ? 0.82 : 1), low: lerp(260, two ? 5200 : 9000, eng_ ** 1.6), tc: 0.4 });
    const carNear = this._carBelow(cam), h = clamp01(1.25 - (cam.y - 7) / 9); this._bed('tracks_loop', carNear * (onRider ? 0.55 : 0.75 + 0.75 * this.edge + 0.35 * this.air) * (0.45 + 0.55 * h) * menu * k, { rate: 0.55 + 0.45 * k, low: lerp(1500, 14000, clamp01(this.edge * 0.9 + (onRider ? 0.35 : 0.12))), tc: 0.18 });
    const wind = (0.42 + 0.5 * this.edge + 0.85 * this.air + 0.055 * Math.max(0, sp - 5) + (onRider ? 0.35 : 0) + 0.22 * (ctx.environment?.storm ?? 0)) * (1 - 0.5 * this.enclosed) * (0.35 + 0.65 * k) * menu * run, blow = { rate: 0.94 + 0.14 * this.air + 0.008 * sp, low: lerp(3200, 16000, clamp01(this.edge * 0.6 + this.air + 0.2)), tc: 0.15 }; this._bed('wind_loop', wind * (1 - 0.88 * ch), blow); this._bed('ash_wind_loop', wind * ch < 0.02 ? 0 : wind * ch, blow);
    const floor = two && inPlay && !cine ? 0.75 + 0.35 * this.enclosed : two && inPlay ? 0.5 : 0; this.floor = damp(this.floor ?? 0, floor * (0.4 + 0.6 * k), 1.2, realDt); this._bed('foundry_loop', this.floor < 0.01 ? 0 : this.floor * (onRider ? 0.5 : 1), { rate: 0.9 + 0.1 * k, tc: 0.4 });
    const long = flying && !ctx.player.overboard && (body.airTime > 0.45 || body.vel.y < -11) ? clamp01((body.airTime - 0.35) * 1.2 + Math.max(0, -body.vel.y - 9) * 0.05) : 0; this.fall = damp(this.fall, long, long > this.fall ? 5 : 9, realDt); this._bed('fall_wind', this.fall < 0.02 ? 0 : this.fall, { rate: 0.9 + 0.25 * this.fall, tc: 0.08 });
    this._bed('storm_loop', inPlay ? (ctx.environment?.storm ?? 0) * 1.1 * hush * (1 - 0.9 * ch) : 0, { low: lerp(1200, 15000, ctx.environment?.storm ?? 0), tc: 0.6 });
    const slowing = clamp01((this.v0 ?? C.speed) - C.speed > 0 && dt > 0 ? ((this.v0 - C.speed) / dt) * 0.8 : 0); this.v0 = C.speed; this.brake = damp(this.brake ?? 0, slowing * smoothstep(1, 7, C.speed), 2.5, realDt); this._bed('brake_loop', inPlay && this.brake > 0.02 ? this.brake : 0, { rate: 0.75 + 0.25 * k, tc: 0.3 });
    this._riders(P); this._spots(inPlay); this._slag(inPlay && two, cam); if (inPlay && st !== 'paused' && st !== 'choosing') this._incidents(realDt, cam); this._battery(dt);
  }
  /** The town: streets between plaster walls, rooms, the brick shed over the boilers, and the wide square; up on the roofs the walls fall away. */
  _places(P, dt) {
    const id = P?.id ?? this.lastPlace ?? 'halt', bucket = /^bucket_/.test(id), here = bucket ? this.lastPlace ?? 'rows' : (this.lastPlace = id); if (P && !bucket) P.toLocal(this.eng.earPos, _l); const y = P && !bucket ? _l.y : 6, k = (this.within = damp(this.within ?? 0, smoothstep(0.12, 0.4, this.roof ?? 0), 4, dt)), high = smoothstep(3.4, 7, y), base = { square: 0.45, works: 0.55 }[here] ?? 0.95, street = (1 - k) * base * (1 - 0.65 * high);
    this.eng.surround((1 - k) * (1 - 0.7 * street), here === 'works' ? k : 0, 0, street, here === 'works' ? 0 : k);
  }
  /** The tower: hard bright halls, and one room with a carpet. A camera that looks at it from outside is outside. */
  _halls(cam) { const P = this.ctx.convoy.cars.find((p) => p.enabled && p.def?.train === 5 && Math.abs(p.position.z - cam.z) <= p.size[2] / 2 && Math.abs(p.position.x - cam.x) <= p.size[0] / 2 + 0.5), id = P?.id ?? null; this.room = id; this.eng.surround(id ? 0 : 1, 0, 0, 0, 0, id && id !== 'boardroom' ? 1 : 0, id === 'boardroom' ? 1 : 0); }
  /** The pit: a road answers at once, a room answers late, and what decides is how far away the roof is. A camera that looks at the headframe is outside. */
  _galleries(cam, dt) {
    const P = this.ctx.convoy.cars.find((p) => p.enabled && p.def?.train === 6 && Math.abs(p.position.z - cam.z) <= p.size[2] / 2 && Math.abs(p.position.x - cam.x) <= p.size[0] / 2 + 0.5) ?? null; this.gallery = P?.id ?? null; const up = this.near[8]; this.high = damp(this.high ?? 0, smoothstep(2.6, 6, up), 3, dt); this.eng.surround(P ? 0 : 1, 0, 0, 0, 0, 0, 0, P ? 1 - this.high : 0, P ? this.high : 0);
  }
  /** The ship: under the tail one is still half outside, in the keel there is cloth all round, on the back and on the trim deck there is only sky. The skiff is always outside. */
  _aloft(cam, dt) {
    const P = this.ctx.convoy.cars.find((p) => p.enabled && p.def?.train === 7 && Math.abs(p.position.z - cam.z) <= p.size[2] / 2 && Math.abs(p.position.y + 5 - cam.y) < 16) ?? null, x = P ? Math.abs(cam.x - P.position.x) : 99, z = P ? cam.z - P.position.z : 0; this.section = P?.id ?? null; const out = !P || x > 16 ? 1 : P.id === 'keel' ? (x > 14.6 ? 0.7 : 0) : P.id === 'stern' ? lerp(0.35, 0.85, smoothstep(-16, 8, z)) : 1;
    this.outside = damp(this.outside ?? out, out, 2.6, dt); this.eng.surround(0.35 * this.outside, 0, 0, 0, 0, 0, 0, 0, 0, 1 - this.outside);
  }
  /** The Cut: stone on both sides and the sky on top; under the roof of the dock one long wet room; the basin is wide enough to be nearly outside. A camera that looks at it from the hill is outside. */
  _cut(cam, dt) {
    const P = this.ctx.convoy.cars.find((p) => p.enabled && p.def?.train === 8 && Math.abs(p.position.z - cam.z) <= p.size[2] / 2 && Math.abs(p.position.x - cam.x) <= p.size[0] / 2 + 1 && cam.y < p.position.y + 24) ?? null; this.reach = P?.id ?? null; const roof = P?.def?.roofed ? 1 : 0; this.docked = damp(this.docked ?? roof, roof, 2.5, dt); this.basin = damp(this.basin ?? 0, P?.id === 'harbour' ? 1 : 0, 2.5, dt); this.pipe = damp(this.pipe ?? 0, roof && this.near[8] < 3.2 ? 1 : 0, 4, dt);
    const walls = P ? (1 - this.docked) * (P.id === 'harbour' ? 0.55 : 0.6 + 0.4 * smoothstep(0.15, 0.6, this.enclosed)) : 0; this.eng.surround(clamp01(1 - this.docked - 0.7 * walls), 0, 0, 0, 0, 0, 0, 0, 0, 0, walls, P ? this.docked : 0);
  }
  /** Is the café open? The art may say so; the light and the place say it as well. */
  _breakfast() { const b = this.ctx.convoyArt?.breakfast, E = this.ctx.environment; return b?.on === true || (E?.weather === 'firstlight' && E?.biome === 'town'); }
  /** How fast she goes, whoever flies her: in the second phase the Underwriter's own module does. */ _way() { const K = this.ctx.convoy.skiff; return Math.max(K?.speed ?? 0, K?.vel?.length?.() ?? 0); }
  /** What the gauge of this section says, or of the one she lies at. */
  _needle() { const G = this.ctx.convoyArt?.gusts, id = this.section ?? 'back'; let v = 0.12; try { v = G?.gauge?.(id) ?? 0.12; } catch { /* no gauge here */ } return Number.isFinite(v) ? clamp01(v) : 0.12; }
  /** Is somebody out in the streets? The art may say so; the light it is done in says it as well. */
  _supper() { const s = this.ctx.convoyArt?.supper; return s?.on === true || this.ctx.environment?.weather === 'lamplight'; }
  /** 1 above or beside a running car, falling off with distance; severed cars go quiet as they slow down. */
  _carBelow(cam) { let best = 0; for (const v of this.ctx.convoy.vehicles.values()) { if (!v.isCar || v.hidden) continue; const s = v.platform.size, dx = Math.max(0, Math.abs(cam.x - v.platform.position.x) - s[0] / 2), dz = Math.max(0, Math.abs(cam.z - v.platform.position.z) - s[2] / 2), d = Math.hypot(dx, dz), run = v.severed ? clamp01(1 - v.fallV / this.ctx.convoy.speed) : 1; best = Math.max(best, run * 14 / (14 + d)); } return best; }
  _riders(P) {
    for (const v of this.ctx.convoy.vehicles.values()) { if (v.isCar || /^(bucket|lift|weight|barge)_/.test(v.id)) continue; let h = this.riders.get(v.id); const on = !v.hidden && v.platform.enabled; if (!on) { h?.stop?.(0.4); this.riders.delete(v.id); continue; } const mine = P === v.platform; if (!h || h.state === 'done') { h = this.eng.play('outrider_loop', { platform: v.platform, pos: _w.copy(v.platform.position).setY(2.6), loop: true, bus: 'ambience' }); if (!h.set) continue; this.riders.set(v.id, h); } const push = 1 + clamp((this.ctx.convoy.speed - v.vel.z) / CONFIG.speed - 1, -0.4, 0.5) * 0.9; h.set({ volume: mine ? 0.8 : 1, rate: push }, 0.2); }
  }
  _spots(on) {
    this.spots ??= []; SPOTS.forEach(([id, col, name, volume, rate], i) => { const P = this.ctx.convoy.get(id), h = this.spots[i]; if (!on || !P?.enabled) { h?.stop?.(0.4); this.spots[i] = null; return; } if (h && h.state !== 'done') return; const c = P.collider(col); if (c) { const v = this.eng.play(name, { platform: P, pos: P.toWorld(_w.copy(c.center)), loop: true, volume, rate, fade: 0.4 }); this.spots[i] = v.set && v.state ? v : null; } });
  }
  /** Molten slag, heard from the nearest edge of each trough. The convoy art lists them and lets them bubble itself; without it the troughs in the layout do. */
  _slag(on, cam) {
    const C = this.ctx.convoy, P0 = on ? C.cars.find((p) => p.enabled && Math.abs(p.position.z - cam.z) < p.size[2] / 2 + 4) ?? null : null;
    if (P0 !== this.poolsOf) { for (const s of this.pools) s.h?.stop?.(0.5); this.poolsOf = P0; this.pools = P0 ? troughs(this.ctx, P0) : []; } if (!P0) return; P0.toLocal(cam, _l);
    for (const s of this.pools) { if (s.art) continue; _w.set(clamp(_l.x, s.x0, s.x1), s.y, clamp(_l.z, s.z0, s.z1)); P0.toWorld(_w, _w); if (!s.h || s.h.state === 'done') { if (_w.distanceTo(cam) > 22) continue; s.h = this.eng.play('slag_loop', { platform: P0, pos: _w, loop: true, volume: s.v, rate: s.rate, fade: 0.4 }); if (!s.h.set || !s.h.state) s.h = null; } else s.h.set({ pos: _w }, 0.1); }
    if ((this.nextEmber -= this.dt) <= 0) { this.nextEmber = 0.5 + Math.random() * 2.2; const s = this.pools[Math.floor(Math.random() * this.pools.length)]; if (s) { _w.set(lerp(s.x0, s.x1, Math.random()), s.y + 0.4, lerp(s.z0, s.z1, Math.random())); P0.toWorld(_w, _w); if (_w.distanceTo(cam) < 24) this.eng.play('ember_crackle', { pos: _w, platform: P0 }); } }
  }
  /** Couplings knocking and steel complaining. Thunder belongs to the lightning in the environment module. */
  _incidents(dt, cam) {
    if (this.ctx.convoy.train === 4) { // somebody lets down a shutter: they are in there, and they are not coming out
      if ((this.nextShunt -= dt) > 0) return; this.nextShunt = 16 + Math.random() * 22; if (this.within > 0.3 || this.ctx.paymaster?.active) return; const s = Math.random() < 0.5 ? 1 : -1; _w.set(cam.x + s * (9 + Math.random() * 10), cam.y + 1.5, cam.z - 14 + Math.random() * 20); this.eng.play('shutter_rattle', { pos: _w, volume: 0.6 + 0.4 * Math.random(), low: 5000 }); return;
    }
    if (this.ctx.convoy.train === 5) { // a message for nobody goes by under the ceiling, and is delivered
      if ((this.nextShunt -= dt) > 0) return; this.nextShunt = 9 + Math.random() * 14; if (!this.room || this.clocks === false || this.ctx.chairman?.active) return; const s = Math.random() < 0.5 ? 1 : -1; _w.set(cam.x + s * (3 + Math.random() * 9), cam.y + 4 + Math.random() * 4, cam.z - 12 + Math.random() * 24); this.eng.play('tube_whoosh', { pos: _w, volume: 0.35 + 0.3 * Math.random() }); if (Math.random() < 0.7) { _w.x += s * 6; _w.y -= 3; this.eng.play('tube_thunk', { pos: _w, volume: 0.5, delay: 1.3 }); } return;
    }
    if (this.ctx.convoy.train === 6) { // the salt works, all day and all night; it is only that nobody used to be quiet enough
      if ((this.nextShunt -= dt) > 0) return; this.nextShunt = 5 + Math.random() * 12; if (!this.gallery) return; const a = Math.random() * 6.283, d = 4 + Math.random() * 11; _w.set(cam.x + Math.sin(a) * d, cam.y + Math.min(this.near[8], 9) * 0.9, cam.z + Math.cos(a) * d); if (Math.random() < 0.8) this.eng.play('roof_tick', { pos: _w, volume: 0.5 + 0.6 * Math.random() }); else this.eng.play('roof_creak', { pos: _w, volume: 0.25 + 0.2 * Math.random(), rate: 0.75 + 0.15 * Math.random(), low: 1800, bus: 'ambience' }); return;
    }
    if (this.ctx.convoy.train === 7) { // the ship takes the wind a little differently
      if ((this.nextShunt -= dt) > 0) return; this.nextShunt = 8 + Math.random() * 15; if (this.aboard > 0.5 || !this.section || this.ctx.player?.overboard) return; const a = Math.random() * 6.283, d = 7 + Math.random() * 12; _w.set(cam.x + Math.sin(a) * d, cam.y + 1 + Math.random() * 4, cam.z + Math.cos(a) * d); this.eng.play('hull_creak', { pos: _w, volume: (0.5 + 0.5 * Math.random()) * (1 - 0.45 * (this.outside ?? 1)), low: lerp(5000, 2600, this.outside ?? 1) }); return;
    }
    if (this.ctx.convoy.train === 8) { // something that floats works at its rope, or a gate thinks about the weight behind it
      if ((this.nextShunt -= dt) > 0) return; this.nextShunt = 7 + Math.random() * 13; if (!this.reach || this.ctx.player?.under || this.ctx.convoyArt?.capstan?.pulled) return; let at = null, bd = 30; for (const b of this.ctx.convoy.barges ?? []) { const p = b.platform?.position ?? b.position; if (!p || !(b.platform ?? b).enabled) continue; const d = p.distanceTo(cam); if (d < bd) { bd = d; at = p; } }
      if (at && Math.random() < 0.7) { this.eng.play('barge_creak', { pos: _w.copy(at), volume: 0.6 + 0.5 * Math.random() }); return; } const s = Math.random() < 0.5 ? 1 : -1; _w.set(cam.x + s * (7 + Math.random() * 10), cam.y - 1, cam.z - 14 + Math.random() * 24); this.eng.play('gate_creak', { pos: _w, volume: 0.3 + 0.25 * Math.random(), low: 2600, bus: 'ambience' }); return;
    }
    if (this.ctx.convoy.still) { // somebody else's wagons, beyond the wall
      if ((this.nextShunt -= dt) > 0) return; this.nextShunt = 11 + Math.random() * 16; const s = Math.random() < 0.5 ? 1 : -1, far = 50 + Math.random() * 70, n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { _w.set(cam.x + s * far, 1.5, cam.z + (Math.random() - 0.5) * 120 + i * 9); this.eng.play('coupler_clank', { pos: _w, volume: 1.8 * 0.8 ** i, rate: 0.72 + Math.random() * 0.1, delay: i * 0.31, low: 1400 }); } return;
    }
    if ((this.nextGroan -= dt) <= 0) {
      this.nextGroan = 5 + Math.random() * 11; const cars = this.ctx.convoy.cars.filter((p) => p.enabled && Math.abs(p.position.z - cam.z) < 60 && !p.vehicle?.severed); const p = cars[Math.floor(Math.random() * cars.length)];
      if (p) { const end = Math.random() < 0.5 ? 1 : -1, clank = Math.random() < 0.6; _w.set(p.position.x + (Math.random() - 0.5) * 8, 4.2, p.position.z + end * (p.size[2] / 2 + (clank ? 1.5 : -Math.random() * 14))); this.eng.play(clank ? 'coupler_clank' : 'metal_groan', { pos: _w, platform: p, volume: 0.5 + Math.random() * 0.6, rate: 0.85 + Math.random() * 0.25 }); }
    }
  }
  /** The battery carriage growls along its rail when it moves, whoever moves it. */
  _battery(dt) {
    const c = (this._car ??= this.ctx.convoy.get('gundeck')?.collider('battery_carriage')); if (!c || dt <= 0) return; const z = c.center.z, v = Math.abs(z - (this._cz ?? z)) / dt; this._cz = z; this.cv = damp(this.cv ?? 0, Math.min(v, 14), 10, dt); let h = this.loops.battery; if (this.cv < 0.15) { if (h) { h.stop(0.25); this.loops.battery = null; } return; }
    if (!h || h.state === 'done') h = this.loops.battery = this.eng.play('battery_slide_loop', { platform: 'gundeck', pos: this.ctx.convoy.get('gundeck').toWorld(c.center, _w), loop: true, volume: 0 }); h.set?.({ volume: clamp01(this.cv / 6) ** 0.7, rate: 0.6 + this.cv * 0.055, pos: this.ctx.convoy.get('gundeck').toWorld(c.center, _w) }, 0.06);
  }
  reset() { this.fall = this.air = 0; this.nextGroan = 6; this.nextShunt = 14; for (const h of this.riders.values()) h.stop?.(0.2); this.riders.clear(); for (const h of this.spots ?? []) h?.stop?.(0.2); this.spots = []; for (const s of this.pools) s.h?.stop?.(0.2); this.pools = []; this.poolsOf = null; this.nextEmber = 1; this.floor = 0; this._cz = undefined; this.cv = 0; this.within = 0; this.lastPlace = null; this.clocks = true; this.gallery = null; this.high = 0; this.section = null; this.outside = undefined; this.aboard = 0; this.supper = 0; this.reach = null; this.docked = this.basin = undefined; this.pipe = this.ebbing = this.morning = 0; }
}
