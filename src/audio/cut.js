// The Cut in sound: paddles and races, pounds that fall and fill, gates, barges, somebody in the water, the pumps, the legger and the diver, the Receiver, and the sea gate at the end.
// Called by reactions.js, built like air.js: one-shots that a module also starts itself merge within their gap, loops go through `fill` or are looked after here. World positions throughout; every section stands lower than the last.
// Nothing in here acts unless train 8 is on stage, or somebody announces something that only exists down there.
import { Vector3 } from 'three';
import { clamp, damp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _l = new Vector3(), _d = new Vector3();
/** Length of `paddle_rattle` as it was made: it is stretched to the warning. */ const RATTLE = 1.25;
/** Seconds the whole flight goes on coming down after the capstan. */ const HOME = 26;
/** When src/receiver/finale.js starts the jib and the last ticket; a stand-in does not. */ const JIB = 0.9, LAST = 4.9;
/** Metres from which a pound, a leak or a by-wash is worth a voice. */ const POND = 34, LEAK = 11, FALLS = 22;

export function wireCut({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec, still = (h) => !h || h.state === 'done' || h.state === 'end', kill = (o, k, fade = 0.3) => { o[k]?.stop?.(fade); o[k] = null; };
  /** Is there water about? The ice works have it as well, and one swims in it the same way. */ const damp_ = () => ctx.convoy.train === 8 || ctx.convoy.train === 9;
  const here = () => ctx.convoy.train === 8, /** Lark's boathook is out on the Cut and round the Lodestar. */ fetched = () => here() || ctx.convoy.train === 12, keep = (o, k, n, opts) => { if (still(o[k])) { const h = play(n, { loop: true, fade: 0.2, ...opts }); o[k] = h.state ? h : null; } return o[k]; }, fine = (v) => !!v && Number.isFinite(v.x + v.y + v.z), idOf = (p) => (typeof p === 'string' ? p : p?.id) ?? null;
  /** The nearest point to the listener of a rectangle on a platform, at height y. */
  const over = (P, r, y, out) => { P.toLocal(cam(), _l); return P.toWorld(out.set(clamp(_l.x, r[0], r[2]), y, clamp(_l.z, r[1], r[3])), out); };

  // ── gates: the rack, the cough of the culvert, the race down its lane, and the paddle dropping
  const gateOf = (e) => art().gates?.get?.(idOf(e.platform), e.gate) ?? null, key = (e) => `${idOf(e.platform)}/${e.gate}`;
  /** 'platform/gate' -> {P, valve, dir, len, rattle, race} */ const races = new Map();
  const slotOf = (e) => {
    const k = key(e); let s = races.get(k); if (s) return s; const P = plat(e.platform), d = gateOf(e)?.def ?? P?.def?.gates?.find?.((x) => x.id === e.gate) ?? null, m = d && P?.markers?.get?.(d.valve), r = (e.lane ?? d?.lane)?.rect, dir = (e.lane ?? d?.lane)?.dir; if (!P?.toWorld || !m || !r || !dir) return null;
    s = { P, def: d, valve: P.toWorld(m.pos, new Vector3()), dir: P.dirToWorld ? P.dirToWorld(new Vector3(dir[0], 0, dir[1]), new Vector3()) : new Vector3(dir[0], 0, dir[1]), len: Math.abs(dir[0]) > 0.5 ? r[2] - r[0] : r[3] - r[1], rattle: null, race: null }; races.set(k, s); return s;
  };
  /** A race is a line: heard from beside the listener as far as it reaches, but more from its mouth. */ const along = (s, out) => out.copy(s.valve).addScaledVector(s.dir, clamp(_d.subVectors(cam(), s.valve).dot(s.dir), 0, s.len) * 0.75);
  on('paddle:ping', ({ pos }) => { if (!pos) return; put('paddle_ping', pos); music.stir(0.04); });
  on('gate:warn', (e) => { const s = slotOf(e); if (!s || !near(s.valve, 80)) return; const t = Math.max(e.time ?? 0.35, 0.15); s.rattle?.stop?.(0.02); s.rattle = put('paddle_rattle', s.valve, { rate: clamp(RATTLE / t, 0.85, 1.8), volume: e.by === 'player' ? 0.8 : 1.15 }); });
  on('gate:race', (e) => {
    const s = slotOf(e); if (!s) return; if (e.on === false) { if (s.race) { kill(s, 'race', 0.25); put('race_end', along(s, _p)); } return; }
    s.rattle?.stop?.(0.04); s.rattle = null; if (!near(s.valve, 110)) return; put('paddle_gush', s.valve); s.race?.stop?.(0.05); const h = play('race_loop', { pos: along(s, _p), loop: true, fade: 0.12 }); s.race = h.state ? h : null; music.stir(e.by === 'player' ? 0.09 : 0.05);
  });
  /** Whoever clears the gates says nothing: a race that no longer runs is not heard either. */
  const run = () => { for (const [k, s] of races) { if (!s.race && still(s.rattle)) continue; const i = k.indexOf('/'), g = art().gates?.get?.(k.slice(0, i), k.slice(i + 1)); if (s.race) { if (!here() || (g && g.state !== 'running')) kill(s, 'race', 0.2); else s.race.set?.({ pos: along(s, _p), volume: ctx.player?.washed ? 1.3 : 1 }, 0.06); } if (!still(s.rattle) && g && g.state !== 'warn' && g.state !== 'running') { s.rattle.stop?.(0.05); s.rattle = null; } } };

  // ── pounds: from the nearest edge of the water, as long as it moves; then the slap of it being there
  /** 'platform/pound' -> {P, d, h, to} */ const ponds = new Map();
  const pondOf = (e) => { const P = plat(e.platform), d = art().pounds?.get?.(idOf(e.platform), e.pound)?.def ?? P?.def?.pounds?.find?.((x) => x.id === e.pound) ?? null; return P?.toWorld && d ? { P, d } : null; };
  const surface = (s) => art().pounds?.get?.(s.P.id, s.d.id)?.level ?? s.d.low ?? 0;
  /** A leaf that the level lets go of, or takes hold of again. */ const leaf = (s, delay) => { for (const l of s.P.def?.leaves ?? []) { if (!l.pounds?.includes(s.d.id)) continue; const c = s.P.collider?.(l.id); if (c && near(s.P.toWorld(_q.copy(c.center), _q), 34)) { const at = _q.clone(); later(delay, () => put('gate_creak', at)); } } };
  on('pound:move', (e) => { const s = pondOf(e); if (!s) return; const k = `${s.P.id}/${e.pound}`, was = ponds.get(k); was?.h?.stop?.(0.2); const at = over(s.P, s.d.box, surface(s), new Vector3()); if (!near(at, POND)) return void ponds.delete(k); const h = play(e.to === 'high' ? 'pound_rise_loop' : 'pound_fall_loop', { pos: at, loop: true, fade: 0.6, rate: clamp(3 / Math.max(e.time ?? 3, 1), 0.88, 1.12) }); ponds.set(k, Object.assign(s, { h: h.state ? h : null, t: (e.time ?? 3) + 1.5 })); if (e.to === 'high') leaf(s, 0.2); });
  on('pound:level', (e) => { const s = pondOf(e); if (!s) return; const k = `${s.P.id}/${e.pound}`; ponds.get(k)?.h?.stop?.(0.5); ponds.delete(k); const at = over(s.P, s.d.box, surface(s), new Vector3()); if (!near(at, POND)) return; put('pound_level', at, { volume: e.state === 'low' ? 0.8 : 1, rate: e.state === 'low' ? 0.9 : 1 }); if (e.state === 'low') leaf(s, 0.35); });
  const fills = (dt) => { for (const [k, s] of ponds) { if ((s.t -= dt) <= 0 || !here()) { s.h?.stop?.(0.4); ponds.delete(k); continue; } s.h?.set?.({ pos: over(s.P, s.d.box, surface(s), _p) }, 0.1); } };

  // ── what always runs: a by-wash over its lip, two thin jets through a gate that is shut
  const own = { weir: null, leak: null, wade: null, swim: null, under: null, cap: null, home: null, loop: null, suck: null }, pumps = [null, null, null]; let weirAt = null, leakAt = null, look = 0;
  const trickle = (dt) => {
    if ((look -= dt) <= 0) {
      look = 0.4; weirAt = leakAt = null; let bw = FALLS, bl = LEAK; if (here()) for (const P of ctx.convoy.cars) { if (!P.enabled || P.def?.train !== 8) continue; for (const w of P.def.bywash ?? []) { if (w.floor === null) continue; const d = over(P, w.rect, w.floor, _p).distanceTo(cam()); if (d < bw) { bw = d; weirAt = [P, w]; } } for (const g of P.def.gates ?? []) { const p = art().pounds?.get?.(P.id, g.from), m = P.markers?.get?.(g.valve); if (!m || !p || p.state !== 'high') continue; const d = P.toWorld(m.pos, _p).distanceTo(cam()); if (d < bl) { bl = d; leakAt = [P, m.pos]; } } }
    }
    if (weirAt) { const at = over(weirAt[0], weirAt[1].rect, weirAt[1].floor, _p); keep(own, 'weir', 'weir_loop', { pos: at, fade: 0.8 })?.set?.({ pos: at }, 0.2); } else if (own.weir) kill(own, 'weir', 0.8);
    if (leakAt) { const at = leakAt[0].toWorld(leakAt[1], _p); keep(own, 'leak', 'gate_leak_loop', { pos: at, fade: 0.6 })?.set?.({ pos: at }, 0.2); } else if (own.leak) kill(own, 'leak', 0.6);
  };

  // ── barges
  const barge = (n) => ({ barge: id, pos }) => { const at = pos ?? plat(id)?.position; if (at && near(at, 55)) put(n, at); }; on('barge:ground', barge('barge_ground')); on('barge:float', barge('barge_float'));

  // ── the three back-pumps, wherever the art has put them; the hall has them at pumpcase_1..3
  let turning = false; const pumping = () => { const P = here() ? plat('dock') : null, go = !!P?.enabled && !!art().pumps?.active; for (let i = 0; i < 3; i++) { const c = P?.collider?.(`pumpcase_${i + 1}`); if (!c) continue; const at = P.toWorld(_p.copy(c.center), _p); if (go && near(at, 45)) keep(pumps, i, 'cut_pump_loop', { pos: at, platform: P, rate: [1, 0.96, 1.05][i], fade: 1.2 }); else if (pumps[i]) { pumps[i].stop?.(turning && !go ? 0.25 : 0.8); pumps[i] = null; if (turning && !go) { const w = at.clone(); later(0.01 + 0.24 * i, () => put('pump_stop', w, { rate: [1, 0.95, 1.06][i] })); } } } turning = go; };

  // ── somebody in the water
  let wet = 'dry', arm = 0, side = 0; const depth = () => ctx.player?.water?.depth ?? 0;
  on('player:water', ({ state = 'dry' } = {}) => {
    const was = wet; wet = state; if (state === was) return; const v = Math.abs(ctx.player?.body?.vel?.y ?? 0);
    if (state === 'swim' || (state === 'wade' && was === 'dry')) { const k = clamp(0.35 + v / 11, 0.4, 1.25); quiet('washed', 1) && play('water_in', { volume: state === 'wade' ? k * 0.75 : k, rate: 1.12 - 0.16 * k }); arm = 0.5; } else if (state === 'dry') play('water_out', { volume: was === 'swim' ? 1 : 0.55, rate: was === 'swim' ? 1 : 1.08 }); else if (was === 'swim') play('water_out', { volume: 0.45, rate: 1.1 });
  });
  on('player:washed', ({ on: o } = {}) => { if (o === false) return; play('washed'); music.stir(0.12); });
  on('player:overboard', () => { if (!fetched()) return; if (quiet('washed', 2.5)) play('washed', { rate: 0.94 }); music.stir(0.1); }); on('player:caught', () => { if (!fetched()) return; play('boathook'); eng.deafen(0.15); }); on('player:aboard', () => { if (fetched()) play('water_out', { volume: 0.7, rate: 0.95 }); });
  /** A dash in the water is a stroke, and one lands in it instead of on the ground. Returns true when that was all there is to hear. */
  const dashed = () => { if (!ctx.player?.swimming) return false; arm = 0.9; play('swim_stroke', { volume: 1.35, rate: 0.92 }); return true; }, landed = (speed) => { if (depth() < 0.25 || !damp_()) return false; if (quiet('water_in', 0.5) && quiet('washed', 1)) play(speed > 5 ? 'water_in' : 'step_water', { volume: speed > 5 ? clamp(speed / 12, 0.4, 1.1) : 1.3 }); return true; };
  const stepped = (speed) => { if (depth() < 0.12 || !damp_()) return false; play('step_water', { volume: clamp(0.5 + speed / 9, 0.5, 1.2) * (ctx.player?.wading ? 0.6 : 1), rate: ctx.player?.wading ? 0.85 : 1 }); return true; };
  const bathing = (dt) => {
    const P = ctx.player, b = P?.body, v = b ? Math.hypot(b.vel.x, b.vel.z) : 0, live = damp_() && !!P?.alive && !ctx.game.cinematic, swim = live && P.swimming, wade = live && P.wading;
    if (wade) keep(own, 'wade', 'wade_loop', { volume: 0, flat: true })?.set?.({ volume: clamp(v / 3.2, 0, 1.15), rate: 0.85 + 0.09 * v }, 0.15); else if (own.wade) kill(own, 'wade', 0.25);
    if (swim) { keep(own, 'swim', 'swim_loop', { volume: 0, flat: true })?.set?.({ volume: (0.35 + clamp(v / 4.5, 0, 1) * 0.75) * (P.under ? 0.3 : 1), rate: 0.9 + 0.05 * v }, 0.2); if (v > 1.2 && !P.washed && (arm -= dt * clamp(v / 4, 0.5, 1.4)) <= 0) { arm = 0.95; side = 1 - side; play('swim_stroke', { volume: 0.7, rate: side ? 1.03 : 0.95 }); } } else if (own.swim) kill(own, 'swim', 0.25);
    if (live && P.under) { keep(own, 'under', 'under_loop', { flat: true, fade: 0.08 }); eng.deafen(0.55); } else if (own.under) kill(own, 'under', 0.15);
  };

  // ── legger and diver. Fire, hurt and deaths go through the tables in reactions.js
  /** Carried off, or shorted out: heard as it goes, and once. Returns true if that was all there is to hear of this death. */ const swept = new WeakSet(), away = (e, pos) => { if (e) { if (swept.has(e)) return; swept.add(e); } pos ? put('robot_washed', pos) : play('robot_washed', { node: nodeOf(e) }); music.stir(0.07); };
  on('enemy:washed', ({ enemy: e, pos }) => { if (e) away(e, pos ?? null); }); const gone = (e, info, pos) => { hush(e); if (info?.weapon === 'washed') { away(e, pos); return true; } if (info?.weapon !== 'drowned') return false; pos ? put('robot_drown', pos) : play('robot_drown', { node: nodeOf(e) }); music.stir(0.05); return true; };
  /** Leggers that have stood on the water: only those can lose it. */ const skated = new WeakSet(); on('enemy:afloat', ({ enemy: e, on: o, pos }) => { if (!e) return; if (o !== false) return void skated.add(e); if (!skated.has(e)) return; skated.delete(e); pos ? put('legger_strand', pos) : play('legger_strand', { node: nodeOf(e) }); music.stir(0.05); });
  /** diver -> its breath. */ const breath = new Map(), hush = (e) => { if (!e) return; breath.get(e)?.stop?.(0.3); breath.delete(e); drain(`grapnel ${e.id ?? ''}`, 0.1); if (S.grapnel === e) S.grapnel = null; };
  const airOf = (e) => e.floatNode ?? e.rig?.node?.('float') ?? nodeOf(e);
  on('enemy:dive', ({ enemy: e, stage, pos }) => { if (!e) return; const at = (n, o = {}) => (pos ? put(n, pos, o) : play(n, { node: nodeOf(e), ...o })); if (stage === 'down') { if (!pos || near(pos, 45)) at('water_in', { volume: 0.9, rate: 0.78, bus: 'sfx' }); } else if (stage === 'bubbles') { /* they stop, and boil */ breath.get(e)?.set?.({ volume: 1.9, rate: 1.35 }, 0.12); } else if (stage === 'up') { breath.get(e)?.stop?.(0.15); breath.delete(e); at('diver_surface'); music.stir(0.06); } });
  const breathing = () => {
    for (const [e, h] of breath) if (!e.alive || !e.under || still(h)) { if (!e.under || !e.alive) h?.stop?.(0.4); breath.delete(e); }
    if (damp_()) for (const e of ctx.enemies?.list ?? []) { if (e.type !== 'diver' || !e.alive || !e.under || breath.has(e) || breath.size >= 3 || e.air === 'gone') continue; const n = airOf(e); if (!n) continue; const h = play('diver_bubbles_loop', { node: n, loop: true, fade: 0.5 }); if (h.state) breath.set(e, h); }
  };
  on('enemy:hook', ({ enemy: e, stage, pos }) => { if (!e) return; const k = `grapnel ${e.id ?? ''}`; if (stage === 'throw') { S.grapnel = e; pos ? put('diver_heave', pos) : play('diver_heave', { node: nodeOf(e) }); } else if (stage === 'haul') { S.grapnel = e; play('diver_hook', { volume: 0.8, rate: 1.1 }); fill(k, 'diver_chain_loop', { node: nodeOf(e) }); music.stir(0.12); } else if (stage === 'snap') { drain(k, 0.05); if (S.grapnel === e) S.grapnel = null; pos ? put('diver_chain_snap', pos) : play('diver_chain_snap', { node: nodeOf(e) }); } });
  /** The chain that holds the player is a diver's: the coupler's sounds (yard.js) keep out of it. */ S.byGrapnel = (by) => by?.type === 'diver' || (!!S.grapnel && (by === S.grapnel || nodeOf(by) === nodeOf(S.grapnel)));
  on('player:tether', ({ on: o, by } = {}) => { const e = S.grapnel; if (o === false && e && S.byGrapnel(by ?? e)) { drain(`grapnel ${e.id ?? ''}`, 0.12); later(0.05, () => { if (S.grapnel === e) S.grapnel = null; }); } });
  /** Returns true when the wind-up has been given its sound. */
  const telegraph = (e, kind) => { const n = nodeOf(e); if (e.type === 'legger') { play('robot_servo', { node: n, rate: 1.7, volume: 1.4 }); return true; } if (e.type !== 'diver') return false; if (/boil/.test(kind)) breath.get(e)?.set?.({ volume: 1.9, rate: 1.35 }, 0.12); else play('robot_servo', { node: n, rate: /heave|throw/.test(kind) ? 0.58 : 0.72, volume: 3 }); return true; };
  /** The grapnel says itself that it is thrown. */ const fired = (e, weapon) => { if (e.type !== 'diver') return false; if (/melee|hook|gaff|swing/.test(weapon)) play('diver_hook', { node: nodeOf(e) }); return true; };
  const footing = (e) => (e.type === 'diver' ? 'diver_step' : e.type === 'legger' ? (e.afloat ? 'legger_step_water' : 'legger_step_dry') : null);

  // ── the Receiver. It plays its siren, its winches, the slewing, the tags as they leave, the flood, its doors and the jib itself; the rest follows from what it announces
  const T = () => ctx.receiver, joint = (...names) => { const r = T()?.rig; for (const n of names) { let o = r?.loc?.[n]; if (!o) try { o = r?.get?.(n); } catch { /* no such joint */ } if (o?.matrixWorld) return o; } return null; };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j, 'center'); return play(n, node ? { ...o, node } : fine(T()?.center) ? { ...o, pos: T().center } : o); }, spot = (pos, n, o = {}, ...j) => (pos ? put(n, pos, o) : from(n, o, ...j));
  /** Only if nobody has played it within `wait` seconds from now. */ const unless = (n, wait, o = {}, ...j) => { const t = now(); later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 0.5) from(n, o, ...j); }); };
  on('receiver:start', () => { const t = now(); later(1.5, () => { if ((eng.last.get('receiver_horn') ?? -99) < t - 14) from('receiver_horn', {}, 'horn'); }); });
  on('receiver:phase', ({ phase }) => { if (phase > 1) { later(0.35, () => from('receiver_ticket', { volume: 1.2 }, 'printer')); music.stir(0.3); } if (phase !== 2) kill(own, 'suck', 0.8); });
  /** What it prints it takes. */ on('receiver:tag', () => from('receiver_ticket', {}, 'printer', 'eyes')); on('receiver:lift', ({ pos }) => { const at = pos?.clone?.() ?? null, t = now(); later(0.12, () => { if ((eng.last.get('receiver_lift') ?? -99) < t - 0.5) spot(at, 'receiver_lift'); }); });
  /** Attack names are matched loosely. */
  on('receiver:attack', ({ name = '', stage, time = 1, pos, gap }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', lean = (o = {}) => later(0.03, () => quiet('receiver_servo', 0.3) && from('receiver_servo', o)), jar = (r, k) => { const d = pos?.distanceTo?.(cam()) ?? 99; if (d < r) eng.deafen(k * (1 - d / r)); }; if (go) music.stir(0.05);
    if (is(/^lot/)) { if (tele) lean(); else if (go) { spot(pos, 'receiver_lot_down'); jar(8, 0.35); } }
    else if (is(/sweep/)) { /* it goes by in less than half a second, and is heard coming: the peak of the sound lies 0.9 s in */ if (tele) { lean({ rate: 0.92 }); if (time > 0.8) later(time - 0.45, () => !T()?.dying && from('receiver_sweep', { rate: 1.3 }, 'fly', 'tip')); } else if (go && quiet('receiver_sweep', 1)) spot(pos, 'receiver_sweep', { rate: clamp(1.3 / Math.max(time, 0.5), 0.7, 1.3) }); }
    else if (is(/grab/)) { if (tele) from('receiver_grab_open', {}, 'grab', 'tip'); else if (go && time > 0.5) spot(pos, 'receiver_sweep', { rate: clamp(1.4 / Math.max(time, 0.5), 0.75, 1.4), volume: 1.1 }); else if (go) { spot(pos, 'receiver_grab_slam'); jar(8, 0.4); } }
    else if (is(/ring/)) { if (tele) unless('receiver_tag', 0.1, {}, 'eyes'); else if (go) { const c = (gap ?? pos ?? T()?.center ?? cam()).clone(); for (let i = 0; i < 3; i++) later(0.02 + i * 0.09, () => put('receiver_tag_burn', _p.copy(c).add(_q.set(Math.sin(i * 2.1) * 5, 0, Math.cos(i * 2.1) * 5)), { volume: 0.8 })); } }
    else if (is(/tag/)) { if (tele) unless('receiver_tag', Math.max(0.15, time - 0.1), {}, 'eyes'); else if (go && pos) { if (time > 0) put('receiver_tag_burn', pos, { rate: clamp(3 / Math.max(time, 1), 0.85, 1.4) }); else put('imp_water', pos, { volume: 2 }); } }
    else if (is(/flood/)) { if (tele) unless('receiver_flood', 0.15); else if (go) { const at = pos?.clone?.() ?? null, t = now(); later(0.12, () => { if ((eng.last.get('receiver_scupper') ?? -99) < t - 0.5) spot(at, 'receiver_scupper'); }); } }
    else if (is(/rage/)) { if (go) from('receiver_servo', { rate: 1.15, volume: 1.3 }); } else if (is(/crew|call/)) { if (go) from('receiver_ticket', { volume: 0.8 }, 'printer'); } else if (tele) lean();
  });
  on('receiver:lock', ({ on: o, pos }) => spot(pos, 'receiver_lock', o === false ? { volume: 0.5, rate: 1.22 } : {}));
  /** Shoot now. An engine says so with its governor, the house with its doors, a sea-cock with the water running off it. */
  on('receiver:open', ({ name = '', on: o, pos }) => { if (/pump|engine/.test(name)) { if (o !== false) spot(pos, 'receiver_governor'); else if (!T()?.dying) spot(pos, 'receiver_lock', { rate: 0.85, volume: 0.6 }); } else if (/drum|core/.test(name)) { if (o !== false) unless('receiver_house_open', 0.15, {}, 'house_mouth', 'drum_c'); else if (!T()?.dying) spot(pos, 'receiver_grab_open', { rate: 0.85, volume: 0.6 }); } else if (o !== false) spot(pos, 'water_out', { volume: 2, rate: 0.72 }); });
  on('receiver:hurt', ({ zone = '', point }) => { if (/drum|core/.test(zone)) spot(point, 'receiver_drum_hit'); else if (/cock|pump|engine/.test(zone) || Math.random() < 0.6) spot(point, 'receiver_hurt'); });
  on('receiver:part', ({ name = '', pos }) => { spot(pos, /cock/.test(name) ? 'receiver_cock_break' : 'receiver_pump_break'); music.stir(0.25); }); on('receiver:tank', ({ pos } = {}) => { const at = pos?.clone?.() ?? null, t = now(); later(0.12, () => { if ((eng.last.get('receiver_tank') ?? -99) < t - 0.5) spot(at, 'receiver_tank'); }); music.stir(0.15); });
  /** In phase three it is staggered every time it pays out, and has a sound for that. */ on('receiver:stagger', ({ on: o }) => { if (!o || T()?.phase === 3) return; later(0.12, () => { if (T()?.dying || ['receiver_cock_break', 'receiver_pump_break', 'receiver_tank', 'receiver_die'].some((n) => !quiet(n, 1.2))) return; from('receiver_hurt', { rate: 0.72, volume: 1.3 }); }); });
  on('receiver:dying', () => { kill(own, 'loop', 1); kill(own, 'suck', 0.5); from('receiver_die', {}, 'drum_c'); unless('receiver_jib_down', JIB + 0.2, {}, 'knuckle', 'tip'); const t = now(); later(LAST + 0.7, () => { if ((eng.last.get('receiver_ticket') ?? -99) < t + 1) from('receiver_ticket', {}, 'printer', 'eyes'); }); }); on('receiver:dead', () => { kill(own, 'loop', 1); kill(own, 'suck', 0.5); });
  const standing = () => {
    const R = T(), there = here() && !!R && !!(R.active || R.awake) && !R.dead && !R.dying; if (there && still(own.loop) && !heard('receiver_loop')) { const h = from('receiver_loop', { loop: true, fade: 1.5 }); own.loop = h.state ? h : null; } else if (!there && own.loop) kill(own, 'loop', 1.2);
    const suck = there && R.active && R.phase === 2; if (suck && still(own.suck) && !heard('receiver_suction_loop')) { const m = plat('harbour')?.markers?.get?.('suction'), h = play('receiver_suction_loop', { ...(m ? { pos: plat('harbour').toWorld(m.pos, new Vector3()) } : { pos: R.center }), loop: true, fade: 1.2 }); own.suck = h.state ? h : null; } else if (!suck && own.suck) kill(own, 'suck', 0.8);
  };

  // ── the capstan: round it goes, the sea gate, and then nine basins going home past whoever stands there
  let home = 0; on('capstan:pull', ({ pos, seconds = 6 } = {}) => {
    const at = pos?.clone?.() ?? null, P = plat('harbour'), c = P?.collider?.('leaf_sea'), gate = c ? P.toWorld(new Vector3().copy(c.center), new Vector3()) : at; const say = (n, o = {}) => (at ? put(n, at, o) : play(n, o)); say('capstan_pawl'); const h = play('capstan_loop', { ...(at ? { pos: at } : {}), loop: true, fade: 0.3 }); own.cap = h.state ? h : null; later(seconds, () => { kill(own, 'cap', 0.2); say('capstan_pawl', { volume: 1.2, rate: 0.9 }); });
    later(0.9, () => (gate ? put('sea_gate_open', gate) : play('sea_gate_open'))); later(3.4, () => { if (!here()) return; const r = play('flight_run_loop', { ...(gate ? { pos: gate } : {}), loop: true, fade: 3 }); own.home = r.state ? r : null; home = HOME; });
  });
  const homeward = (dt) => { if (own.home && ((home -= dt) <= 0 || !here())) kill(own, 'home', here() ? 9 : 1.5); };

  // ── what the score wants to know: how full the Receiver's basin is
  let full = 1; const score = (dt) => { const p = here() ? art().pounds?.get?.('harbour', 'h1') : null, k = p && Number.isFinite(p.level) ? clamp((p.level - p.def.low) / Math.max(p.def.high - p.def.low, 0.1), 0, 1) : 1; full = damp(full, k, 2.5, dt); music.gate?.('basin', full); };

  return {
    telegraph, fired, gone, footing, stepped, landed, dashed,
    update(dt) { score(dt); if (!damp_() && !races.size && !ponds.size && !breath.size && !turning && !Object.values(own).some(Boolean)) return; run(); fills(dt); trickle(dt); pumping(); bathing(dt); breathing(); standing(); homeward(dt); },
    reset() { for (const s of races.values()) { s.rattle?.stop?.(0.05); kill(s, 'race', 0.1); } races.clear(); for (const s of ponds.values()) s.h?.stop?.(0.1); ponds.clear(); for (const h of breath.values()) h?.stop?.(0.1); breath.clear(); for (const k of Object.keys(own)) kill(own, k, 0.2); for (let i = 0; i < 3; i++) { pumps[i]?.stop?.(0.2); pumps[i] = null; } turning = false; weirAt = leakAt = null; look = home = arm = 0; wet = 'dry'; full = 1; S.grapnel = null; },
  };
}
