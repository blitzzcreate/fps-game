// The Terminus in sound: wagons, points, live rail, the pointsman and the coupler, Dispatch, the Matins. Called by reactions.js, which owns the
// shared helpers. The yard's modules start a few of these themselves (at the right joint): equal one-shots within their gap merge, loops go through `fill`.
import { Vector3 } from 'three';
import { clamp, clamp01 } from '../core/math.js';

const _p = new Vector3(), _d = new Vector3(), _q = new Vector3();
/** Every road has its own bell, so that it can be told by ear which one is coming. */
const PITCH = { a: 1, b: 1, c: 0.89, d: 1.125, e: 0.94, g: 1, h: 0.89, j: 1.125 };

export function wireYard({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now }) {
  /** wagon -> {bell, roll, near}; live strip -> {hum, phase, pos, zap} */ const W = (S.wagons = new Map()), L = (S.live = new Map());
  const world = (w, out) => { const P = w.P ?? plat(w.platform), q = w.pos; if (!q) return null; if (P?.toWorld) P.toWorld(out.set(q.x, (q.y ?? 0) + 1.5, q.z), out); else out.copy(q); return out; };
  const at = (w) => (w.node?.matrixWorld ? { node: w.node } : { pos: world(w, _p) ?? cam() }), slot = (w) => { let s = W.get(w); if (!s) W.set(w, (s = { bell: null, roll: null, near: false })); return s; };
  /** The lamp and its bell stand where the road comes through the wall, not out where the wagon waits. */
  const portal = (w, P) => { const q = w.pos, h = (P?.size?.[0] ?? 30) / 2 - 1.2; if (!q || !P?.toWorld) return world(w, new Vector3()) ?? cam().clone(); return P.toWorld(new Vector3(clamp(q.x, -h, h), (q.y ?? 0.6) + 3, q.z), new Vector3()); };

  // ── wagons
  on('wagon:warn', ({ wagon: w, platform, track, time = 1.6 }) => {
    if (!w) return; music.rest(false); const P = plat(platform ?? w.platform), s = slot(w), pos = portal(w, P), rate = PITCH[track ?? w.track] ?? 1, ring = () => { s.bell = put('wagon_bell', pos, { platform: P, rate }); };
    put('signal_clunk', pos, { platform: P, volume: 1.2 }); ring(); for (let t = 1.55; t < time - 0.35; t += 1.55) later(t, () => W.get(w) === s && w.state === 'warn' && ring()); music.stir(0.03);
  });
  on('wagon:roll', ({ wagon: w }) => { if (!w) return; const s = slot(w); s.bell?.stop?.(0.5); s.bell = null; s.roll?.stop?.(0.1); s.roll = play('wagon_roll_loop', { ...at(w), loop: true, fade: 0.35, volume: 0.9 }); });
  on('wagon:hit', ({ wagon: w, pos, player }) => { const o = { volume: player ? 1.25 : 1 }; if (player) play('wagon_hit', o); else if (pos) put('wagon_hit', pos, o); else if (w) play('wagon_hit', { ...at(w), ...o }); music.stir(0.08); });
  on('wagon:halt', ({ wagon: w }) => { if (!w) return; play('coupler_clank', { ...at(w), volume: 3, rate: 0.85, bus: 'sfx' }); play('gate_move', { ...at(w), volume: 0.8, rate: 1.7, delay: 0.1 }); });
  on('wagon:crash', ({ wagon: w, pos, kind = '' }) => {
    const s = w && W.get(w); s?.roll?.stop?.(0.06); s?.bell?.stop?.(0.1); if (w) W.delete(w); const p = pos ?? (w && world(w, new Vector3())); if (!p) return; const P = plat(w?.platform), tank = w?.kind ? w.kind === 'tank' : /tank|large/.test(kind);
    if (tank) put('tanker_blast', p, { platform: P }); put('wagon_crash', p, { platform: P, volume: tank ? 0.7 : 1 }); music.stir(0.12);
  });
  on('wagon:gone', ({ wagon: w }) => { const s = W.get(w); if (!s) return; s.roll?.stop?.(0.6); s.bell?.stop?.(0.1); W.delete(w); const p = world(w, new Vector3()); if (p) put('signal_clunk', p, { volume: 0.8 }); });
  /** The rush is started a moment before the wagon is level with the listener: the loudest part of the file lies 0.4 s in. */
  const passing = () => { for (const [w, s] of W) { if (!s.roll || w.state !== 'rolling') continue; const v = w.speed ?? 9, p = world(w, _p); if (!p) continue; s.roll.set?.({ volume: 0.25 + 0.7 * clamp01(v / 9), rate: 0.72 + 0.28 * clamp(v / 9, 0, 1.3), ...(w.node?.matrixWorld ? {} : { pos: p }) }, 0.1); if (s.near || !w.dir || v < 2) continue; const P = w.P ?? plat(w.platform); _d.copy(w.dir); if (P?.matrix) _d.transformDirection(P.matrix); _q.subVectors(cam(), p); const t = _q.dot(_d) / v, miss = Math.sqrt(Math.max(0, _q.lengthSq() - (t * v) ** 2)); if (t < 0.42 && t > -0.1 && miss < 7.5) { s.near = true; play('wagon_pass', { ...at(w), volume: clamp(1.25 - miss * 0.1, 0.4, 1.1) }); } } };

  // ── points and live rail
  on('points:throw', ({ platform, id, pos, by }) => { const P = plat(platform); if (!pos) { const q = ctx.convoyArt?.points?.get?.(P?.id ?? platform, id)?.at; if (!q || !P) return void play('points_throw', { volume: 0.7 }); pos = P.toWorld(new Vector3(q[0], 0.8, q[1]), new Vector3()); } if (near(pos, 90)) put('points_throw', pos, { platform: P, volume: by === 'player' ? 1.15 : by === 'script' ? 0.7 : 0.95 }); });
  on('points:deny', ({ pos, platform } = {}) => (pos ? put('points_deny', pos, { platform: plat(platform) }) : play('points_deny')));
  on('live:phase', ({ platform, name = '', phase, pos }) => {
    const P = plat(platform), key = `${P?.id ?? platform}/${name}`; let s = L.get(key); if (phase === 'off' || !pos) { s?.hum?.stop?.(0.12); if (s && near(s.pos, 40)) put('signal_clunk', s.pos, { volume: 0.4, rate: 1.2 }); L.delete(key); return; }
    if (!s) L.set(key, (s = { pos: pos.clone(), zap: 0.3, hum: null })); s.phase = phase; if (!s.hum || s.hum.state === 'done') s.hum = play('live_hum_loop', { pos, platform: P, loop: true, fade: 0.1, volume: 0.25, rate: 0.8 });
    if (phase === 'warn') s.hum.set?.({ volume: 0.65, rate: 0.95 }, 0.25); else { s.hum.set?.({ volume: 1.05, rate: 1 }, 0.03); if (near(pos, 60)) put('live_on', pos, { platform: P }); }
  });
  const crackle = (dt) => { for (const s of L.values()) if (s.phase === 'on' && (s.zap -= dt) <= 0) { s.zap = 0.25 + Math.random() * 0.8; if (near(s.pos, 20)) { _p.copy(s.pos).x += (Math.random() - 0.5) * 6; put('live_zap', _p, { volume: 0.45 + Math.random() * 0.4 }); } } };

  // ── the coupler's chain
  on('player:tether', ({ on: o, by, reason = '' } = {}) => { if (S.byGrapnel?.(by)) return; const from = nodeOf(by); if (o === false) { drain('chain', 0.12); if (/dash|drum|sight|cut|broke/.test(reason)) play('coupler_chain_break', from ? { node: from } : { volume: 0.9 }); return; } play('coupler_hook', {}); fill('chain', 'coupler_winch_loop', from ? { node: from } : { volume: 0.7 }); music.stir(0.12); });

  // ── Dispatch
  const T = () => ctx.dispatch, joint = (...names) => { const r = T()?.rig; for (const n of names) { const o = r?.loc?.[n]; if (o?.matrixWorld) return o; } return r?.root?.matrixWorld ? r.root : nodeOf(T()); };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j); return play(n, node ? { ...o, node } : T()?.center ? { ...o, pos: T().center } : o); }, spot = (pos, n, o = {}) => (pos ? put(n, pos, o) : from(n, o)); const quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec;
  const wires = ['d wire', 'd beam', 'd crane'];
  on('dispatch:start', () => { if (quiet('dispatch_horn', 14)) from('dispatch_horn', {}, 'horn'); });
  on('dispatch:phase', ({ phase }) => { for (const k of wires) drain(k, 0.4); S.lowered = false; if (phase > 1) from('dispatch_horn', { delay: 0.25 }, 'horn'); music.stir(0.3); });
  /** Attack names are matched loosely; one that nobody has told us about gets the lamps. */
  on('dispatch:attack', ({ name = '', stage, time = 1, pos }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', end = stage === 'end'; if (go) music.stir(0.05);
    if (is(/beam/)) { if (tele) from('dispatch_beam_charge', { rate: clamp(1.2 / Math.max(time, 0.5), 0.55, 1.8) }, 'eyes'); else if (go) fill('d beam', 'dispatch_beam_loop', () => ({ node: joint('eyes') })); else if (end) drain('d beam', 0.25); }
    else if (is(/overheat|open|vent/)) { if (go) from('dispatch_overheat', {}, 'core_c', 'eyes'); else if (end) from('dispatch_lamps', { rate: 1.1 }, 'eyes'); }
    else if (is(/container|load|drop/)) { if (go) spot(pos?.clone().setY(pos.y + 8), 'signal_clunk', { volume: 2, rate: 0.7 }); else if (end) spot(pos, 'dispatch_container_drop', { volume: is(/load/) ? 1.25 : 1 }); }
    else if (is(/grab|snatch|swing/)) { if (tele) from('dispatch_shutter', { volume: 0.35, rate: 1.5 }, 'trolley_c'); else if (go) spot(pos, 'dispatch_grab'); }
    else if (is(/arc|strike/)) { if (tele) spot(pos, 'live_on', { volume: 0.6, rate: 1.25 }); else if (go) spot(pos, 'dispatch_arc'); }
    else if (is(/wire|span|line/)) { if (tele) spot(pos, 'dispatch_wire_drop'); if (tele || go) { if (!heard('dispatch_wire_loop') && !S.own.has('d wire')) fill('d wire', 'dispatch_wire_loop', pos ? { pos: pos.clone() } : () => ({ node: joint('center') })); } else if (end) drain('d wire', 0.4); }
    else if (is(/rage|horn/)) { if (go) from('dispatch_horn', {}, 'horn'); }
    else if (tele) from('dispatch_lamps', {}, 'eyes');
  });
  on('dispatch:vent', ({ on: o, pos }) => { if (pos && near(pos, 60)) put('signal_clunk', pos, { volume: o ? 1.6 : 1, rate: o ? 0.85 : 0.75 }); });
  on('dispatch:wire', ({ pos }) => spot(pos, 'dispatch_wire_drop', { volume: 1.2, rate: 0.9 }));
  on('dispatch:hurt', ({ zone = '', point }) => { const core = /core/.test(zone); if (!core && Math.random() > 0.6) return; spot(point, 'dispatch_hurt', { volume: core ? 1.45 : 0.85, rate: core ? 0.86 : 1 }); });
  on('dispatch:part', ({ name = '', pos }) => {
    if (/relay/.test(name)) spot(pos, 'dispatch_relay_break'); else if (/feeder/.test(name)) spot(pos, 'dispatch_feeder_break'); else if (/shut/.test(name)) spot(pos, 'dispatch_shutter');
    else if (/core/.test(name)) { spot(pos, 'dispatch_feeder_break', { rate: 0.8, volume: 1.1 }); from('dispatch_horn', { delay: 0.7 }, 'horn'); } else if (/crane/.test(name)) { spot(pos, 'dispatch_container_drop', { rate: 0.72, volume: 1.1 }); spot(pos, 'metal_groan', { volume: 5, rate: 0.7, bus: 'sfx' }); }
    else if (/cabin/.test(name)) { spot(pos, 'dispatch_container_drop', { rate: 0.6, volume: 1.5 }); spot(pos, 'dispatch_shutter', { rate: 0.75, volume: 1.3 }); } else spot(pos, 'dispatch_shutter', { rate: 0.9 }); music.stir(0.25);
  });
  on('dispatch:stagger', ({ on: o }) => { if (o) from('dispatch_hurt', { rate: 0.72, volume: 1.2 }, 'center'); });
  on('dispatch:dying', () => { for (const k of wires) drain(k, 0.3); from('dispatch_die', {}, 'center'); }); on('dispatch:dead', () => { S.tower?.stop?.(2.5); S.tower = null; });

  // ── the Matins
  const M = () => ctx.convoyArt?.matins; on('matins:depart', () => play('matins_horn', M()?.node ? { node: M().node } : {})); on('matins:derail', ({ pos } = {}) => { S.matins?.stop?.(1.5); S.matins = null; pos ? play('matins_derail', { pos }) : play('matins_derail', M()?.node ? { node: M().node } : {}); });
  const train = () => { const m = M(), going = m?.state === 'departing', by = going || (m?.state === 'standing' && ctx.player?.body?.platform?.id === 'tower'); if (by && m.node && (!S.matins || S.matins.state === 'done')) { S.matins = play('matins_loop', { node: m.node, loop: true, fade: 2 }); if (!S.matins.set || !S.matins.state) S.matins = null; } else if (!by && S.matins) { S.matins.stop?.(1.2); S.matins = null; } S.matins?.set?.({ volume: going ? 1 : 0.4, rate: going ? 1 : 0.62 }, 0.8); };
  /** The tower at rest, and its cabin on the way down: the file arrives 3.2 s in, the cabin when it has covered the rest of its way. */
  const tower = () => {
    const D = T(), r = D?.rig, root = r?.root, there = !!root?.visible && !!root.parent && !D.dead && !D.dying && (D.active || D.awake); if (there && (!S.tower || S.tower.state === 'done') && !heard('dispatch_loop')) { S.tower = play('dispatch_loop', { node: joint('center'), loop: true, fade: 1.5, volume: 0.6 }); if (!S.tower.state) S.tower = null; } else if (!there && S.tower) { S.tower.stop?.(1.5); S.tower = null; }
    const c = r?.cabin; if (D?.phase === 3 && !S.lowered && !D.dying && c && Math.abs(c.v ?? 0) > 0.25) { S.lowered = true; from('dispatch_descend', { rate: clamp(3.2 / Math.max(1.5, Math.abs((c.goal ?? 0) - (c.d ?? 0)) / Math.max(c.max ?? 2.6, 0.5) + 0.4), 0.7, 1.5) }, 'under', 'center'); }
  };
  return {
    update(dt) { passing(); crackle(dt); train(); tower(); for (const [w, s] of W) if (w.state === 'gone') { s.roll?.stop?.(0.3); W.delete(w); } },
    reset() { for (const s of W.values()) { s.roll?.stop?.(0.15); s.bell?.stop?.(0.15); } W.clear(); for (const s of L.values()) s.hum?.stop?.(0.15); L.clear(); for (const k of ['tower', 'matins']) { S[k]?.stop?.(0.2); S[k] = null; } S.lowered = false; },
  };
}
