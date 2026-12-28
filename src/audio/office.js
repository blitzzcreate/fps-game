// Head Office in sound: the hoists and their weights, the paternoster, rolling stacks, message tubes, clocks, the usher and the registrar, the Chairman, the gavel.
// Called by reactions.js, built like town.js: one-shots that a module also starts itself merge within their gap, loops go through `fill` or are looked after here. World positions throughout: the halls stand on different heights.
import { Vector3 } from 'three';
import { clamp, damp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3();
/** Seconds into chairman:dying at which the clockwork stops, and every clock in the building with it (src/chairman/finale.js). */ const STOP = 2.65;

export function wireOffice({ ctx, eng, music, beds, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec, still = (h) => !h || h.state === 'done', kill = (o, k, fade = 0.3) => { o[k]?.stop?.(fade); o[k] = null; };
  const here = () => ctx.convoy.train === 5, body = () => ctx.player?.body, rides = (o) => !!o?.vehicle && body()?.platform === o.vehicle;
  /** The hall the listener is in: a car or a weight underfoot is not a hall. */
  const hall = () => (here() ? ctx.convoy.cars.find((P) => P.enabled && P.def?.train === 5 && Math.abs(P.position.z - cam().z) <= P.size[2] / 2) ?? null : null);
  /** Something that hangs on a car or a weight and goes where it goes. */
  const on_ = (o, x = {}) => (o?.vehicle?.toLocal && o.pos ? { ...x, platform: o.vehicle, pos: o.pos } : { ...x, pos: o?.pos });

  // ── hoists
  /** car -> its fall */ const falls = new Map(); /** hoist -> {P, at: its motor, motor, car, wind} */ const shafts = new Map(); const hush = (car, fade = 0.05) => { falls.get(car)?.stop?.(fade); falls.delete(car); };
  const falling = (car) => { hush(car); falls.set(car, play('lift_fall', on_(car, rides(car) ? { volume: 1.2 } : {}))); };
  on('lift:stop', ({ car, stop }) => { if (car?.pos && near(car.pos, 40)) { put('hoist_stop', car.pos, on_(car, { volume: rides(car) ? 1.3 : 1, rate: stop ? 1 : 0.95 })); later(0.25, () => car.state === 'dwell' && put('hoist_gate', car.pos, { volume: 0.5, rate: 1.08 })); } });
  on('lift:leave', ({ car }) => { if (car?.pos && near(car.pos, 32)) put('hoist_gate', car.pos, on_(car, { volume: rides(car) ? 1.1 : 0.7 })); });
  on('lift:release', ({ car, by, pos }) => { const p = pos ?? car?.pos; if (!p) return; if (by === 'player') { put('brake_ping', p); music.stir(0.04); } put('brake_release', p); if (car) falling(car); });
  on('lift:land', ({ car, pos, platform, hits = 0, rider }) => { if (car) hush(car); const p = pos ?? car?.pos; if (!p) return; const d = p.distanceTo(cam()); put('lift_crash', p, { platform: plat(platform), volume: rider ? 1.15 : 1 }); if (d < 9) eng.deafen(0.5 * (1 - d / 9)); music.stir(0.08 + 0.06 * Math.min(hits, 3)); });
  on('weight:launch', ({ weight, rider }) => { if (!weight?.pos) return; play('weight_launch', on_(weight, { volume: rider ? 1.25 : 0.85 })); if (rider) music.stir(0.12); });
  on('weight:top', ({ weight, pos }) => { const p = pos ?? weight?.pos; if (p) put('weight_top', p, { volume: rides(weight) ? 1.15 : 0.9 }); });
  on('weight:land', ({ pos }) => pos && put('lift_crash', pos, { volume: 0.6, rate: 1.2 }));
  on('lift:wind', ({ car }) => { if (car?.pos) put('brake_release', car.pos, { volume: 0.45, rate: 0.8 }); });
  on('hoist:hold', ({ platform, hoist, on: o }) => { const h = art().hoists?.list?.find?.((x) => x.platform === platform && x.id === hoist), p = h?.car?.pos; if (p && near(p, 60)) put('hoist_hold', p, o === false ? { rate: 1.25, volume: 0.45 } : {}); });
  /** The rope parts. The car falls without a `lift:release`: nobody has touched its brake. */
  on('hoist:kill', ({ platform, hoist, pos }) => { const h = art().hoists?.list?.find?.((x) => x.platform === platform && x.id === hoist), p = pos ?? h?.car?.pos; if (p) put('cable_snap', p); if (h?.car && h.car.state !== 'fallen' && !falls.has(h.car)) falling(h.car); music.stir(0.15); });

  const shaft = (h, P) => { let s = shafts.get(h); if (!s) { const m = P.markers?.get?.(`motor_${h.id}`), d = h.def; shafts.set(h, (s = { at: P.toWorld(_p.copy(m?.pos ?? _q.set(d?.x ?? 0, (d?.y1 ?? 8) + 4, d?.z ?? 0)), new Vector3()), motor: null, car: null, wind: null, chain: null, v: 0 })); } return s; };
  const loose = (s, fade) => { for (const k of ['motor', 'car', 'wind', 'chain']) kill(s, k, fade); }, start = (s, k, n, o) => { if (still(s[k])) { const h = play(n, { loop: true, fade: 0.3, volume: 0, ...o }); s[k] = h.state ? h : null; } return s[k]; };
  /** A motor at the head of every shaft, the car in its guides wherever it is, the slow gear when a wreck goes back up. All of one hall; the others stand still. */
  const hoists = (dt, P) => {
    const L = P ? art().hoists?.list : null; for (const [h, s] of shafts) if (!L?.includes(h) || h.platform !== P.id || !h.car) { loose(s, 0.4); shafts.delete(h); } if (!L) return;
    for (const h of L) {
      if (h.platform !== P.id || !h.car) continue; const s = shaft(h, P), c = h.car, run = h.state === 'running', d = h.def;
      if (h.kind === 'paternoster') { const y = clamp(cam().y, P.position.y + (d?.y0 ?? 0), P.position.y + (d?.y1 ?? 12)); _p.copy(s.at).setY(y); start(s, 'chain', 'paternoster_loop', { pos: _p, fade: 0.6 })?.set?.({ pos: _p, volume: run ? 1 : 0.08, rate: run ? 1 : 0.6 }, 0.4); continue; }
      const moving = run && c.state === 'riding'; s.v = damp(s.v, moving ? 1 : 0, 5, dt); if (h.state === 'fallen' || h.state === 'dead') kill(s, 'motor', 0.15); else start(s, 'motor', 'hoist_motor_loop', { pos: s.at })?.set?.({ volume: 0.3 + 0.7 * s.v, rate: (c.dir < 0 ? 0.93 : 1) * (0.72 + 0.28 * s.v) }, 0.15);
      if (s.v > 0.03 && c.vehicle) start(s, 'car', 'hoist_car_loop', on_(c))?.set?.({ volume: s.v * (rides(c) || rides(h.weight) ? 1 : 0.45), rate: 0.75 + 0.25 * s.v }, 0.1); else kill(s, 'car', 0.2);
      if (c.state === 'winding') start(s, 'wind', 'hoist_wind_loop', on_(c, { volume: 1 })); else kill(s, 'wind', 0.25);
    }
  };

  // ── stacks, doors, clocks
  /** name -> phase of a stack when it was last looked at */ const phases = new Map(); const stacks = (P) => {
    const K = P?.id === 'records' ? art().stacks : null; if (!K?.state) { phases.clear(); return; }
    for (const s of K.list ?? []) { const x = K.state(P.id, s.name); if (!x) continue; const was = phases.get(s.name); phases.set(s.name, x.phase); if (was === undefined || was === x.phase) continue; const m = P.markers?.get?.(s.aisle)?.pos ?? s.collider?.center; if (!m) continue; P.toWorld(m, _p); if (!near(_p, 26)) continue; if (x.phase === 'warn') { if (!told) put('stack_bell', _p, { platform: P }); } else if (x.phase === 'close') put('stack_roll', _p, { platform: P, rate: 1.35 }); else if (x.phase === 'part') put('stack_roll', _p, { platform: P, volume: 0.5, rate: 0.85 }); }
  };
  /** Stacks that ring for themselves; the others are watched. */
  let told = false; on('stack:warn', ({ pos, platform }) => { told = true; if (pos && near(pos, 26)) put('stack_bell', pos, { platform: plat(platform) }); });
  on('stack:shut', ({ pos, platform }) => { if (!pos || !near(pos, 60)) return; put('stack_shut', pos, { platform: plat(platform) }); const d = pos.distanceTo(cam()); if (d < 6) eng.deafen(0.3 * (1 - d / 6)); });
  /** In by the front: the door is still going round behind you. */
  const entrance = (P) => { if (S.entered || P?.id !== 'lobby' || ctx.game.cinematic || body()?.platform !== P) return; S.entered = true; const c = P.collider?.('revolving_door'); if (c && near(P.toWorld(c.center, _p), 12)) put('revolving_door', _p, { platform: P }); };
  on('blinds:set', ({ seconds = 0 }) => { if (seconds > 0.2 && here()) play('blinds_move', { rate: clamp(2.2 / seconds, 0.65, 1.4) }); });
  let slat = 0; const blinds = () => { const b = art().blinds, p = b?.p ?? 0; if (Math.abs(p - slat) > 1e-4 && here() && b.to !== undefined && b.to !== p && quiet('blinds_move', 3)) play('blinds_move'); slat = p; };
  /** `gavel:blow` is the moment it lands; a gavel without events takes about as long. */
  on('gavel:blow', ({ pos } = {}) => { pos ? put('gavel', pos) : play('gavel'); }); let struck = false; const gavel = () => { const s = !!art().gavel?.struck; if (s && !struck && here()) later(0.75, () => quiet('gavel', 1) && play('gavel')); struck = s; };
  /** The clock of the hall, a second a second, until somebody stops it. Everything that ticks in the bed goes with it. */
  let clock = null, of = null, rang = null; const clocks = (P) => {
    const t = eng.last.get('clocks_stop'); if (t !== rang) { rang = t; if (t !== undefined) S.stopped = true; } if (here() && ctx.chairman?.dead) S.stopped = true; beds.clocks = !S.stopped; const m = !S.stopped && !ctx.chairman?.active && P?.markers?.get?.(`clock_${P.id}`); if (!m || of !== P) { clock?.stop?.(S.stopped ? 0.05 : 0.6); clock = null; of = m ? P : null; } if (!m) return;
    if (still(clock)) { clock = play('clock_tick_loop', { pos: P.toWorld(m.pos, _p), loop: true, fade: 0.6 }); if (!clock.state) clock = null; }
  };

  // ── usher and registrar. Fire, hurt, steps and deaths go through the tables in reactions.js
  on('enemy:ride', ({ enemy: e, on: o }) => { if (e?.alive !== false) play('usher_bell', { node: nodeOf(e), volume: o === false ? 0.6 : 0.9, rate: o === false ? 0.89 : 1 }); });
  const plant = (e, pos) => { pos ? put('registrar_plant', pos) : play('registrar_plant', { node: nodeOf(e) }); }, shut = (e, pos) => { if (!quiet('registrar_ledger_break', 0.2)) return; pos ? put('registrar_ledger_break', pos) : play('registrar_ledger_break', { node: nodeOf(e) }); music.stir(0.06); };
  on('enemy:ledger', ({ enemy, stage, pos }) => { if (stage === 'plant') plant(enemy, pos); else if (stage === 'break') shut(enemy, pos); else play('hoist_gate', { node: nodeOf(enemy), rate: 0.8 }); });
  /** Returns true when the wind-up has been given its sound. */
  const telegraph = (e, kind, time) => {
    const n = nodeOf(e); if (e.type === 'usher') { play('robot_servo', { node: n, rate: 1.7, volume: 1.5 }); return true; } if (e.type !== 'registrar') return false;
    play('robot_servo', { node: n, rate: /plant/.test(kind) ? 0.6 : /melee/.test(kind) ? 0.5 : 0.75, volume: 3 }); if (/plant/.test(kind) && !e.wall /* it says so itself, and may think better of it */) later(time, () => e.alive !== false && plant(e)); return true;
  };
  const fired = (e, weapon) => { if (!/^(usher|registrar)$/.test(e.type) || !/melee|bash|slam/.test(weapon)) return false; play(e.type === 'usher' ? 'melee_hit' : 'bulwark_slam', { node: nodeOf(e), volume: 0.9 }); return true; };

  // ── the Chairman. His module starts some of these itself, at the right joint and frame: what comes twice within its gap is heard once
  const T = () => ctx.chairman, joint = (...names) => { const r = T()?.rig; for (const n of names) { const o = r?.loc?.[n]; if (o?.matrixWorld) return o; } return r?.root?.matrixWorld ? r.root : nodeOf(T()); };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j, 'center'); return play(n, node ? { ...o, node } : T()?.center ? { ...o, pos: T().center } : o); }, spot = (pos, n, o = {}, ...j) => (pos ? put(n, pos, o) : from(n, o, ...j));
  /** Only if nobody has played it within `wait` seconds from now. */ const unless = (n, wait, o = {}, ...j) => { const t = now(); later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 0.5) from(n, o, ...j); }); };
  /** Something louder has just said it. */ const said = (sec = 0.25) => ['chairman_governor_break', 'chairman_housing_break', 'chairman_out_of_order', 'chairman_open', 'chairman_die'].some((n) => !quiet(n, sec));
  const gone = new Set(); on('chairman:start', () => { gone.clear(); if (quiet('chairman_horn', 14)) from('chairman_horn', {}, 'horn'); });
  on('chairman:phase', ({ phase }) => { drain('c beam', 0.3); if (phase > 1) { unless('chairman_open', 0.9, { volume: phase === 2 ? 0.6 : 1 }, 'seal_c'); from('chairman_horn', { delay: phase === 2 ? 2.4 : 4.2, volume: 0.85 }, 'horn'); } music.stir(0.3); });
  /** Attack names are matched loosely. Drawers and bays are heard by their own events, each in its place; here they only count when there are none. */
  on('chairman:attack', ({ name = '', stage, time = 1, pos }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', end = stage === 'end'; if (go) music.stir(0.05);
    if (is(/out_?of_?order/i)) { if (go) from('chairman_out_of_order', {}, 'seal_c'); else if (end) from('chairman_servo', { rate: 0.85 }); }
    else if (is(/carpet/)) { if (!go) return; const p = (pos ?? T()?.center ?? cam()).clone(); /* canisters everywhere but here: they do not say so one by one */ for (let i = 0; i < 5; i++) later(0.02 + i * 0.1, () => put('chairman_canister', _p.copy(p).add(_q.set(Math.sin(i * 2.4) * 4.5, 0, Math.cos(i * 2.4) * 4.5)), { volume: 0.9 })); }
    else if (is(/drawer/)) { if (go && !art().drawers) spot(pos, 'chairman_drawer'); } else if (is(/bay|aisle/)) { if (go && !art().bays) spot(pos, 'chairman_bay'); } else if (is(/rearrange|restruct/)) { if (tele) from('chairman_servo', { rate: 0.7, volume: 1.2 }); }
    else if (is(/canister|tube/)) { if (go) spot(pos, 'chairman_canister'); else if (tele) spot(pos, 'tube_whoosh', { volume: 0.6 }); }
    else if (is(/press|stamp/)) { if (tele) from('chairman_servo', { rate: 0.85, volume: 1.1 }, 'die'); else if (go) { spot(pos, 'chairman_press', {}, 'die'); const d = (pos ?? T()?.center)?.distanceTo?.(cam()) ?? 99; if (d < 9) eng.deafen(0.35 * (1 - d / 9)); } else if (end) from('chairman_servo', { rate: 0.95, volume: 0.8 }, 'die'); }
    else if (is(/pen|sweep/)) { if (tele) from('chairman_servo', { rate: 1.1 }, 'nib'); else if (go) from('chairman_pen', { rate: clamp(1.15 / Math.max(time, 0.35), 0.75, 1.7) }, 'nib'); }
    else if (is(/reach|grab/)) { if (tele) from('chairman_servo', { rate: 0.9, volume: 1.1 }, 'nib'); else if (go) spot(pos, 'weight_top', { volume: 0.8 }); }
    else if (is(/beam|lamp/)) { if (tele) from('chairman_beam_charge', { rate: clamp(1.2 / Math.max(time, 0.5), 0.55, 1.8) }, 'eyes'); else if (go) fill('c beam', 'chairman_beam_loop', () => ({ node: joint('eyes') })); else if (end) drain('c beam', 0.25); }
    else if (is(/lock|hold/)) { if (go) spot(pos, 'chairman_lock'); } else if (is(/rage|horn|call|send|vote/)) { if (go) from('chairman_horn', { volume: 0.85 }, 'horn'); }
    else if (tele) from('chairman_servo');
  });
  on('chairman:lock', ({ on: o, pos }) => spot(pos, 'chairman_lock', o === false ? { volume: 0.45, rate: 1.22 } : {}));
  /** A glass lifts or a housing opens: shoot now. The seal says so louder. */
  on('chairman:open', ({ name = '', on: o, pos }) => { if (/seal/.test(name)) return; spot(pos, 'tube_thunk', o === false ? { volume: 0.7, rate: 0.8 } : { volume: 1.6, rate: 1.3 }); });
  on('chairman:hurt', ({ zone = '', point }) => { const core = /seal|core/.test(zone); if (!core && Math.random() > 0.6) return; spot(point, 'chairman_hurt', { volume: core ? 1.3 : 0.85, rate: core ? 0.86 : 1 }); });
  on('chairman:part', ({ name = '', pos }) => {
    gone.add(name); if (/governor/.test(name)) spot(pos, 'chairman_governor_break'); else if (/seal|core/.test(name)) { spot(pos, 'chairman_housing_break', { rate: 0.8, volume: 1.1 }); from('chairman_horn', { delay: 0.7, volume: 0.9 }, 'horn'); } else spot(pos, 'chairman_housing_break');
    const s = /^(?:wrist|elbow)_(\w)/.exec(name)?.[1]; if (s && gone.has(`wrist_${s}`) && gone.has(`elbow_${s}`)) { const p = pos?.clone?.(); later(0.1, () => quiet('chairman_hands_dead', 1) && spot(p, 'chairman_hands_dead')); } music.stir(0.25);
  });
  on('chairman:stagger', ({ on: o }) => { if (!o) return; later(0.12, () => { if (said(0.4) || T()?.dying) return; from('chairman_hurt', { rate: 0.72, volume: 1.3 }); from('chairman_servo', { rate: 0.7, delay: 0.3, volume: 1.1 }); }); });
  on('chairman:dying', () => { drain('c beam', 0.3); from('chairman_die'); unless('clocks_stop', STOP + 0.4); }); on('chairman:dead', () => { kill(S, 'chair', 1.5); unless('clocks_stop', 0.1); });
  /** Payloads carry the place; with a floor or a wall that does not say, it is looked up. */
  const at = (list, name, pos) => { if (pos) return pos; const c = list?.find?.((q) => q.name === name); return c?.platform && c.collider ? c.platform.toWorld(c.collider.center, new Vector3()) : null; };
  on('bay:move', ({ name, stage, time, pos }) => { const p = at(art().bays?.list, name, pos); if (!p || !near(p, 45)) return; if (stage === 'telegraph') put('chairman_servo', p, { rate: 0.75, volume: 0.6 }); else if (stage === 'start') put('chairman_bay', p, { rate: clamp(1.1 / Math.max(time ?? 0.8, 0.5), 0.8, 1.4) }); });
  on('drawer:fire', ({ name, stage, pos }) => { const p = at(art().drawers?.list, name, pos); if (!p || !near(p, 55)) return; if (stage === 'telegraph') put('stack_bell', p, { volume: 0.55, rate: 0.75 }); else if (stage === 'start') put('chairman_drawer', p); else if (stage === 'end') put('tube_thunk', p, { rate: 0.7, volume: 1.2 }); });
  const chair = () => { const D = T(), r = D?.rig?.root, there = here() && !!r?.visible && !!r.parent && !D.dead && !D.dying && !!(D.active || D.awake); if (there && still(S.chair) && !heard('chairman_loop')) { S.chair = from('chairman_loop', { loop: true, fade: 1.5, volume: 0.6 }); if (!S.chair.state) S.chair = null; } else if (!there && S.chair) kill(S, 'chair', 1.5); };
  return {
    telegraph, fired,
    update(dt) { const P = hall(); if (!here()) S.entered = false; hoists(dt, P); stacks(P); if (P) entrance(P); blinds(); gavel(); clocks(P); chair(); for (const [c, h] of falls) if (c.state !== 'falling' && (h.age ?? 1) > 0.2) hush(c, 0.2); },
    reset() { for (const s of shafts.values()) loose(s, 0.2); shafts.clear(); for (const c of [...falls.keys()]) hush(c); phases.clear(); gone.clear(); clock?.stop?.(0.2); clock = of = null; kill(S, 'chair', 0.2); S.stopped = false; rang = eng.last.get('clocks_stop'); beds.clocks = true; slat = art().blinds?.p ?? 0; struck = !!art().gavel?.struck; },
  };
}
