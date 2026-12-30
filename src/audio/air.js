// The Underwriter in sound: the skiff, going over the side, gas cells and their jets, gusts, ballast, gun blisters, the rigger and the adjuster, the balance itself, the settling valve.
// Called by reactions.js, built like pit.js: one-shots that a module also starts itself merge within their gap, loops go through `fill` or are looked after here. World positions throughout; the sections stand at different heights.
// Nothing in here acts unless train 7 is on stage, or somebody announces something that only exists up there.
import { Vector3 } from 'three';
import { clamp, damp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _l = new Vector3(), _d = new Vector3();
/** Seconds a bang takes to come up from the street: 400 m at 343 m/s. */ const UP = 400 / 343;
/** Seconds into underwriter:dying at which the beam comes level (src/underwriter/finale.js). */ const LEVEL = 7.6;
/** Metres upwind of the listener from which a gust is heard: it has a side it comes from. */ const UPWIND = 6;

export function wireAir({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec, still = (h) => !h || h.state === 'done' || h.state === 'end', kill = (o, k, fade = 0.3) => { o[k]?.stop?.(fade); o[k] = null; };
  const here = () => ctx.convoy.train === 7, start = (s, k, n, o) => { if (still(s[k])) { const h = play(n, { loop: true, fade: 0.2, volume: 0, ...o }); s[k] = h.state ? h : null; } return s[k]; };
  const skiff = () => ctx.convoy.skiff ?? null, fine = (v) => !!v && Number.isFinite(v.x + v.y + v.z);

  // ── the skiff. On her deck she is a bed (beds.js); from a landing one hears her fans
  const own = { fan: null, fall: null, gas: null, loop: null }; const aboard = (n, o = {}) => { const K = skiff(); if (!K?.platform?.position || K.state === 'hidden') return; put(n, _p.copy(K.platform.position).setY(K.platform.position.y + 0.8), { platform: K.platform, ...o }); };
  on('skiff:dock', () => { aboard('skiff_dock'); later(0.45, () => skiff()?.state === 'docked' && aboard('skiff_gate')); });
  on('skiff:leave', () => { aboard('skiff_gate', { rate: 0.94 }); aboard('skiff_leave', { delay: 0.2 }); music.stir(0.02); }); on('skiff:go', () => aboard('skiff_leave', { volume: 0.65, rate: 1.06 }));
  const fans = () => { const K = skiff(), out = here() && !!K && K.state !== 'hidden' && !K.aboard && !ctx.game.cinematic && !S.skiff; if (!out) return kill(own, 'fan', 0.4); const v = clamp((K.speed ?? 0) / 9, 0, 1.2); start(own, 'fan', 'skiff_loop', { platform: K.platform, fade: 0.5 })?.set?.({ volume: 0.4 + 0.35 * v, rate: 0.9 + 0.12 * v }, 0.3); };

  // ── over the side
  on('player:overboard', () => { if (!here()) return; play('overboard'); own.fall?.stop?.(0.05); own.fall = play('fall_air_loop', { loop: true, fade: 0.25, flat: true }); music.stir(0.1); });
  const landed = (fade) => kill(own, 'fall', fade); on('player:caught', () => { landed(0.06); if (here()) { play('skiff_catch'); eng.deafen(0.18); } }); on('player:aboard', () => landed(0.1)); on('player:death', () => landed(0.2));

  // ── gas cells. The whistle is cut off by the jet, and the jet by its valve: it does not fade, it stops
  const cellOf = (e) => art().cells?.get?.(plat(e.platform)?.id ?? e.platform, e.cell) ?? null, key = (e) => `${plat(e.platform)?.id ?? e.platform}/${e.cell}`;
  /** cell -> {c, P, valve, dir, len, whistle, jet, fill} */ const gas = new Map();
  const cellAt = (e, out = new Vector3()) => { const c = cellOf(e), P = plat(e.platform), b = (c?.def ?? P?.def?.cells?.find?.((x) => x.id === e.cell))?.box; if (!P) return null; if (b) return P.toWorld(out.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), out); const s = gas.get(key(e)); return s?.valve ? out.copy(s.valve) : null; };
  const slotOf = (e) => {
    const k = key(e); let s = gas.get(k); if (s) return s; const P = plat(e.platform), c = cellOf(e), d = c?.def ?? P?.def?.cells?.find?.((x) => x.id === e.cell) ?? null, m = P?.markers?.get?.(d?.valve), r = d?.lane?.rect, dir = d?.lane?.dir; if (!m || !r) return null;
    s = { P, valve: P.toWorld(m.pos, new Vector3()), dir: P.dirToWorld ? P.dirToWorld(new Vector3(...dir), new Vector3()) : new Vector3(...dir), len: Math.abs(dir[0]) > 0.5 ? r[2] - r[0] : Math.abs(dir[2]) > 0.5 ? r[3] - r[1] : 3, whistle: null, jet: null, fill: null }; gas.set(k, s); return s;
  };
  /** A jet is a line, not a point: heard from beside the listener as far as it reaches, but always more from its valve. */ const along = (s, out) => out.copy(s.valve).addScaledVector(s.dir, clamp(_d.subVectors(cam(), s.valve).dot(s.dir), 0, s.len) * 0.6);
  on('cell:ping', ({ pos }) => { if (!pos) return; put('panel_ping', pos); music.stir(0.04); });
  on('cell:warn', (e) => { const s = slotOf(e); if (!s || !near(s.valve, 90)) return; const t = Math.max(e.time ?? 0.35, 0.15), P = s.P; if (e.by === 'player') { const c = cellOf(e), m = (c?.def?.panels ?? []).map((n) => P.markers?.get?.(n)).filter(Boolean).map((x) => P.toWorld(x.pos, new Vector3())).sort((a, b) => a.distanceToSquared(cam()) - b.distanceToSquared(cam()))[0]; if (m) put('panel_tear', m); } s.whistle?.stop?.(0.02); s.whistle = put('gas_whistle', s.valve, { rate: clamp(1.25 / t, 0.85, 1.7), volume: e.by === 'player' ? 0.8 : 1.15 }); });
  on('cell:jet', (e) => {
    const s = slotOf(e); if (!s) return; if (e.on === false) { if (s.jet) { kill(s, 'jet', 0.012); put('gas_jet_end', s.valve, e.kind === 'riser' ? { rate: 0.85, volume: 0.8 } : {}); } return; }
    s.whistle?.stop?.(0.03); s.whistle = null; if (!near(s.valve, 130)) return; s.jet?.stop?.(0.02); const h = put(e.kind === 'riser' ? 'riser_loop' : 'gas_jet_loop', along(s, _p), { loop: true, fade: 0.02 }); s.jet = h.state ? h : null; const at = cellAt(e); if (at && near(at, 60)) later(0.18, () => put('cell_sag', at, { volume: e.kind === 'flank' || e.kind === 'jet' ? 0.6 : 1 })); music.stir(e.by === 'player' ? 0.09 : 0.05);
  });
  /** A cell that has let go again because somebody stood in it is slack a second time: the net does not fall twice. */ on('cell:slack', (e) => { const s = gas.get(key(e)); if (s) kill(s, 'fill', 0.2); if (e.kind !== 'net' || (e.time ?? 9) < 2) return; const at = cellAt(e); if (at && near(at, 50)) put('net_down', at); });
  on('cell:fill', (e) => { const s = slotOf(e), at = s && cellAt(e); if (!at || !near(at, 45)) return; s.fill?.stop?.(0.1); s.fill = put('cell_fill_loop', at, { loop: true, fade: 0.4, volume: e.kind === 'jet' || e.kind === 'flank' ? 0.6 : 1 }); });
  on('cell:full', (e) => { const s = gas.get(key(e)); if (!s) return; if (s.fill) { const at = cellAt(e); if (at) put('cell_full', at); } kill(s, 'fill', 0.15); });
  /** Whoever clears the cells says nothing: a jet that no longer blows is not heard either. */
  const jets = () => { for (const [k, s] of gas) { if (!s.jet && !s.fill && still(s.whistle)) continue; const [id, cell] = k.split('/'), c = art().cells?.get?.(id, cell); if (s.jet) { if (c && c.state !== 'venting') kill(s, 'jet', 0.012); else s.jet.set?.({ pos: along(s, _p), volume: ctx.player?.blown === 'jet' || ctx.player?.blown === 'riser' ? 1.25 : 1 }, 0.05); } if (s.fill && c && c.state !== 'filling') kill(s, 'fill', 0.15); if (s.whistle && c && c.state !== 'warn' && c.state !== 'venting') { s.whistle.stop?.(0.05); s.whistle = null; } } };

  // ── gusts: heard from the side they come from, along the lane, wherever the listener is
  /** 'platform/gust' -> {P, rect, dir, warn, blow, flags} */ const lanes = new Map();
  const windAt = (g, out) => { g.P.toLocal(cam(), _l); const [x0, z0, x1, z1] = g.rect; out.set(clamp(_l.x, x0, x1), _l.y, clamp(_l.z, z0, z1)); return g.P.toWorld(out, out).addScaledVector(g.dir, -UPWIND); };
  const hem = (g) => { let best = null, bd = 1e9; for (const m of g.P.markersOf?.('streamer') ?? []) { if (m.pos.z < g.rect[1] - 2 || m.pos.z > g.rect[3] + 2) continue; const w = g.P.toWorld(m.pos, _q), d = w.distanceToSquared(cam()); if (d < bd) { bd = d; (best ??= new Vector3()).copy(w); } } return best ?? windAt(g, new Vector3()); };
  on('gust:warn', (e) => { const P = plat(e.platform), rect = e.rect ?? P?.def?.gusts?.find?.((x) => x.id === e.gust)?.rect; if (!P?.toLocal || !rect || !e.dir) return; const k = `${P.id}/${e.gust}`, was = lanes.get(k); if (was) for (const n of ['warn', 'blow', 'flags']) kill(was, n, 0.1); const g = { P, rect, dir: e.dir.clone(), warn: null, blow: null, flags: null }; lanes.set(k, g); const at = windAt(g, new Vector3()); if (!near(at, 60)) return; g.warn = put('gust_warn', at, { rate: clamp(1.45 / Math.max(e.time ?? 1.4, 0.4), 0.8, 1.5) }); g.flags = play('streamer_flap_loop', { pos: hem(g), loop: true, fade: 0.7 }); });
  on('gust:blow', (e) => { const g = lanes.get(`${plat(e.platform)?.id ?? e.platform}/${e.gust}`); if (!g) return; if (e.on === false) { kill(g, 'blow', 0.7); kill(g, 'flags', 1.1); lanes.delete(`${g.P.id}/${e.gust}`); return; } kill(g, 'warn', 0.25); const at = windAt(g, new Vector3()); if (!near(at, 60)) return; g.blow = play('gust_loop', { pos: at, loop: true, fade: 0.15 }); });
  const winds = () => { for (const [k, g] of lanes) { const [id, gust] = k.split('/'), s = art().gusts?.get?.(id, gust)?.state; if (s === 'still' || !here()) { for (const n of ['warn', 'blow', 'flags']) kill(g, n, 0.5); lanes.delete(k); continue; } g.blow?.set?.({ pos: windAt(g, _p), volume: ctx.player?.blown === 'gust' ? 1.3 : 1 }, 0.08); } };

  // ── ballast, blisters
  /** block -> its whistle */ const falling = new Map();
  on('ballast:warn', ({ pos }) => { if (pos && near(pos, 90)) put('ballast_doors', pos); });
  on('ballast:fall', ({ block, pos }) => { const p = pos ?? block?.pos; if (!p || !near(p, 110)) return; put('ballast_drop', p); if (block?.pos && near(p, 60)) falling.set(block, play('ballast_whistle', { pos: p, delay: 0.1 })); });
  on('ballast:hit', ({ pos, hits }) => { if (!pos) return; for (const [b, h] of falling) if (b.gone || b.pos === pos || b.pos.distanceTo(pos) < 4) { h.stop?.(0.03); falling.delete(b); } put('ballast_hit', pos, { platform: skiff()?.platform }); const d = pos.distanceTo(cam()); if (d < 8) eng.deafen(0.6 * (1 - d / 8)); music.stir(0.1 + 0.06 * Math.min(hits ?? 0, 2)); });
  /** On the town. From up here it is the smallest bang there is, and it is late. */
  on('ballast:land', ({ pos }) => { if (!pos) return; const d = pos.distanceTo(cam()); if (cam().y - pos.y > 150) play('ballast_land_far', { pos, delay: clamp((UP * d) / 400, 0.9, 1.5) }); else if (d < 400) play('ballast_hit', { pos, rate: 0.8, delay: d / 343 }); });
  const blocks = () => { for (const [b, h] of falling) { if (still(h) || b.gone || b.pos.y < cam().y - 60) { h.stop?.(0.3); falling.delete(b); } else h.set?.({ pos: b.pos }, 0.03); } };
  on('blister:state', ({ state, pos }) => { if (!pos || !near(pos, 80)) return; if (state === 'open') put('blister_open', pos); else if (state === 'shut') put('blister_shut', pos); }); on('blister:fire', ({ pos }) => pos && put('blister_fire', pos));
  on('blister:dead', ({ pos }) => { if (pos) put('blister_burst', pos); music.stir(0.12); });

  // ── the valve, and the way down: one breath, until the ship has sat down or is gone
  on('settle:pull', ({ pos } = {}) => { pos ? put('settle_valve', pos) : play('settle_valve'); const at = pos?.clone?.() ?? null; later(2.3, () => { kill(own, 'gas', 0.1); const h = play('settle_gas_loop', { ...(at ? { pos: at } : {}), loop: true, fade: 1.6 }); own.gas = h.state ? h : null; }); });
  const settling = () => { if (own.gas && (!here() || !quiet('ship_settle', 5))) kill(own, 'gas', 5); };

  // ── rigger and adjuster. Fire, hurt, steps and deaths go through the tables in reactions.js
  const over = new WeakSet(); /** Off the edge: heard as it goes, and once. Returns true if that was all there is to hear of this death. */ const gone = (e, info, pos) => { if (info?.weapon !== 'overboard' && !over.has(e)) return false; if (e && !over.has(e)) { over.add(e); pos ? put('robot_overboard', pos) : play('robot_overboard', { node: nodeOf(e) }); } return true; };
  on('enemy:overboard', ({ enemy: e, pos }) => { if (!e || over.has(e)) return; over.add(e); const p = pos ?? null; p ? put('robot_overboard', p) : play('robot_overboard', { node: nodeOf(e) }); music.stir(0.08); });
  on('enemy:line', ({ enemy: e, stage, pos }) => { const at = (n, o = {}) => (pos ? put(n, pos, o) : play(n, { node: nodeOf(e), ...o })); if (stage === 'clip') { if (!pos || near(pos, 50)) at('rigger_clip'); } else if (stage === 'swing') { drain(e, 0.05); play('rigger_swing', { node: nodeOf(e) }); } else if (stage === 'cut') { drain(e, 0.05); at('rigger_cut'); music.stir(0.04); } });
  on('enemy:block', ({ enemy: e, stage, pos }) => { if (e?.type === 'mason') return; /* he throws salt: minster.js */ const at = (n) => (pos ? put(n, pos) : play(n, { node: nodeOf(e) })); if (stage === 'lift') at('adjuster_lift'); else if (stage === 'throw') play('adjuster_heave', { node: nodeOf(e) }); else if (stage === 'break') { at('adjuster_block_break'); music.stir(0.05); } });
  /** Where a thrown block comes down. The Underwriter's own are set down, and it says so itself. */ on('projectile:hit', ({ p, point }) => { if (p?.kind === 'saltblock' && p.source !== 'underwriter' && point && near(point, 70)) put('adjuster_block_break', point, { rate: 0.92 }); });
  /** Returns true when the wind-up has been given its sound. */
  const telegraph = (e, kind, time) => {
    const n = nodeOf(e); if (e.type === 'rigger') { if (/swing/.test(kind)) { fill(e, 'rigger_reel_loop', { node: n, rate: clamp(0.6 / Math.max(time, 0.2), 0.8, 1.4) }); later(time + 0.15, () => drain(e, 0.08)); } else play('robot_servo', { node: n, rate: 1.75, volume: 1.4 }); return true; } if (e.type !== 'adjuster') return false;
    play('robot_servo', { node: n, rate: /heave|throw/.test(kind) ? 0.55 : 0.7, volume: 3 }); return true;
  };
  /** The heave has been announced as the block leaves; a swing is played by src/enemies, and only filled in when nobody does. */
  const fired = (e, weapon) => { if (e.type === 'rigger' && /swing|kick|melee/.test(weapon)) { play('melee_hit', { node: nodeOf(e), volume: 0.8 }); return true; } if (e.type !== 'adjuster') return false; if (/melee|swing/.test(weapon)) later(0.05, () => quiet('adjuster_swing', 0.6) && play('adjuster_swing', { node: nodeOf(e) })); return true; };

  // ── the Underwriter. It plays its servos, the block as it leaves, the hum of a sweep, the hiss of the wax, pans that slam and fall, the lantern, its bell and `writer_level` itself; the rest follows from what it announces
  const T = () => ctx.underwriter, joint = (...names) => { const r = T()?.rig; for (const n of names) { let o = r?.loc?.[n]; if (!o) try { o = r?.get?.(n); } catch { /* no such joint */ } if (o?.matrixWorld) return o; } return r?.root?.matrixWorld ? r.root : null; };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j, 'center'); return play(n, node ? { ...o, node } : fine(T()?.center) ? { ...o, pos: T().center } : o); }, spot = (pos, n, o = {}, ...j) => (pos ? put(n, pos, o) : from(n, o, ...j));
  /** Only if nobody has played it within `wait` seconds from now. */ const unless = (n, wait, o = {}, ...j) => { const t = now(); later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 0.5) from(n, o, ...j); }); };
  const lost = new Set(); on('underwriter:start', () => { lost.clear(); const t = now(); later(1.5, () => { if ((eng.last.get('writer_horn') ?? -99) < t - 14) from('writer_horn', {}, 'horn'); }); });
  on('underwriter:phase', ({ phase }) => { drain('w beam', 0.3); if (phase > 1) { later(0.6, () => quiet('writer_horn', 8) && from('writer_horn', { volume: 0.85 }, 'horn')); music.stir(0.3); } if (phase === 3) unless('writer_lantern_down', 1.5, {}, 'head'); });
  /** Attack names are matched loosely. */
  on('underwriter:attack', ({ name = '', stage, time = 1, pos, ring, cause }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', end = stage === 'end', lean = (o = {}) => later(0.03, () => quiet('writer_servo', 0.3) && from('writer_servo', o)); if (go) music.stir(0.05);
    if (is(/block/)) { if (tele) lean(); else if (go) { spot(pos, 'writer_block'); const d = pos?.distanceTo?.(cam()) ?? 99; if (d < 8) eng.deafen(0.35 * (1 - d / 8)); } }
    else if (is(/sweep|beam/)) { if (tele) lean({ volume: 0.9 }); else if (go) { const node = joint('beam', 'center'); is(/beam/) && node ? from('writer_sweep', { node, rate: 0.86, volume: 1.15 }) : spot(pos, 'writer_sweep', { rate: clamp(0.9 / Math.max(time, 0.4), 0.8, 1.35) }); fill('w beam', 'writer_beam_loop', () => (node ? { node } : { pos })); } else if (end) drain('w beam', 0.4); }
    else if (is(/stamp|wax/)) { if (go && ring) { const p = (pos ?? T()?.center ?? cam()).clone(); for (let i = 0; i < 4; i++) later(0.02 + i * 0.12, () => put('writer_stamp', _p.copy(p).add(_q.set(Math.sin(i * 1.9) * 4, 0, Math.cos(i * 1.9) * 4)), { volume: 0.85 })); } else if (go) { spot(pos, 'writer_stamp'); const at = pos?.clone?.(); later(0.12, () => at && quiet('writer_wax_hiss', 0.3) && put('writer_wax_hiss', at)); } }
    else if (is(/door/)) { if (tele) lean({ rate: 0.85, volume: 0.8 }); else if (go) spot(pos, 'writer_doors'); }
    else if (is(/fan/)) { if (tele) lean({ rate: 1.2, volume: 0.8 }); else if (go) { const at = joint('wax', 'eyes'), n = clamp(Math.round(time / 0.36), 1, 4); for (let i = 0; i < n; i++) later(0.01 + i * 0.36, () => !T()?.dying && (at ? play('writer_fan', { node: at }) : spot(pos, 'writer_fan'))); } }
    else if (is(/vent|gas/)) { /* the cell says so itself */ } else if (is(/open/)) { if (go && cause === 'gas') from('writer_hurt', { rate: 0.7, volume: 1.4 }, 'head'); } else if (is(/rage/)) { if (go) from('writer_tip', { rate: 1.18, volume: 0.6 }); } else if (is(/crew|call/)) { if (go) lean({ rate: 1.15, volume: 0.6 }); }
    else if (tele) lean();
  });
  /** A side goes down, and the waltz with it. */ on('underwriter:tip', ({ side, pos }) => { spot(pos, 'writer_tip'); if ((T()?.phase ?? 1) < 2) { const at = pos?.clone?.(), t = now(); later(2.6, () => { if (!T()?.dying && (eng.last.get('writer_pan_slam') ?? -99) < t) spot(at, 'writer_pan_slam'); }); } music.tip?.(/^l/i.test(`${side}`) || side < 0 ? -1 : 1); music.stir(0.12); });
  on('underwriter:lock', ({ on: o, pos }) => spot(pos, 'writer_lock', o === false ? { volume: 0.5, rate: 1.22 } : {}));
  /** Shoot now. The seal says so with its own sound; links and doors with the bolt drawn back. */
  on('underwriter:open', ({ name = '', on: o, pos, time }) => { if (/seal|head|core/.test(name)) { if (o !== false) spot(pos, 'writer_open'); else if (!T()?.dying) spot(pos, 'writer_lock', { rate: 0.8, volume: 0.7 }); } else if (time !== Infinity) spot(pos, 'writer_lock', o === false ? { volume: 0.45, rate: 0.85 } : { volume: 1.3, rate: 1.4 }); });
  on('underwriter:hurt', ({ zone = '', point }) => { const core = /seal|core/.test(zone); if (!core && Math.random() > 0.6) return; if (/seal/.test(zone) || (core && T()?.phase === 3)) spot(point, 'writer_seal_hit'); else spot(point, 'writer_hurt', { volume: core ? 1.15 : 0.85 }); });
  on('underwriter:part', ({ name = '', pos }) => {
    lost.add(name); if (/door/.test(name)) spot(pos, 'writer_door_break'); else if (/seal|core/.test(name)) spot(pos, 'writer_link_break', { rate: 0.8, volume: 1.1 }); else if (/^pan/.test(name)) unless('writer_pan_fall', 0.4, {}, name); else spot(pos, 'writer_link_break');
    const s = /^link_([lr])/.exec(name)?.[1]; if (s && lost.has(`link_${s}1`) && lost.has(`link_${s}2`)) unless('writer_pan_fall', 0.7, {}, `pan_${s}`); music.stir(0.25);
  });
  /** In phase three it is staggered every time it waits for the wax, and has a sound for that. */ on('underwriter:stagger', ({ on: o }) => { if (!o || T()?.phase === 3) return; later(0.12, () => { if (T()?.dying || ['writer_link_break', 'writer_door_break', 'writer_tip', 'writer_pan_slam', 'writer_die'].some((n) => !quiet(n, 1.2))) return; from('writer_hurt', { rate: 0.72, volume: 1.3 }); }); });
  on('underwriter:dying', () => { drain('w beam', 0.3); kill(own, 'loop', 1); from('writer_die'); unless('writer_level', LEVEL + 0.5); }); on('underwriter:dead', () => { kill(own, 'loop', 1); drain('w beam', 0.5); });
  const hanging = () => { const D = T(), there = here() && !!D && !!(D.active || D.awake) && !D.dead && !D.dying; if (there && still(own.loop) && !heard('writer_loop')) { const h = from('writer_loop', { loop: true, fade: 1.5 }); own.loop = h.state ? h : null; } else if (!there && own.loop) kill(own, 'loop', 1.2); };

  // ── what the score wants to know: is one on her deck, is one outside
  let deck = 0, open = 1; const score = (dt) => { const K = skiff(); deck = damp(deck, here() && K?.aboard ? 1 : 0, 1.4, dt); const P = ctx.player?.body?.platform; open = damp(open, here() && P?.id === 'keel' ? 0.22 : 1, 0.8, dt); music.gate?.('skiff', deck); music.gate?.('open', open); };

  return {
    telegraph, fired, gone,
    update(dt) { score(dt); if (!here() && !gas.size && !lanes.size && !falling.size && !own.gas && !own.loop && !own.fan && !own.fall) return; fans(); jets(); winds(); blocks(); settling(); hanging(); if (own.fall && ctx.player && !ctx.player.overboard && 'overboard' in ctx.player) landed(0.1); },
    reset() { for (const s of gas.values()) { s.whistle?.stop?.(0.05); for (const k of ['jet', 'fill']) kill(s, k, 0.1); } gas.clear(); for (const g of lanes.values()) for (const n of ['warn', 'blow', 'flags']) kill(g, n, 0.2); lanes.clear(); for (const h of falling.values()) h.stop?.(0.1); falling.clear(); for (const k of Object.keys(own)) kill(own, k, 0.2); lost.clear(); music.tip?.(0); },
  };
}
