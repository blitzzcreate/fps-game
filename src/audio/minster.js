// The minster in sound: spouts and what they take, floors, awnings, loads, vergers with lead umbrellas, masons, the Crown, the penny, and the rain stopping.
// Called by reactions.js, built like station.js: one-shots that a module also starts itself merge within their gap or are asked after (`unless`), loops are looked after here. World positions throughout.
// Nothing in here acts unless train 11 is on stage, or somebody announces something that only exists up there.
import { Vector3 } from 'three';
import { clamp, clamp01 } from '../core/math.js';

const _p = new Vector3(), _l = new Vector3();
/** Lengths as they were made: when the water of a spout reaches the floor, when the cloth of an awning snaps tight, the roll before the seal, the run-up of the coronation, the breath before tribute, when the maul lands. */ const FALLS = 1.2, SNAPS = 0.74, ROLL = 1.9, RUNUP = 1.9, BREATH = 1.0, MAUL = 0.3;
/** Whom a fall or a stream does not finish by itself. */ const HEAVY = /^(bulwark|coupler|bailiff|registrar|hewer|adjuster|diver|sealer|condenser|mason)$/;

export function wireMinster({ ctx, eng, music, on, play, put, heard, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, here = () => ctx.convoy.train === 11, still = (h) => !h || h.state === 'done' || h.state === 'end', kill = (o, k, fade = 0.3) => { o[k]?.stop?.(fade); o[k] = null; }, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec, fine = (v) => !!v && Number.isFinite(v.x + v.y + v.z), idOf = (p) => (typeof p === 'string' ? p : p?.id) ?? null;
  const say = (n, pos, o = {}, e = null) => (fine(pos) ? put(n, pos, o) : play(n, nodeOf(e) ? { node: nodeOf(e), ...o } : o)), started = (h) => (h?.state ? h : null), key = (platform, id) => `${idOf(platform)}/${id}`;
  /** A sound that ends with the moment it speaks of: started as far in as leaves `t` seconds of it, or slower if there is more time than it has. */ const until = (made, t) => (t >= made ? { rate: clamp(made / t, 0.7, 1) } : { offset: made - Math.max(t, 0.08), fade: 0.02 });
  const def = (platform, list, id) => plat(platform)?.def?.[list]?.find((d) => d.id === id) ?? null;

  // ── spouts. The mouth is high up and the noise is on the floor, so that is where it is
  const falls = new Map(); on('spout:ping', ({ pos }) => { if (!fine(pos)) return; put('spout_ping', pos); music.stir(0.04); });
  /** Who has already been given the throat of a spout. */ on('spout:warn', (e) => { if (!near(e.pos, 70)) return; put('spout_open', _p.copy(e.pos).setY(e.pos.y + 1.5), { ...until(FALLS, e.time ?? 0.4), volume: e.by === 'player' ? 1 : 0.9 }); });
  on('spout:run', (e) => {
    const k = key(e.platform, e.spout), h0 = falls.get(k); h0?.stop?.(e.on === false ? 0.45 : 0.05); falls.delete(k); if (!near(e.pos, 70)) return; const at = _p.copy(e.pos).setY(e.pos.y + 1); if (e.on === false) { put('spout_shut', at); return; }
    if (quiet('spout_open', 2)) put('spout_open', at, { offset: FALLS - 0.05, fade: 0.02 }); /* a script that did not warn anybody */ const h = started(put('spout_loop', at, { loop: true, fade: 0.25 })); if (h) falls.set(k, h); music.stir(e.by === 'player' ? 0.07 : 0.05);
  });

  // ── stones. Many go at the same moment, and then it is one noise
  const size = (e) => { const s = e.size; return Array.isArray(s) ? Math.cbrt(Math.abs(s[0] * s[1] * s[2])) : 1.4; }, pitch = (e) => clamp(1.22 - 0.14 * size(e), 0.78, 1.15), own = (e) => (e.by === 'rain' ? 0.6 : 1);
  on('stone:stage', (e) => { if (e.stage === 'gone' || !near(e.pos, 45)) return; if (quiet('stone_slump', 0.1)) put('stone_slump', e.pos, { rate: pitch(e), volume: own(e) * (e.stage === 'thin' ? 1 : 0.75) }); });
  on('stone:gone', (e) => { if (e.kind === 'slab' || !near(e.pos, 60)) return; if (quiet('stone_gone', 0.08)) put('stone_gone', e.pos, { rate: pitch(e), volume: own(e) }); music.stir(0.04); });
  on('stone:laid', (e) => { const at = fine(e.pos) ? e.pos.clone() : null; if (!near(at, 30)) return; later(0.06, () => { if (quiet('mason_lay', 0.5)) put('stone_lay', at, { rate: pitch(e), volume: 0.8 }); }); });
  /** A slab with somebody on it says that it goes. */ on('floor:crack', (e) => { if (near(e.pos, 40)) put('floor_crack', e.pos, { rate: clamp(0.6 / Math.max(e.time ?? 0.6, 0.3), 0.75, 1.3) }); });
  on('floor:gone', (e) => { if (!near(e.pos, 80)) return; if (quiet('floor_gone', 0.12)) put('floor_gone', e.pos); eng.deafen(clamp01(1 - e.pos.distanceTo(cam()) / 14) * 0.3); music.stir(0.08); });
  /** The hiss of whatever stands in a stream: the nearest of them, once for all. */ const own_ = { fizz: null, loop: null, chain: null, vacancy: null, warn: null }; let look = 0;
  const fizzing = (dt) => { if ((look -= dt) > 0) return; look = 0.1; let at = null, bd = 24; if (falls.size) for (const s of art().stones?.list ?? []) { if (s.wet !== 'stream' || s.stage === 'gone') continue; const P = plat(s.platform), b = s.def?.box; if (!P?.enabled || !b) continue; P.toWorld(_l.set((b[0] + b[3]) / 2, b[1] + Math.min(1.2, (b[4] - b[1]) / 2), (b[2] + b[5]) / 2), _l); const d = _l.distanceTo(cam()); if (d < bd) { bd = d; at = _p.copy(_l); } } if (!at) return void (own_.fizz && kill(own_, 'fizz', 0.5)); if (still(own_.fizz)) own_.fizz = started(play('stone_fizz_loop', { pos: at, loop: true, fade: 0.15 })); else own_.fizz.set?.({ pos: at }, 0.1); };

  // ── awnings. The roller begins to turn before anybody announces it: the awnings are asked
  const cloths = new Map(), rolling = new Set(), torn = new Map(); on('awning:ping', ({ pos }) => { if (!fine(pos)) return; put('awning_ping', pos); music.stir(0.03); });
  const middle = (a) => { const P = plat(a.platform), b = a.def?.box; return P?.toWorld && b ? P.toWorld(_l.set((b[0] + b[2]) / 2, a.def.y, (b[1] + b[3]) / 2), _l) : null; };
  const rollers = () => { for (const a of art().awnings?.list ?? []) { const k = key(a.platform, a.id); if (a.state !== 'warn') { rolling.delete(k); continue; } if (rolling.has(k)) continue; rolling.add(k); const at = middle(a); if (near(at, 60)) put('awning_out', at, until(SNAPS, a.t ?? 0.4)); } };
  on('awning:out', (e) => {
    const k = key(e.platform, e.awning), at = fine(e.pos) ? e.pos.clone() : null; cloths.get(k)?.stop?.(0.3); cloths.delete(k); if (!near(at, 60)) return; if (e.on === false) { later(0.05, () => { if (now() - (torn.get(k) ?? -9) > 0.5) put('awning_in', at); }); return; }
    if (quiet('awning_out', 1)) put('awning_out', at, { offset: SNAPS - 0.08, fade: 0.02 }); const h = started(put('awning_rain_loop', at, { loop: true, fade: 0.6 })); if (h) cloths.set(k, h);
  });
  on('awning:tear', (e) => { torn.set(key(e.platform, e.awning), now()); if (near(e.pos, 70)) put('awning_tear', e.pos); music.stir(0.05); });

  // ── loads
  on('load:warn', (e) => { if (near(e.pos, 70)) put('load_creak', _p.copy(e.pos).setY(e.pos.y + 6)); }); on('load:fall', (e) => { if (near(e.pos, 70)) put('load_fall', e.pos); });
  on('load:land', (e) => { if (!near(e.pos, 90)) return; const what = def(e.platform, 'loads', e.load)?.what ?? e.load ?? ''; put(/bell/.test(what) ? 'bell_land' : 'load_land', e.pos); eng.deafen(clamp01(1 - e.pos.distanceTo(cam()) / 14) * 0.5); music.stir(0.12); });

  // ── the player under it, and under that
  on('player:wet', ({ state } = {}) => { if (state !== 'stream') return; play('water_in', { volume: 1.1, rate: 0.85, flat: true }); eng.deafen(0.3); music.stir(0.05); }); on('player:crypt', ({ on: o, pos } = {}) => { if (o) { say('step_puddle', pos, { volume: 2.2, rate: 0.8 }); eng.deafen(0.15); } });

  // ── the penny; and then it stops
  on('altar:pay', ({ pos, seconds = 6 } = {}) => { say('penny_dish', pos); for (const m of [falls, cloths]) { for (const h of m.values()) h.stop?.(1.5); m.clear(); } later(clamp(seconds * 0.2, 0.4, 1.5), () => { if (quiet('rain_stop', 20)) play('rain_stop'); }); });

  // ── verger and mason. Fire, hurt and deaths go through the tables in reactions.js
  /** When a mason last let go of a block: what it fires is that, and otherwise the maul. */ const threw = new WeakMap(), fell = new WeakSet();
  const telegraph = (e, kind) => { const n = nodeOf(e); if (e.type === 'verger') { play('robot_servo', { node: n, rate: 1.35, volume: 1.4 }); return true; } if (e.type !== 'mason') return false; play('robot_servo', { node: n, rate: 0.54, volume: 3 }); if (/block/.test(kind)) play('mason_step', { node: n, volume: 0.5, rate: 1.2 }); return true; };
  const fired = (e, weapon) => { if (e.type === 'verger') { play('verger_bell', { node: nodeOf(e) }); return true; } if (e.type !== 'mason') return false; if (!/block|throw/.test(weapon) && now() - (threw.get(e) ?? -9) > 0.3) play('mason_maul', { node: nodeOf(e), offset: MAUL - 0.05, fade: 0.02 }); return true; };
  const footing = (e) => ({ verger: 'verger_step', mason: 'mason_step' }[e.type] ?? null);
  on('enemy:umbrella', ({ enemy: e, state, pos }) => { if (state === 'full') { say('verger_full', pos, {}, e); music.stir(0.08); } else if (state === 'up') say('verger_umbrella', pos, {}, e); else if (state === 'broken' && quiet('verger_full', 1.5)) say('verger_full', pos, { offset: 0.25, fade: 0.02 }, e); });
  on('enemy:block', ({ enemy: e, stage, pos }) => { if (e?.type !== 'mason') return; if (stage === 'take') say('mason_take', pos, {}, e); else if (stage === 'throw') { threw.set(e, now()); say('mason_throw', pos, {}, e); music.stir(0.05); } else if (stage === 'lay') say('mason_lay', pos, {}, e); });
  on('projectile:hit', ({ p, point }) => { if (p?.kind === 'block' && fine(point) && near(point, 70)) { put('mason_block_land', point); eng.deafen(clamp01(1 - point.distanceTo(cam()) / 6) * 0.25); } });
  on('enemy:coat', ({ enemy: e, on: o, pos }) => { if (o === false) { say('mason_coat', pos, {}, e); music.stir(0.1); } else say('stone_lay', pos, { volume: 0.8 }, e); });
  on('enemy:drenched', ({ enemy: e, pos }) => { if (e || fine(pos)) say('robot_drenched', pos, HEAVY.test(e?.type ?? '') ? { rate: 0.76, volume: 1.15 } : {}, e); music.stir(0.05); });
  on('enemy:fell', ({ enemy: e, pos }) => { if (e) fell.add(e); if (e || fine(pos)) say('robot_fall_crypt', pos, HEAVY.test(e?.type ?? '') ? { rate: 0.78, volume: 1.2 } : {}, e); music.stir(0.08); });
  /** Whoever dies of the fall has been heard arriving. True if that was all there is to hear of this death. */ const gone = (e, info, pos) => { if (!e || info?.weapon !== 'fall' || !here()) return false; if (!fell.has(e)) say('robot_fall_crypt', pos, {}, e); return !HEAVY.test(e.type ?? ''); };

  // ── the Crown. It plays its fanfare, writs, seal, tribute, sweep, steps, gilt, canopy, ribs, plates and the vacancy itself; the rest follows from what it announces
  const R = () => ctx.crown, joint = (...names) => { const r = R()?.rig; for (const n of names) { const o = r?.loc?.[n]; if (o?.matrixWorld) return o; } return null; };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j, 'center'); return play(n, node ? { ...o, node } : fine(R()?.center) ? { ...o, pos: R().center } : o); }, spot = (pos, n, o = {}, ...j) => (fine(pos) ? put(n, pos, o) : from(n, o, ...j));
  /** Only if nobody has played it within `wait` seconds from now. */ const unless = (n, wait, o = {}, ...j) => { const t = now(), at = o.pos?.clone?.() ?? null; later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 0.5) from(n, at ? { ...o, pos: at } : o, ...j); }); };
  /** Seconds the present wind-up has: what the Crown plays with it is stretched to that (index.js asks). */ let wind = 0; const MADE = { crown_seal_warn: ROLL, crown_sweep: RUNUP, crown_tribute: BREATH }; const stretch = (n) => (MADE[n] && wind > 0.2 ? clamp(MADE[n] / wind, 0.72, 1.35) : 1);
  on('crown:start', () => { const t = now(); later(1.2, () => { if ((eng.last.get('crown_horn') ?? -99) < t - 25) from('crown_horn', {}, 'horn'); }); }); on('crown:phase', ({ phase }) => { if (phase > 1) music.stir(0.3); });
  /** Attack names are matched loosely. */
  on('crown:attack', ({ name = '', stage, time = 1, pos }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', at = fine(pos) ? { pos } : {}; if (tele) wind = time; if (go) music.stir(0.05);
    if (is(/^drench|spout/)) { /* the spout says it */ } else if (is(/writ|hail/)) { if (go) unless('crown_writ', 0.06, is(/hail/) ? at : {}); } else if (is(/seal|stamp/)) { if (tele) unless('crown_seal_warn', 0.06, { ...at, rate: stretch('crown_seal_warn') }); else if (go) { unless('crown_seal', 0.05, at); if (fine(pos)) eng.deafen(clamp01(1 - pos.distanceTo(cam()) / 16) * 0.5); music.stir(0.08); } }
    else if (is(/tribute/)) { if (tele) unless('crown_tribute', 0.06, { rate: stretch('crown_tribute') }); } else if (is(/corona|sweep/)) { if (tele) unless('crown_sweep', 0.06, { rate: stretch('crown_sweep') }); } else if (is(/rip|tear/)) { if (tele && quiet('crown_chain_loop', 0.3)) from('load_creak', { rate: 0.8 }); } else if (tele && quiet('load_creak', 1.5)) from('load_creak', { rate: 0.75, volume: 0.7 }); /* it shifts its weight */
  });
  on('crown:seal', ({ stage, pos, time }) => { if (time && stage === 'warn') wind = time; if (stage === 'land') unless('crown_seal', 0.05, fine(pos) ? { pos } : {}); else if (stage === 'warn') unless('crown_seal_warn', 0.08, { ...(fine(pos) ? { pos } : {}), rate: stretch('crown_seal_warn') }); }); on('crown:tribute', ({ stage, time }) => { if (stage === 'warn') { if (time) wind = time; unless('crown_tribute', 0.08, { rate: stretch('crown_tribute') }); } });
  on('crown:writ', ({ pos }) => unless('crown_writ', 0.05, fine(pos) ? { pos } : {})); on('crown:canopy', ({ state, pos }) => { const at = fine(pos) ? { pos } : {}; if (/^(full|sag)/.test(state ?? '')) unless('crown_canopy_sag', 0.06, at); else if (state === 'torn') unless('crown_canopy_tear', 0.06, at); else if (state === 'dry' || state === 'up') spot(pos, 'awning_in', { rate: 0.7, volume: 1.2 }); });
  on('crown:gild', ({ on: o, pos }) => { if (quiet('crown_gild', 0.1)) unless('crown_gild', 0.05, { ...(fine(pos) ? { pos } : {}), volume: o === false ? 0.9 : 0.6 }); }); /** An amber plate at the altar: the last of the lead cloth. */ on('crown:cloth', ({ pos }) => { unless('awning_ping', 0.04, fine(pos) ? { pos } : {}); later(0.1, () => from('awning_out', { rate: 0.8 })); });
  /** Shoot now. Ribs and plates are opened by the water, and that is heard; the middle has a sound of its own as long as it is bare. */
  on('crown:open', ({ name = '', on: o }) => { if (!/vacancy|core/.test(name)) return; if (o === false) return void kill(own_, 'vacancy', 0.4); later(0.12, () => { if (R()?.open && still(own_.vacancy) && !heard('crown_vacancy_loop')) own_.vacancy = started(from('crown_vacancy_loop', { loop: true, fade: 0.3 }, 'vacancy')); }); });
  on('crown:hurt', ({ zone = '', point }) => { if (/vacancy|core/.test(zone)) spot(point, 'crown_hurt', { rate: 0.75, volume: 1.1 }); else if (Math.random() < 0.7) spot(point, 'crown_hurt', /rib/.test(zone) ? { rate: 1.1 } : {}); });
  on('crown:part', ({ name = '', pos }) => { const at = fine(pos) ? { pos } : {}; unless(/rib/.test(name) ? 'crown_rib_break' : 'crown_plate_break', 0.03, at); music.stir(0.25); });
  on('crown:stagger', ({ on: o }) => { if (!o) return; later(0.12, () => { if (R()?.dying || ['crown_canopy_sag', 'crown_canopy_tear', 'crown_rib_break', 'crown_plate_break', 'crown_seal', 'crown_step', 'crown_die'].some((n) => !quiet(n, 1.2))) return; from('crown_canopy_sag', { volume: 0.7, rate: 1.1 }); }); });
  const LOOPS = ['loop', 'chain', 'vacancy', 'warn']; on('crown:dying', () => { for (const k of LOOPS) kill(own_, k, 0.6); from('crown_die', {}, 'center'); }); on('crown:dead', () => { for (const k of LOOPS) kill(own_, k, 0.8); });
  const hanging = () => { const B = R(), there = here() && !!B && !!(B.active || B.awake) && !B.dead && !B.dying; if (there && still(own_.loop) && !heard('crown_loop')) own_.loop = started(from('crown_loop', { loop: true, fade: 1.5 })); else if (!there && own_.loop) kill(own_, 'loop', 1.2); };

  return {
    telegraph, fired, gone, footing, stretch,
    update(dt) { if (!here()) { if (falls.size || cloths.size || Object.values(own_).some(Boolean)) this.reset(); return; } rollers(); fizzing(dt); hanging(); },
    reset() { for (const m of [falls, cloths]) { for (const h of m.values()) h?.stop?.(0.15); m.clear(); } for (const k of Object.keys(own_)) kill(own_, k, 0.2); rolling.clear(); torn.clear(); wind = look = 0; },
  };
}
