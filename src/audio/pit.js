// Number One Pit in sound: the roof and its props, belts and breakers, the mains, the cage, the bell and its signals, the shotfirer and the hewer, Number One.
// Called by reactions.js, built like office.js: one-shots that a module also starts itself merge within their gap, loops go through `fill` or are looked after here. World positions throughout: the districts stand on different heights.
import { Vector3 } from 'three';
import { clamp, damp } from '../core/math.js';
import { CAGE } from '../world/layout.js';
import durations from './voice-durations.json';

const _p = new Vector3(), _q = new Vector3(), _l = new Vector3();
/** Seconds between two strokes of a signal, and between two groups: as in tools/audio/voice.py. */ const STROKE = 0.62, REST = 1.3;
/** From the start of `numberone_boom` to the blow, and from the start of a strike until the head is down. */ const BLOW = 0.42, DOWN = 0.1;

export function wirePit({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec, still = (h) => !h || h.state === 'done', kill = (o, k, fade = 0.3) => { o[k]?.stop?.(fade); o[k] = null; };
  const here = () => ctx.convoy.train === 6, body = () => ctx.player?.body, start = (s, k, n, o) => { if (still(s[k])) { const h = play(n, { loop: true, fade: 0.3, volume: 0, ...o }); s[k] = h.state ? h : null; } return s[k]; };
  /** The district the listener is in. */ const district = () => (here() ? ctx.convoy.cars.find((P) => P.enabled && P.def?.train === 6 && Math.abs(P.position.z - cam().z) <= P.size[2] / 2) ?? null : null);
  const mark = (P, name, out = _p) => { const m = P?.markers?.get?.(name); return m ? P.toWorld(m.pos, out) : null; };

  // ── the roof
  /** 'platform/bay' -> what is coming down there */ const falling = new Map(), key = (e) => `${e.platform?.id ?? e.platform}/${e.bay}`, hush = (k, fade = 0.08) => { falling.get(k)?.stop?.(fade); falling.delete(k); };
  /** The middle of a bay: h 0 on its floor, 1 under its roof. */
  const middle = (platform, bay, h, out = new Vector3()) => { const P = plat(platform), b = art().props?.get?.(P?.id, bay) ?? P?.def?.bays?.find?.((x) => x.id === bay); if (!P || !b?.rect) return null; const [x0, z0, x1, z1] = b.rect, y0 = b.floor ?? 0; return P.toWorld(out.set((x0 + x1) / 2, y0 + ((b.roof ?? y0 + 4) - y0) * h, (z0 + z1) / 2), out); };
  const legs = (platform, bay) => { const id = plat(platform)?.id; return (art().props?.list ?? []).filter((q) => q.platform === id && q.bay === bay); };
  on('prop:ping', ({ pos }) => { if (!pos) return; put('prop_ping', pos); music.stir(0.04); });
  on('roof:warn', (e) => {
    const k = key(e), at = middle(e.platform, e.bay, 0.9), t = e.time ?? 0.7; if (!at || !near(at, 60)) return; for (const q of legs(e.platform, e.bay)) if (q.pos) put('prop_kick', _p.copy(q.pos).setY(q.pos.y + 1.2)); if (!legs(e.platform, e.bay).length) put('prop_kick', middle(e.platform, e.bay, 0.3, _p));
    hush(k); if (t > 1) put('roof_creak', at, { volume: 1.2 }); falling.set(k, put('roof_warn', at, { rate: clamp(1.7 / Math.max(t + 0.3, 0.4), 0.85, 1.5) })); music.stir(0.05);
  });
  on('roof:fall', (e) => { hush(key(e), 0.15); const p = e.pos ?? middle(e.platform, e.bay, 0); if (!p) return; const d = p.distanceTo(cam()), road = e.kind === 'road'; put('roof_fall', p, { rate: road ? 0.92 : 1 }); if (d < 11) eng.deafen(0.55 * (1 - d / 11)); music.stir(0.08 + 0.06 * Math.min(e.hits ?? 0, 3)); });
  on('fall:clear', (e) => { const p = middle(e.platform, e.bay, 0.15); if (p && near(p, 50)) put('fall_slump', p, e.by === 'hewer' ? { volume: 1.3, rate: 1.08 } : {}); });
  /** Put back up: by Number One, with the same collar it locks them with; by anybody else it is only wood. */
  on('roof:set', (e) => { const p = middle(e.platform, e.bay, 0.4); if (p && near(p, 50)) ctx.numberone?.active ? put('numberone_lock', p, { rate: 0.86, volume: 0.85 }) : put('prop_kick', p, { rate: 0.7, volume: 0.35 }); });
  on('subside', ({ strength = 0.5, seconds = 2 } = {}) => { play('subside', { volume: 0.55 + 0.8 * clamp(strength, 0, 1.2), rate: clamp(3.4 / Math.max(seconds, 1), 0.72, 1.35) }); for (let i = 0; i < 3; i++) later(0.5 + seconds * (0.3 + i * 0.35), () => { if (here()) put('roof_tick', _p.copy(cam()).add(_q.set(Math.sin(i * 2.4) * 6, 3, Math.cos(i * 2.4) * 6)), { volume: 1.4 }); }); });

  // ── belts and breakers
  /** belt -> {run, mill} */ const lines = new Map(), loose = (s, fade) => { for (const k of ['run', 'mill']) kill(s, k, fade); };
  /** The nearest place on a belt to the listener. */
  const along = (b, P, out) => { P.toLocal(cam(), _l); let best = 1e9; for (let i = 1; i < b.pts.length; i++) { const [ax, az] = b.pts[i - 1], [bx, bz] = b.pts[i], dx = bx - ax, dz = bz - az, u = clamp(((_l.x - ax) * dx + (_l.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), x = ax + dx * u, z = az + dz * u, d = Math.hypot(x - _l.x, z - _l.z); if (d < best) { best = d; out.set(x, b.y, z); } } return best < 1e9 ? P.toWorld(out, out) : null; };
  const beltAt = (platform, id) => { const P = plat(platform), b = P && art().belts?.get?.(P.id, id); return b?.pts ? along(b, P, new Vector3()) : null; };
  const belts = (P) => {
    const L = P ? art().belts?.list : null; for (const [b, s] of lines) if (!L?.includes(b) || b.platform !== P.id) { loose(s, 0.4); lines.delete(b); } if (!L) return;
    for (const b of L) {
      if (b.platform !== P.id || !b.pts) continue; const v = art().belts.speedAt?.(P.id, b.id) ?? 0, k = clamp(Math.abs(v) / (Math.abs(b.speed) || 5), 0, 1.3); let s = lines.get(b); if (k < 0.02) { if (s) { loose(s, 0.25); lines.delete(b); } continue; } if (!s) lines.set(b, (s = { run: null, mill: null, mouth: b.breaker ?? P.colliders.find((c) => c.kind === 'breaker' && c.def.belt === b.id) ?? null }));
      if (along(b, P, _p)) start(s, 'run', 'belt_loop', { pos: _p })?.set?.({ pos: _p, volume: k, rate: 0.55 + 0.45 * k }, 0.12); /* the rolls turn whichever way the belt goes, but they are only fed one way */ if (s.mouth) { P.toWorld(s.mouth.center, _q); start(s, 'mill', 'breaker_loop', { pos: _q })?.set?.({ volume: k * (v > 0 ? 1 : 0.5), rate: 0.7 + 0.3 * k }, 0.2); }
    }
  };
  on('belt:set', ({ pos, by }) => { if (pos && near(pos, 70)) put('belt_switch', pos, { volume: by === 'player' ? 1.15 : 0.9 }); });
  on('belt:state', ({ platform, id, state }) => { const n = { starting: 'belt_start', stopping: 'belt_stop' }[state], p = n && beltAt(platform, id); if (p && near(p, 45)) put(n, p); });
  on('breaker:feed', ({ pos, enemy, player }) => { if (!pos || !near(pos, 80)) return; put('breaker_feed', pos, { volume: player ? 1.2 : enemy?.type === 'hewer' ? 1.3 : 1 }); music.stir(0.08); });
  /** Riding one; and the rubber curtain of an air door, whoever comes through it: heard from the far side it is a warning. */
  let sat = 0; const ride = (dt) => { const b = here() ? body()?.belt : null, v = b ? Math.abs(b.speed ?? 0) : 0; sat = damp(sat, clamp(v / 5, 0, 1.2), 9, dt); if (sat > 0.03) start(S, 'ride', 'belt_ride_loop', { flat: true })?.set?.({ volume: sat, rate: 0.6 + 0.4 * sat }, 0.08); else kill(S, 'ride', 0.15); };
  let curtains = null, of = null; const sides = new WeakMap(); const flap = (P) => {
    if (P !== of) { of = P; curtains = P ? P.colliders.filter((c) => c.kind === 'flaps') : null; } if (!curtains?.length) return; const pass = (who, pos, v) => { P.toLocal(pos, _l); let m = sides.get(who); if (m?.P !== P) sides.set(who, (m = { P, at: [] })); curtains.forEach((c, i) => { const deep = c.half.z <= c.half.x, d = deep ? _l.z - c.center.z : _l.x - c.center.x, off = deep ? _l.x - c.center.x : _l.z - c.center.z, was = m.at[i]; m.at[i] = d; if (was !== undefined && was * d <= 0 && was !== d && Math.abs(d - was) < 1.5 && Math.abs(off) < (deep ? c.half.x : c.half.z) + 0.4 && Math.abs(_l.y - c.center.y) < 3) put('flaps', P.toWorld(_q.copy(c.center), _q), { volume: v }); }); };
    const b = body(); if (b?.platform === P && ctx.player.alive) pass(b, b.pos, 1.15); for (const e of ctx.enemies?.list ?? []) if (e.alive && e.platform === P && e.root && e.root.visible !== false) { _p.setFromMatrixPosition(e.root.matrixWorld); if (_p.distanceToSquared(cam()) < 900) pass(e, _p, 0.9); }
  };

  // ── light
  on('player:lamp', ({ on: o, has }) => { if (has) play('lamp_click', { rate: o ? 1.05 : 0.93 }); });
  on('lights:set', ({ platform, on: o, by }) => { const P = plat(platform); if (!P || !here()) return; const p = mark(P, `main_${P.id}`) ?? P.toWorld(_p.set(0, (P.def?.in ?? 0) * 4 + 3, 0), _p); if (near(p, 90)) put(o ? 'main_on' : 'main_off', p, { volume: by === 'player' ? 1.1 : by === 'numberone' ? 0.8 : 1 }); });

  // ── the cage and its shaft
  const lift = { run: null, wind: null, y: null, v: 0 }, deck = () => art().cage?.vehicle, car = (n, o = {}) => { const V = deck(); return V?.position ? put(n, _p.copy(V.position).setY(V.position.y + 2.2), { platform: V, ...o }) : null; }, going = () => /^(down|up)$/.test(art().cage?.state ?? '');
  on('cage:move', () => { car('cage_gate'); music.stir(0.02); }); on('cage:stop', () => { kill(lift, 'run', 0.35); car('cage_stop'); later(0.7, () => car('cage_gate', { volume: 0.9, rate: 1.04 })); });
  const shaft = (dt, P) => {
    const V = deck(), move = here() && !!V && going(); if (move) { const y = V.position.y, v = lift.y === null || dt <= 0 ? 0 : Math.abs(y - lift.y) / dt; lift.y = y; lift.v = damp(lift.v, Math.min(v / 3, 1.4), 4, dt); start(lift, 'run', 'cage_loop', { platform: V, pos: _p.copy(V.position).setY(y + 2), fade: 0.5 })?.set?.({ volume: 0.35 + 0.65 * Math.min(lift.v, 1.1), rate: 0.7 + 0.3 * lift.v }, 0.15); } else { lift.y = null; lift.v = 0; kill(lift, 'run', 0.3); }
    const L = P?.id === 'landing' ? P : null; if (!L) return kill(lift, 'wind', 0.8); L.toWorld(_p.set(CAGE.x, 0, CAGE.z), _p).setY(Math.max(cam().y, L.position.y + 5)); start(lift, 'wind', 'shaft_wind_loop', { pos: _p, fade: 0.8 })?.set?.({ pos: _p, volume: move ? 1 + lift.v : 0.8, rate: move ? 1 + 0.12 * lift.v : 1 }, 0.4);
  };

  // ── the bell
  const T = () => ctx.numberone, joint = (...names) => { const r = T()?.rig; for (const n of names) { let o = r?.loc?.[n]; if (!o) try { o = r?.get?.(n); } catch { /* no such joint */ } if (o?.matrixWorld) return o; } return r?.root?.matrixWorld ? r.root : null; };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j, 'center'); return play(n, node ? { ...o, node } : T()?.center ? { ...o, pos: T().center } : o); }, spot = (pos, n, o = {}, ...j) => (pos ? put(n, pos, o) : from(n, o, ...j));
  const bellAt = (pos) => pos ?? mark(ctx.convoy.get('face'), 'signal')?.setY((ctx.convoy.get('face')?.position.y ?? 0) + 4) ?? null;
  /** Strokes that nobody speaks as a line: the same bell, stroke by stroke. A phase begins with the big one. */
  const ring = ({ pattern, count, pos }, big, even, slow) => {
    const groups = Array.isArray(pattern) && pattern.length ? pattern : [Number.isFinite(count) && count > 0 ? count : 1], at = bellAt(pos)?.clone?.() ?? null; let t = 0, left = 14, first = big; for (const g of groups) { for (let i = 0; i < g && left-- > 0; i++) { const name = first ? 'numberone_horn' : 'pit_bell', v = even ? 1 : 0.7 + Math.random() * 0.4; first = false; if (t) later(t, () => (at ? put(name, at, { volume: v }) : from(name, { volume: v }, 'horn'))); else at ? put(name, at, { volume: v }) : from(name, { volume: v }, 'horn'); t += slow ? 2.7 : even ? STROKE : 0.17 + Math.random() * 0.33; } t += even ? REST - STROKE : 0.5; }
  };
  /** Is somebody going to say this line, or saying it? The mission speaks a signal once a run and waits its turn with it; every other time it is only rung. */
  const spoken = (id) => { if (eng.line === id && now() - (eng.lineAt ?? -99) < 1) return true; const D = ctx.mission?.dialogue; return !!D && (D.current?.id === id || !!D.queue?.some?.((q) => q.id === id && !q.done)); };
  let rang = -99; on('numberone:bells', (e = {}) => { rang = now(); music.stir(0.04); const { id = '' } = e, go = () => ring(e, /boss/.test(id), e.count !== false && !/^(rage|pit_boss_3|pit_p3)$/.test(id), !!e.slow); if (id in durations) later(0.25, () => spoken(id) || go()); else go(); });
  /** The first stroke of a signal that is spoken, in the room as well: the line has the count, this has the weight. */ on('dialogue', ({ id = '' } = {}) => { if (/^pit_boss_/.test(id)) spot(bellAt(joint('horn') ? _p.setFromMatrixPosition(joint('horn').matrixWorld) : null), 'numberone_horn', { volume: 0.75 }); });
  /** One pull. The wire runs away up the shaft; the stroke comes on the beat on which `one_bell` begins, so that the score and the room ring the same one. */
  const pull = (pos) => { const p = (pos ?? mark(ctx.convoy.get('face'), 'signal'))?.clone?.() ?? null; if (!quiet('bell_wire', 2)) return; p ? put('bell_wire', _p.copy(p).setY(p.y + (pos ? 0 : 1.4))) : play('bell_wire'); later(0.03, () => { const d = music.want === 'one_bell' ? clamp(music.at - now(), 0, 0.7) : 0.55; p ? play('pit_bell', { pos: p, delay: d }) : play('pit_bell', { delay: d }); }); };
  on('bell:pull', ({ pos } = {}) => pull(pos)); let pulled = false; const wire = () => { const b = !!art().bell?.pulled; if (b && !pulled && here()) pull(); pulled = b; };

  // ── shotfirer and hewer. Steps, hurt and deaths go through the tables in reactions.js
  /** Returns true when the wind-up has been given its sound. */
  const telegraph = (e, kind, time) => {
    const n = nodeOf(e); if (e.type === 'shotfirer') { if (/charge/.test(kind)) play('shotfirer_charge', { node: n, rate: clamp(0.8 / Math.max(time, 0.3), 0.8, 1.4) }); /* with a stick it is already in the air: the throw says so */ return true; } if (e.type !== 'hewer') return false;
    play('robot_servo', { node: n, rate: /cut/.test(kind) ? 0.5 : 0.62, volume: 3 }); const h = crew.get(e); if (h) h.rev = time + 0.4; return true;
  };
  const fired = (e, weapon) => { if (e.type !== 'hewer' || !/cutter|melee|swing/.test(weapon)) return false; play('hewer_swing', { node: e.rig?.node?.('cutter') ?? nodeOf(e) }); return true; };
  on('enemy:blast', ({ stage, pos }) => { if (!pos || !near(pos, 60)) return; if (stage === 'blow') { put('stick_burst', pos); const d = pos.distanceTo(cam()); if (d < 9) eng.deafen(0.45 * (1 - d / 9)); } else if (stage === 'dud') put('stick_burst', pos, { volume: 0.55, rate: 1.25 }); else if (stage === 'off') put('belt_switch', pos, { rate: 1.6, volume: 0.8 }); });
  /** hewer -> its loops */ const crew = new Map(), dismiss = (e, fade = 0.15) => { const h = crew.get(e); if (!h) return; for (const k of ['tracks', 'head', 'cut', 'wall']) kill(h, k, fade); crew.delete(e); };
  on('enemy:spawn', ({ enemy: e }) => { if (e?.type === 'hewer' && !crew.has(e)) crew.set(e, { tracks: null, head: null, cut: null, wall: null, at: null, v: 0, rev: 0 }); }); on('enemy:death', ({ enemy: e }) => dismiss(e, 0.1));
  on('enemy:cut', ({ enemy: e, on: o, pos }) => { const h = crew.get(e); if (!h) return; if (!o) { kill(h, 'cut', 0.2); kill(h, 'wall', 0.2); return; } h.cut = play('hewer_cut_loop', { node: e.rig?.node?.('cutter') ?? nodeOf(e), loop: true, fade: 0.15 }); if (pos) h.wall = play('fall_cut_loop', { pos, loop: true, fade: 0.3 }); });
  on('enemy:lamp', ({ enemy: e, on: o, pos }) => { if (o === false && e?.type === 'hewer') pos ? put('hewer_lamp_break', pos) : play('hewer_lamp_break', { node: nodeOf(e) }); });
  const heavies = (dt) => { for (const [e, h] of crew) { const n = nodeOf(e); if (e.alive === false || !n?.matrixWorld) { dismiss(e); continue; } _p.setFromMatrixPosition(n.matrixWorld); const d = h.at && dt > 0 ? _p.distanceTo(h.at) / dt : 0; (h.at ??= new Vector3()).copy(_p); h.v = damp(h.v, Math.min(d / 2.4, 1.4), 7, dt); h.rev = Math.max(0, h.rev - dt); start(h, 'tracks', 'hewer_tracks_loop', { node: n })?.set?.({ volume: clamp(h.v * 1.2, 0, 1.15), rate: 0.7 + 0.3 * h.v }, 0.1); start(h, 'head', 'hewer_head_loop', { node: e.rig?.node?.('cutter') ?? n })?.set?.({ volume: h.cut ? 0.3 : 0.75 + (h.rev > 0 ? 0.6 : 0), rate: 0.85 + (h.rev > 0 ? 0.3 : 0) }, 0.2); if (still(h.cut)) h.cut = null; } };

  // ── Number One. The module plays its own loops, servos, the drum's throw, the choke, the cowl and the hanging booms; the rest follows from what it announces
  /** Only if nobody has played it within `wait` seconds from now. */ const unless = (n, wait, o = {}, ...j) => { const t = now(); later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 0.5) from(n, o, ...j); }); };
  const gone = new Set(); on('numberone:start', () => { gone.clear(); const t = now(); later(1.2, () => { if (rang < t - 14 && quiet('numberone_horn', 14)) from('numberone_horn', {}, 'horn'); }); });
  on('numberone:phase', ({ phase }) => { drain('1 cut', 0.3); if (phase === 3) unless('numberone_cowl_off', 1.5, {}, 'drum_c'); if (phase > 1) music.stir(0.3); });
  /** Attack names are matched loosely. */
  on('numberone:attack', ({ name = '', stage, time = 1, pos, boom }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', end = stage === 'end', arm = boom ? [`knuckle_${boom}`, `slew_${boom}`] : ['center']; if (go) music.stir(0.05);
    if (is(/block/)) { if (go) { spot(pos, 'numberone_block', { rate: 0.8 }); const d = pos?.distanceTo?.(cam()) ?? 99; if (d < 7) eng.deafen(0.3 * (1 - d / 7)); } }
    else if (is(/strike|slam/)) { if (tele) quiet('numberone_servo', 0.3) && from('numberone_servo', { volume: 0.9 }, ...arm); else if (go) { from('numberone_boom', { offset: BLOW - DOWN }, ...arm); const d = pos?.distanceTo?.(cam()) ?? 99; if (d < 10) later(DOWN, () => eng.deafen(0.4 * (1 - d / 10))); } }
    /* a head dragged along its strip, a hand above the ground: it never comes down, it comes along */ else if (is(/sweep/)) { if (tele) quiet('numberone_servo', 0.3) && from('numberone_servo', { volume: 0.9 }, ...arm); else if (go) { from('numberone_servo', { rate: 1.4, volume: 1.3 }, ...arm); fill('1 cut', 'numberone_cut_loop', () => ({ node: joint(boom ? `head_${boom}` : 'center', ...arm), volume: 0.9, rate: 1.15 })); } else if (end) drain('1 cut', 0.35); }
    else if (is(/rob|pillar/)) { if (tele) quiet('numberone_servo', 0.3) && from('numberone_servo', {}, ...arm); else if (go) { spot(pos, 'numberone_boom_stick'); fill('1 cut', 'numberone_cut_loop', () => (pos ? { pos, volume: 0.8 } : { node: joint(...arm), volume: 0.8 })); later(Math.min(time, 1.6), () => drain('1 cut', 0.8)); } else if (end) drain('1 cut', 0.3); }
    else if (is(/row|fan|volley/)) { if (tele) from('numberone_servo', { rate: 0.8, volume: 1.1 }); } else if (is(/choke/)) { if (go) from('numberone_choke', {}, 'drum_c'); else if (end) from('numberone_servo', { rate: 1.15 }, 'drum_c'); }
    else if (is(/feed|belt/)) { /* the belt says so itself */ } else if (is(/rage|call/)) { if (go) from('numberone_servo', { rate: 1.25, volume: 1.3 }); } else if (tele) from('numberone_servo');
  });
  on('numberone:lock', ({ on: o, pos }) => spot(pos, 'numberone_lock', o === false ? { volume: 0.5, rate: 1.2 } : {}));
  /** A lid lifts: shoot now. The drum says so louder. */ on('numberone:open', ({ name = '', on: o, pos }) => { if (/drum/.test(name)) return; spot(pos, 'belt_switch', o === false ? { volume: 0.8, rate: 0.75 } : { volume: 1.7, rate: 1.3 }); });
  on('numberone:hurt', ({ zone = '', point }) => { const core = /drum|core/.test(zone); if (!core && Math.random() > 0.6) return; spot(point, 'numberone_hurt', { volume: core ? 1.25 : 0.85, rate: core ? 0.88 : 1 }); });
  on('numberone:part', ({ name = '', pos }) => {
    gone.add(name); if (/pump/.test(name)) spot(pos, 'numberone_pump_break'); else if (/lamp|crown/.test(name)) spot(pos, 'hewer_lamp_break', { volume: 1.2, rate: 0.85 }); else if (/drum|core/.test(name)) spot(pos, 'numberone_housing_break', { rate: 0.8, volume: 1.1 }); else spot(pos, 'numberone_housing_break');
    if (['slew_l', 'knuckle_l', 'slew_r', 'knuckle_r'].every((n) => gone.has(n))) { for (const n of ['slew_l', 'slew_r']) gone.delete(n); unless('numberone_booms_dead', 1.6); } music.stir(0.25);
  });
  on('numberone:stagger', ({ on: o }) => { if (!o) return; later(0.12, () => { if (T()?.dying || ['numberone_pump_break', 'numberone_housing_break', 'numberone_choke', 'numberone_booms_dead', 'numberone_die'].some((n) => !quiet(n, 0.4))) return; from('numberone_hurt', { rate: 0.72, volume: 1.3 }); }); });
  on('numberone:dying', () => { drain('1 cut', 0.3); kill(S, 'drum', 0.4); from('numberone_die'); }); on('numberone:dead', () => kill(S, 'drum', 0.5));
  /** The core, once there is no cowl over it: it stops when it chokes. */
  const drum = () => { const D = T(), there = here() && D?.phase === 3 && (D.active || D.awake) && !D.dead && !D.dying && !D.staggered && !!D.rig?.root?.visible; if (there && still(S.drum) && !heard('numberone_drum_loop')) { S.drum = from('numberone_drum_loop', { loop: true, fade: 0.8 }, 'drum_c'); if (!S.drum.state) S.drum = null; } else if (!there && S.drum) kill(S, 'drum', 0.25); };

  return {
    telegraph, fired,
    update(dt) { const P = district(); belts(P); ride(dt); flap(P); shaft(dt, P); wire(); heavies(dt); drum(); for (const [k, h] of falling) if (h.state === 'done') falling.delete(k); },
    reset() { for (const s of lines.values()) loose(s, 0.2); lines.clear(); for (const k of [...falling.keys()]) hush(k); for (const e of [...crew.keys()]) dismiss(e); kill(lift, 'run', 0.2); kill(lift, 'wind', 0.2); lift.y = null; lift.v = 0; kill(S, 'ride', 0.1); kill(S, 'drum', 0.2); gone.clear(); sat = 0; rang = -99; pulled = !!art().bell?.pulled; },
  };
}
