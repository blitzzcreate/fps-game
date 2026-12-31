// The Lodestar in sound: coils and what they do to shots, floors, loose steel and robots; brass hands and keepers; the Lift; the compass; the buoy.
// Called by reactions.js, built like minster.js: one-shots that a module also starts itself merge within their gap or are asked after (`unless`), loops are looked after here. World positions throughout.
// Nothing in here acts unless train 12 is on stage, or somebody announces something that only exists out there.
import { Vector3 } from 'three';
import { clamp, clamp01 } from '../core/math.js';

const _p = new Vector3(), _l = new Vector3(), _q = new Vector3();
/** Lengths as they were made (tools/audio/sfx_lodestar.py, sfx_lift.py): when the contactor of a coil closes, when a keeper has it all back, when his magnet shuts. */ const LATCH = 1.2, FULL = 0.9, SHUT = 0.3;
/** Whom a coil does not lift. */ const HEAVY = /^(bulwark|coupler|bailiff|registrar|hewer|adjuster|diver|sealer|condenser|mason|keeper)$/;

export function wireLodestar({ ctx, eng, music, on, play, put, heard, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, here = () => ctx.convoy.train === 12, still = (h) => !h || h.state === 'done' || h.state === 'end', kill = (o, k, fade = 0.3) => { o[k]?.stop?.(fade); o[k] = null; }, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec, fine = (v) => !!v && Number.isFinite(v.x + v.y + v.z), idOf = (p) => (typeof p === 'string' ? p : p?.id) ?? null;
  const say = (n, pos, o = {}, e = null) => (fine(pos) ? put(n, pos, o) : play(n, nodeOf(e) ? { node: nodeOf(e), ...o } : o)), started = (h) => (h?.state ? h : null), key = (platform, id) => `${idOf(platform)}/${id}`;
  /** A sound that ends with the moment it speaks of: started as far in as leaves `t` seconds of it, or slower if there is more time than it has. */ const until = (made, t) => (t >= made ? { rate: clamp(made / t, 0.7, 1) } : { offset: made - Math.max(t, 0.08), fade: 0.02 });

  // ── coils. A round plate says a G and a square one the D under it. Whoever warns gets the chatter and the climb, timed so that the contactor closes as the coil comes on
  const rising = new Map(), cutAt = new Map(), hums = new Map();
  on('coil:ping', ({ pos, plate }) => { if (!fine(pos)) return; put('coil_ping', pos, plate === 'cut' ? { rate: 0.749 } : {}); music.stir(0.03); });
  on('coil:warn', (e) => { if (!near(e.pos, 60)) return; const k = key(e.platform, e.coil); rising.get(k)?.stop?.(0.05); const h = started(put('coil_on', e.pos, { ...until(LATCH, e.time ?? 0.4), volume: e.by === 'player' ? 1 : 0.9 })); if (h) { h.at_ = now(); rising.set(k, h); } });
  on('coil:on', (e) => {
    const k = key(e.platform, e.coil); if (e.on !== false) { if (!rising.has(k) && near(e.pos, 60)) put('coil_on', e.pos, { offset: LATCH - 0.05, fade: 0.02 }); /* a script that did not warn anybody */ rising.delete(k); music.stir(e.by === 'player' ? 0.08 : 0.05); return; }
    const at = fine(e.pos) ? e.pos.clone() : null; if (near(at, 50)) later(0.02, () => { if (now() - (cutAt.get(k) ?? -9) > 0.3) put('coil_off', at); });
  });
  on('coil:cut', (e) => { const k = key(e.platform, e.coil), was = rising.get(k); cutAt.set(k, now()); was?.stop?.(0.03); rising.delete(k); if (near(e.pos, 60)) put('coil_cut', e.pos); hums.get(k)?.stop?.(0.02); hums.delete(k); music.stir(0.05); });
  on('coil:eat', ({ pos, what }) => { if (near(pos, 40)) put('coil_eat', pos, what === 'grenade' ? { rate: 0.7, volume: 1.4 } : {}); });
  /** Every coil that is on hums, for as long as the core says that it is; it stutters when it is about to let go. */
  const humming = () => {
    const lit = here() ? ctx.physics?.magnet?.lit ?? [] : []; for (const c of lit) { const k = key(c.platform, c.coil), d = c.pos.distanceTo(cam()); let h = hums.get(k); if (still(h)) { if (d > 45) continue; h = started(play('coil_hum_loop', { pos: c.pos, loop: true, fade: 0.12 })); if (!h) continue; hums.set(k, h); } const left = art().coils?.get?.(idOf(c.platform), c.coil)?.t ?? 9, blink = left < 1.2; h.set?.({ volume: blink ? (Math.floor(left * 8) % 2 ? 0.95 : 0.4) : 1, rate: blink ? 0.965 : 1 }, blink ? 0.02 : 0.1); }
    if (hums.size) for (const [k, h] of hums) if (!lit.some((c) => key(c.platform, c.coil) === k)) { h.stop?.(0.06); hums.delete(k); }
  };
  /** A shot of one's own that went round a corner, heard where it did. */
  on('tracer', ({ points, bent, team }) => { if (!bent || team !== 'player' || !quiet('shot_bend', 0.16)) return; const n = points?.length ?? 0, at = n > 2 ? points[n >> 1] : points?.[n - 1]; if (near(at, 45)) put('shot_bend', at); });

  // ── plating: a wall that is a floor for a while. All the plates of one coil do it at the same moment, and then it is one noise, at the nearest of them
  on('plating:on', (e) => { const n = e.on === false ? 'plating_off' : 'plating_on'; if (near(e.pos, 45) && quiet(n, 0.12)) put(n, e.pos); });
  on('player:plate', ({ on: o, pos } = {}) => { if (o) { say('step_plating', pos, { volume: 1.9, rate: 0.88 }); music.stir(0.04); } });

  // ── loose steel. Several pieces go to one coil together: each is heard leaving and arriving, one wind goes with all of them
  const winds = new Map(); on('scrap:fly', (e) => { if (near(e.pos, 50) && quiet('scrap_lift', 0.05)) put('scrap_lift', e.pos); const k = key(e.platform, e.coil); if (!winds.has(k)) winds.set(k, { id: e.scrap, platform: e.platform, h: null }); music.stir(0.04); });
  const flying = () => { for (const [k, w] of winds) { const s = art().scrap?.list?.find((x) => x.platform === idOf(w.platform) && x.id === w.id); if (s?.state !== 'flying') { w.h?.stop?.(0.05); winds.delete(k); continue; } const P = plat(w.platform); if (!P || !s.at) continue; P.toWorld(_l.copy(s.at), _l); if (still(w.h)) w.h = started(play('scrap_fly_loop', { pos: _l, loop: true, fade: 0.06 })); else w.h.set?.({ pos: _l }, 0.03); } };
  on('scrap:held', (e) => { if (near(e.pos, 60)) put('scrap_clang', e.pos); eng.deafen(clamp01(1 - (e.pos?.distanceTo(cam()) ?? 99) / 7) * 0.2); });
  on('scrap:land', (e) => { if (!near(e.pos, 60)) return; if (quiet('scrap_drop', 0.25)) put('scrap_drop', e.pos); eng.deafen(clamp01(1 - e.pos.distanceTo(cam()) / 9) * 0.3); music.stir(0.06); });
  /** It is about to let go by itself. The hum stutters; whoever hangs on its plating gets the three low pings as well that the Lift gives (see lift:plating). */ on('coil:blink', (e) => { if (!fine(e.pos) || !near(e.pos, 30)) return; const at = e.pos.clone(), on_ = ctx.player?.plate, mine = !!on_ && (e.plating ?? []).includes(on_.plating); for (const k of mine ? [0.02, 0.36, 0.68] : [0.02]) later(k * (e.time ?? 1.2), () => put('coil_ping', at, { rate: 0.749, volume: mine ? 0.9 : 0.35 })); });
  on('scrap:back', (e) => { if (near(e.pos, 25) && quiet('scrap_lift', 1.5)) put('scrap_lift', e.pos, { volume: 0.35, rate: 0.8 }); });
  on('hit', ({ target, weapon, point }) => { if (weapon === 'scrap' && target && target.id !== 'player' && near(point, 50) && quiet('scrap_hit', 0.08)) put('scrap_hit', point); }); on('player:damage', ({ info } = {}) => { if (info?.weapon !== 'scrap') return; play('scrap_hit', { flat: true, volume: 1.1 }); eng.deafen(0.45); });

  // ── brass hands and keepers. Fire, hurt and deaths go through the tables in reactions.js
  const telegraph = (e, kind, time) => { const n = nodeOf(e); if (e.type === 'brasshand') { play('robot_servo', { node: n, rate: /spike/.test(kind) ? 1.1 : 1.5, volume: 1.4 }); return true; } if (e.type !== 'keeper') return false; if (/return/.test(kind)) filled(e, null, time); else play('robot_servo', { node: n, rate: 0.5, volume: 3 }); return true; };
  const filled = (e, pos, time = 0.8) => { if (quiet('keeper_return_warn', 0.3)) say('keeper_return_warn', pos, until(FULL, time), e); }, fired = (e, weapon) => { if (e.type === 'brasshand') { if (/spike/.test(weapon)) return true; play('brasshand_rivet', { node: nodeOf(e) }); return true; } if (e.type !== 'keeper') return false; if (!/return/.test(weapon)) play('keeper_melee', { node: nodeOf(e), offset: SHUT - 0.05, fade: 0.02 }); return true; };
  const footing = (e) => ({ brasshand: 'brasshand_step', keeper: 'keeper_step' }[e.type] ?? null);
  on('enemy:spike', ({ enemy: e, stage, pos }) => { if (/throw|fire/.test(stage)) { say('brasshand_spike', pos, {}, e); music.stir(0.04); } else if (/hit|land/.test(stage)) say('imp_brass', pos, { volume: 2.2, rate: 0.7 }, e); });
  on('enemy:eat', ({ enemy: e, pos, what, eaten = 10, holds = 20 }) => { say('keeper_eat', pos, what === 'grenade' ? { rate: 0.66, volume: 1.5 } : { rate: 0.88 + 0.34 * clamp01(eaten / holds) }, e); });
  on('enemy:return', ({ enemy: e, stage, pos, time }) => { if (stage === 'warn') filled(e, pos, time ?? 0.8); else if (stage === 'fire') { say('keeper_return', pos, {}, e); music.stir(0.08); } });
  on('enemy:keeper', ({ enemy: e, state, pos }) => { if (state === 'turned') { say('keeper_turn', pos, {}, e); music.stir(0.06); } else if (state === 'broken') { say('keeper_break', pos, {}, e); music.stir(0.12); } });
  on('enemy:pinned', ({ enemy: e, on: o, pos }) => { const k = HEAVY.test(e?.type ?? '') ? { rate: 0.8 } : e?.type === 'skitter' ? { rate: 1.3, volume: 0.8 } : {}; if (!e && !fine(pos)) return; if (o === false) say('robot_unpinned', pos, k, e); else { say('robot_pinned', pos, k, e); music.stir(0.06); } });

  // ── the compass: a dial, not a countdown. One hears it look for something when it is moved, and when one stands over it. And the buoy, tied down by the winches, which rings a little when the ship leans
  let dev = null, idle = 6, toll = 4; const mark = (id, name) => { const P = plat(id), m = P?.markers?.get?.(name); return P?.enabled !== false && m ? P.toWorld(_q.copy(m.pos), _q) : null; };
  const needle = (dt) => { const L = art().lodestar, v = L?.dev; if (v === undefined) return; dev ??= v; const at = mark('cabletier', 'dial_compass'), by = near(at, 16); if (Math.abs(v - dev) > 0.14) { dev = v; if (quiet('compass_swing', 1.6)) by ? put('compass_swing', at) : play('compass_swing', { volume: 0.5 }); } if (by && L.active !== false && (idle -= dt) <= 0) { idle = 5 + Math.random() * 7; put('compass_swing', at, { volume: 0.55, rate: 0.9 + 0.2 * Math.random() }); } };
  const buoy = (dt) => { if ((toll -= dt) > 0) return; toll = 9 + Math.random() * 12; if (ctx.lift?.dead || ctx.game.cinematic) return; const at = mark('afterdeck', 'buoy_deck'); if (near(at, 34)) put('buoy_bell', at, { volume: 0.16 + 0.1 * Math.random(), low: 1500 }); };

  // ── the bridge. If the beat with the empty mooring brings no music, this is it; whatever it asks for itself comes first
  let bridge = false; const setOut = () => { const at = ctx.mission?.beat === 'buoy'; if (at && !bridge) later(0.3, () => { if (ctx.mission?.beat === 'buoy' && !['adrift', 'lodestar_explore'].includes(music.want)) music.set('adrift', 1.5); }); bridge = at; };

  // ── the Lift. It plays its horn, its gantry, rivets, drops, chain, sweep, salvage, plates, feet and its part of the end itself; the rest follows from what it announces
  const R = () => ctx.lift, joint = (...names) => { const r = R()?.rig; for (const n of names) { const o = r?.loc?.[n]; if (o?.matrixWorld) return o; } return null; }, own_ = { loop: null, core: null };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j, 'center'); return play(n, node ? { ...o, node } : fine(R()?.center) ? { ...o, pos: R().center } : o); }, spot = (pos, n, o = {}, ...j) => (fine(pos) ? put(n, pos, o) : from(n, o, ...j));
  /** Only if nobody has played it within `wait` seconds from now. */ const unless = (n, wait, o = {}, ...j) => { const t = now(), at = o.pos?.clone?.() ?? null; later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 0.5) from(n, at ? { ...o, pos: at } : o, ...j); }); };
  /** The part of a sound that is its warning, in seconds. Whichever comes first, the sound or the word of how long there is, the sound is stretched to it. */ const MADE = { lift_drop_warn: 1.7, lift_chain: 1.7, lift_sweep: 1.9, lift_salvage: 1.0 }, OF = { drop: 'lift_drop_warn', chain: 'lift_chain', sweep: 'lift_sweep', salvage: 'lift_salvage' }, wind = {}, going = {};
  const pace = (n, t) => clamp(MADE[n] / t, 0.72, 1.35), stretch = (n) => (now() - (wind[n]?.at ?? -9) < 0.25 ? pace(n, wind[n].t) : 1), playing = (n, h) => { if (MADE[n] && started(h)) going[n] = { h, at: now() }; };
  on('lift:start', () => { const t = now(); later(1.2, () => { if ((eng.last.get('lift_horn') ?? -99) < t - 25) from('lift_horn', {}, 'horn'); }); }); on('lift:phase', ({ phase }) => { if (phase > 1) music.stir(0.3); });
  on('lift:attack', ({ name = '', stage, time = 1, pos }) => {
    const at = fine(pos) ? { pos } : {}; if (stage === 'start') music.stir(0.06); if (stage === 'telegraph') for (const k in OF) if (name.includes(k)) { const n = OF[k]; wind[n] = { t: Math.max(time, 0.2), at: now() }; const g = going[n]; if (g && now() - g.at < 0.25 && !still(g.h)) g.h.set?.({ rate: pace(n, time) }, 0.02); else unless(n, 0.08, k === 'drop' || k === 'salvage' ? { ...at, rate: pace(n, time) } : { rate: pace(n, time) }); return; }
    if (/rivet/.test(name)) { if (stage === 'telegraph') from('robot_servo', { rate: 0.6, volume: 4 }); else if (stage === 'start') unless('lift_rivet', 0.06, {}, 'gun'); }
  });
  on('lift:drop', ({ stage, pos }) => { if (stage !== 'land') return; if (quiet('lift_drop', 1.2)) spot(pos, 'lift_drop', { offset: 0.5, fade: 0.02 }); if (quiet('scrap_drop', 0.3)) spot(pos, 'scrap_drop', { volume: 1.1, rate: 0.85 }); if (fine(pos)) eng.deafen(clamp01(1 - pos.distanceTo(cam()) / 16) * 0.5); music.stir(0.08); });
  on('lift:salvage', ({ stage }) => { if (stage === 'warn') unless('lift_salvage', 0.1); });
  /** Three times the plate that switches it off, by nobody: jump. */ on('lift:plating', ({ stage, pos, time = 1 }) => { if (stage !== 'warn' || !fine(pos)) return; const at = pos.clone(); for (const k of [0.02, 0.36, 0.68]) later(k * time, () => put('coil_ping', at, { rate: 0.749, volume: 1.1 })); });
  on('lift:strip', ({ pos }) => { unless('lift_strip', 0.05, fine(pos) ? { pos } : {}); music.stir(0.1); }); on('lift:part', ({ name = '', pos }) => { unless(/foot/.test(name) ? 'lift_foot_break' : 'lift_strip', 0.05, fine(pos) ? { pos } : {}); music.stir(0.25); }); on('lift:foot', ({ on: o, pos }) => { if (o !== false) unless('lift_foot_hold', 0.05, fine(pos) ? { pos } : {}); });
  on('lift:hurt', ({ zone = '', point }) => { if (/core/.test(zone)) spot(point, 'lift_hurt', { rate: 0.8, volume: 1.15 }); else if (Math.random() < 0.7) spot(point, 'lift_hurt', /foot/.test(zone) ? { rate: 1.12 } : {}); }); on('lift:stagger', ({ on: o }) => { if (o) later(0.12, () => { if (!R()?.dying && ['lift_strip', 'lift_foot_break', 'lift_foot_hold', 'lift_drop', 'lift_hurt', 'lift_die'].every((n) => quiet(n, 1.2))) from('lift_hurt', { rate: 0.7, volume: 1.2 }); }); });
  /** Shoot now. Plates and feet are heard being taken; the middle has a sound of its own as long as it is open. */ on('lift:open', ({ name = '', on: o }) => { if (!/core/.test(name)) return; if (o === false) return void kill(own_, 'core', 0.3); later(0.1, () => { if (R()?.open && !R().dying && still(own_.core) && !heard('lift_core_loop')) own_.core = started(from('lift_core_loop', { loop: true, fade: 0.25 }, 'core')); }); });
  /** Both the noise and what it brings down are its own; the music takes notice. */ on('lift:cut', () => music.stir(0.2));
  on('lift:dying', () => { for (const k in own_) kill(own_, k, 0.5); from('lift_die', {}, 'center'); }); on('lift:dead', () => { for (const k in own_) kill(own_, k, 0.8); });
  const hanging = () => { const B = R(), there = here() && !!B && !!(B.active || B.awake) && !B.dead && !B.dying; if (there && still(own_.loop) && !heard('lift_loop')) own_.loop = started(from('lift_loop', { loop: true, fade: 1.5 })); else if (!there && own_.loop) kill(own_, 'loop', 1.2); };

  return {
    telegraph, fired, footing, stretch, playing, /** Is it putting its things down? Then `lift_die` has the noise of it (index.js). */ settling: () => !!R()?.dying,
    update(dt) { if (!here()) { if (hums.size || winds.size || rising.size || Object.values(own_).some(Boolean)) this.reset(); return; } humming(); flying(); needle(dt); buoy(dt); hanging(); setOut(); },
    reset() { for (const m of [hums, rising]) { for (const h of m.values()) h?.stop?.(0.15); m.clear(); } for (const w of winds.values()) w.h?.stop?.(0.15); winds.clear(); cutAt.clear(); for (const k in own_) kill(own_, k, 0.2); for (const o of [wind, going]) for (const k in o) delete o[k]; dev = null; bridge = false; },
  };
}
