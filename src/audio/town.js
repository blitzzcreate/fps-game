// Basin Nine in sound: the ropeway and its buckets, doors that are gone through, brine, boilers, steam, the lineman and the bailiff, the Paymaster, the
// whistle. Called by reactions.js and beds.js, built like yard.js: one-shots that a module also starts itself merge within their gap, loops go through `fill`.
import { Vector3 } from 'three';
import { clamp, clamp01, damp, smoothstep } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _w = new Vector3();
/** Fall of a load before the hiss of it is worth hearing, and the longest a cut bucket may take to land (s). */
const HISS = 0.38, FALL = 3;

export function wireTown({ ctx, eng, music, S, on, play, put, fill, drain, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec;
  /** bucket -> its salt in the air */ const falls = (S.salt = new Map()); /** bucket -> seconds since its cable parted */ const down = new Map(); /** lineman -> {h, at, drop} */ const trolleys = new Map();
  /** `${platform}/${line}` -> {P, at: [Vector3 in the world], s: [metres along the line], h: [loop per support]} */ const cables = new Map(); /** bucket -> supports passed */ const passed = new Map();
  const cable = (l) => {
    const P = plat(l.platform), key = `${P?.id ?? l.platform}/${l.id}`; let c = cables.get(key); if (c || !P?.toWorld || !l.pts?.length) return c ?? null; let s = 0; c = { P, at: [], s: [], h: [] };
    l.pts.forEach((q, i) => { const v = Array.isArray(q) ? new Vector3(q[0], q[1], q[2]) : new Vector3(q.x, q.y, q.z); if (i) s += v.distanceTo(_q); _q.copy(v); c.s.push(s); c.at.push(P.toWorld(v, new Vector3())); }); cables.set(key, c); return c;
  };
  const lineOf = (platform, id) => art().ropeway?.lines?.find?.((l) => l.id === id && (l.platform === platform || l.platform === platform?.id)) ?? null;
  /** The support of a line that is nearest to the listener. */
  const support = (platform, id) => { const l = lineOf(platform, id), c = l && cable(l); let best = null, bd = 1e9; for (const v of c?.at ?? []) { const d = v.distanceTo(cam()); if (d < bd) { bd = d; best = v; } } return best; };
  const where = (b, pos) => pos ?? b?.pos ?? null, still = (h) => !h || h.state === 'done';

  // ── buckets
  on('bucket:release', ({ bucket: b, by, pos, at, time }) => {
    const p = where(b, pos)?.clone?.(); if (!p || !near(p, 90)) return; if (by === 'player') { put('plate_ping', p); music.stir(0.03); } put('bucket_tip', p); if (!b) return;
    const f = { h: null, t: 0 }; falls.set(b, f); later(time ? 0.28 : HISS, () => { if (falls.get(b) !== f) return; if (at) p.set(at.x, p.y, at.z); f.h = play('salt_fall', { pos: _w.copy(p).setY(p.y - 2.5) }); });
  });
  const hushed = (b) => { const f = falls.get(b); falls.delete(b); f?.h?.stop?.(0.08); };
  on('bucket:land', ({ bucket: b, pos, platform, hits, targets }) => { if (b) hushed(b); const p = where(b, pos); if (!p) return; const d = p.distanceTo(cam()), n = hits ?? 0; put('salt_land', p, { platform: plat(platform) }); if (d < 7) eng.deafen(0.4 * (1 - d / 7)); music.stir(0.05 + 0.06 * Math.min(n, 3)); if (targets?.some?.((q) => q?.enemy?.type === 'bailiff' && q.alive !== false)) put('bailiff_stagger', p, { delay: 0.25 }); });
  /** At the end of the line the hopper takes the load: the same tub, and the salt lands in iron, further away. */
  on('bucket:tippler', ({ bucket: b, pos }) => { const p = where(b, pos); if (!p || !near(p, 45)) return; put('bucket_tip', p, { volume: 0.6 }); put('salt_land', p, { volume: 0.35, rate: 1.2, delay: 0.45 }); });
  /** A cut bucket lands with `bucket:crash`; beyond the walls, and with a ropeway that has no such event, it is where it was when it went. Once either way. */
  on('bucket:fall', ({ bucket: b, pos }) => { if (b) down.set(b, 0); const p = where(b, pos); if (p && near(p, 70)) put('ropeway_hold', p, { rate: 1.5, volume: 0.5 }); });
  const crash = (b) => { if (!down.delete(b)) return; if (b.pos && near(b.pos, 90)) { put('bucket_crash', b.pos); music.stir(0.08); } };
  on('bucket:crash', ({ bucket: b, pos }) => { if (b) down.delete(b); if (pos && near(pos, 90)) { put('bucket_crash', pos); music.stir(0.08); } });
  on('bucket:gone', ({ bucket: b }) => { passed.delete(b); if (!b) return; hushed(b); crash(b); });
  on('ropeway:hold', ({ platform, line, on: o }) => { const p = support(platform, line); if (p) put('ropeway_hold', p, o === false ? { rate: 1.3, volume: 0.45 } : {}); });
  on('ropeway:cut', ({ platform, line, pos, quiet }) => { if (quiet) return; const p = pos ?? support(platform, line); p ? put('cable_snap', p) : play('cable_snap'); music.stir(0.15); });
  /** The cable is heard at the few supports nearest to the listener, and every bucket says so as it climbs over one of them. */
  let look = 0; const ropeway = (dt, live) => {
    const R = art().ropeway; if (!live || !R?.lines) { if (cables.size) { for (const c of cables.values()) c.h.forEach((h) => h?.stop?.(0.4)); cables.clear(); passed.clear(); } return; }
    if ((look -= dt) <= 0) {
      look = 0.25; const L = []; const run = new Set((R.buckets ?? []).map((b) => (b.line?.id ?? b.line) + '/' + (b.platform?.id ?? b.platform)));
      for (const l of R.lines) { const c = cable(l); if (!c) continue; const going = l.state === 'running' && run.has(`${l.id}/${c.P.id}`); c.at.forEach((v, i) => { const d = v.distanceTo(cam()); if (going && d < 45) L.push([d, c, i, l]); else if (c.h[i]) { c.h[i].stop?.(l.state === 'running' ? 0.6 : 0.25); c.h[i] = null; } }); }
      L.sort((a, b) => a[0] - b[0]); L.forEach(([, c, i, l], k) => { if (k >= 3) { c.h[i]?.stop?.(0.5); c.h[i] = null; } else if (still(c.h[i])) { const h = play('ropeway_loop', { pos: c.at[i], loop: true, fade: 0.5, rate: 0.94 + 0.05 * ((i + l.id.charCodeAt(0)) % 4) }); c.h[i] = h.state ? h : null; } });
    }
    for (const b of R.buckets ?? []) { if (b.state === 'falling' || !b.pos || !Number.isFinite(b.s)) continue; const l = b.line?.pts ? b.line : lineOf(b.platform, b.line), c = l && cable(l); if (!c) continue; const was = passed.get(b); passed.set(b, b.s); if (was === undefined || b.s <= was) continue; for (let i = 0; i < c.s.length; i++) if (was < c.s[i] && b.s >= c.s[i] && near(c.at[i], 32)) put('bucket_pass', c.at[i], { volume: b.full === false ? 0.7 : 1, rate: b.full === false ? 1.12 : 1 }); }
    for (const [b, t] of down) { if (b.state === 'gone' || t > FALL) crash(b); else down.set(b, t + dt); }
  };
  const riding = () => { const id = ctx.player?.body?.platform?.id ?? '', up = /^bucket_/.test(id) && ctx.player.alive !== false; if (up && still(S.ride)) { S.ride = play('bucket_creak_loop', { loop: true, fade: 0.35 }); if (!S.ride.state) S.ride = null; } else if (!up && S.ride) { S.ride.stop?.(0.35); S.ride = null; } };

  // ── doors, vents, brine, boilers
  on('panel:breach', ({ pos, platform, by }) => { if (!pos) return void play('panel_breach', { volume: 0.8 }); put('panel_breach', pos, { platform: plat(platform) }); const d = pos.distanceTo(cam()); if (d < 5) eng.deafen(0.25 * (1 - d / 5)); if ((by?.type ?? by) === 'bailiff') later(0.3, () => play('bailiff_stagger', { ...(nodeOf(by) ? { node: nodeOf(by) } : { pos }), volume: 0.7 })); music.stir(0.08); });
  on('vent:burst', ({ pos, stage, time = 1.2, platform }) => { if (!pos || !near(pos, 70)) return; if (stage === 'telegraph') { put('panel_thud', pos, { platform: plat(platform), rate: 1.25, volume: 0.35 }); put('steam_vent', pos, { platform: plat(platform), volume: 0.4, rate: clamp(1.1 / Math.max(time, 0.4), 0.6, 1.2) }); } else if (stage === 'start') { put('steam_column', pos, { platform: plat(platform) }); music.stir(0.02); } });
  let pansOf = null, pans = []; const brine = (P) => {
    if (P !== pansOf) { for (const s of pans) s.h?.stop?.(0.5); pansOf = P; let z = null; try { z = P && art().pans?.zones?.(P.id); } catch { /* not built yet */ } pans = (Array.isArray(z) ? z : []).map((q, i) => ({ c: q.center ?? q.collider?.center, e: q.half ?? q.collider?.half, i, h: null })).filter((q) => q.c && q.e); } if (!pans.length) return; P.toLocal(cam(), _p);
    for (const s of pans) { _w.set(clamp(_p.x, s.c.x - s.e.x, s.c.x + s.e.x), s.c.y + (s.e.y ?? 0), clamp(_p.z, s.c.z - s.e.z, s.c.z + s.e.z)); P.toWorld(_w, _w); if (still(s.h)) { s.h = null; if (_w.distanceTo(cam()) > 20) continue; const h = play('brine_bubble_loop', { platform: P, pos: _w, loop: true, fade: 0.4, rate: 0.92 + 0.06 * (s.i % 4) }); s.h = h.state ? h : null; } else s.h.set?.({ pos: _w }, 0.1); }
  };
  /** Louder, faster and in worse voice the higher the needle stands. When it drops by itself the steam has gone somewhere: every valve in town. */
  let was = 0, valve = 6, house = null; const boilers = (dt, live) => {
    const p = clamp01(art().boilers?.pressure ?? 0); if (!live || !art().boilers) { for (const k of ['boil', 'strain']) { S[k]?.stop?.(0.5); S[k] = null; } was = p; house = null; return; }
    if (!house) { const W = plat('works'); house = new Vector3(0, 4, -21); const B = (W?.colliders ?? []).filter((c) => c.kind === 'boiler'); if (B.length) { house.set(0, 0, 0); for (const c of B) house.add(c.center); house.divideScalar(B.length); } if (W?.toWorld) W.toWorld(house, house); }
    if (still(S.boil)) { S.boil = play('boiler_loop', { pos: house, loop: true, fade: 1 }); if (!S.boil.state) S.boil = null; } S.boil?.set?.({ volume: 0.55 + 0.6 * p, rate: 0.86 + 0.24 * p }, 0.5);
    const k = smoothstep(0.35, 1, p); if (k > 0.02 && still(S.strain)) { S.strain = play('boiler_strain_loop', { pos: house, loop: true, fade: 1.5, volume: k }); if (!S.strain.state) S.strain = null; } else if (k <= 0.02 && S.strain) { S.strain.stop?.(2); S.strain = null; } S.strain?.set?.({ volume: 0.15 + 0.95 * k, rate: 0.88 + 0.2 * p }, 0.6);
    const lift = (v, delay = 0) => { _w.copy(house).x += (Math.random() - 0.5) * 24; _w.y += 14; play('safety_valve', { pos: _w, volume: v, delay }); };
    /* only for boilers that do not say so themselves */ if (dt > 0 && !('venting' in art().boilers) && was - p > 0.12 * dt && was > 0.5 && !S.venting) { S.venting = true; for (let i = 0; i < 4; i++) lift(1.5 - 0.15 * i, 0.1 + i * 0.7); } if (p < 0.2 || p > was + 1e-4) S.venting = false; was = p;
    if (p > 0.55 && (valve -= dt * (0.4 + p)) <= 0) { valve = 5 + Math.random() * 9; lift(0.35 + 0.65 * p); }
  };
  on('boilers:vent', ({ seconds = 8, pos }) => { S.venting = true; const p = pos?.clone?.() ?? house?.clone(); if (p) for (let i = 0, t = 0.1; t < seconds - 2; i++, t += 0.7 + 0.15 * i) later(t, () => { _w.copy(p).x += (Math.random() - 0.5) * 24; play('safety_valve', { pos: _w, volume: 1.5 - 0.12 * i }); }); });
  /** The rope takes 0.62 s to reach the lever: `whistle:pull`, then `whistle:blow`. A console without events only says that it has been pulled. */
  on('whistle:pull', ({ pos } = {}) => { S.pulled = true; pos ? put('whistle_cord', pos) : play('whistle_cord'); }); on('whistle:blow', () => { S.pulled = true; play('works_whistle'); });
  const whistle = () => { const o = !!art().whistle?.pulled; if (o && !S.pulled) { if (quiet('whistle_cord', 3)) play('whistle_cord'); later(0.62, () => { if (quiet('works_whistle', 12)) play('works_whistle'); }); } S.pulled = o; };

  // ── lineman and bailiff. Fire, hurt, steps and deaths go through the tables in reactions.js
  on('enemy:spawn', ({ enemy: e }) => { if (e?.type === 'lineman') trolleys.set(e, { h: null, at: null, drop: 0, v: 0 }); });
  const offLine = (e) => { trolleys.get(e)?.h?.stop?.(0.08); trolleys.delete(e); }; on('enemy:death', ({ enemy }) => offLine(enemy));
  /** `hanging` says whether it is on the cable, `why` how it left it. Something without the flag is watched: whatever drops has let go. */
  const lines = (dt) => { for (const [e, s] of trolleys) {
    const n = nodeOf(e), m = n?.matrixWorld?.elements, told = typeof e.hanging === 'boolean'; if (e.alive === false || !m) { offLine(e); continue; } if (!Number.isFinite(m[12] + m[13] + m[14])) continue;
    if (told && !e.hanging) { if (s.h) { s.h.stop?.(0.08); s.h = null; _p.set(m[12], m[13], m[14]); if (e.why === 'end') put('robot_servo', _p, { rate: 1.3, volume: 2 }); else put('lineman_fall', _p); } s.at = null; continue; }
    if (!s.h) { const h = play('lineman_trolley_loop', { node: n, loop: true, volume: 0.4, fade: 0.2 }); if (!h.state) continue; s.h = h; }
    _p.set(m[12], m[13], m[14]); if (!s.at) { s.at = _p.clone(); continue; } _q.subVectors(_p, s.at).divideScalar(Math.max(dt, 1e-3)); s.at.copy(_p); const jump = _q.lengthSq() > 900; if (!jump) s.v = damp(s.v, Math.hypot(_q.x, _q.z), 8, dt);
    if (!told) { s.drop = !jump && _q.y < -2.5 ? s.drop + dt : 0; if (s.drop > 0.07) { put('lineman_fall', _p); offLine(e); continue; } } s.h.set?.({ volume: 0.25 + 0.75 * clamp01(s.v / 4), rate: 0.7 + 0.11 * Math.min(s.v, 5) }, 0.08);
  } };
  /** Returns true when the wind-up has been given its sound. */
  const telegraph = (e, kind, time) => {
    const n = nodeOf(e); if (e.type === 'lineman') { play('robot_servo', { node: n, rate: 1.5, volume: 1.6 }); return true; } if (e.type !== 'bailiff') return false;
    if (/breach/.test(kind)) { for (const t of [0, time * 0.52]) later(t, () => e.alive !== false && play('panel_thud', { node: n, volume: t ? 1.15 : 0.9, rate: t ? 0.95 : 1.04 })); return true; } play('robot_servo', { node: n, rate: /melee|ram/.test(kind) ? 0.5 : 0.7, volume: 3 }); return true;
  };
  const fired = (e, weapon) => { if (e.type !== 'bailiff' || !/melee|ram|bash/.test(weapon)) return false; play('bailiff_ram', { node: nodeOf(e) }); return true; };

  // ── the Paymaster
  const T = () => ctx.paymaster, joint = (...names) => { const r = T()?.rig; for (const n of names) { const o = r?.loc?.[n]; if (o?.matrixWorld) return o; } return r?.root?.matrixWorld ? r.root : nodeOf(T()); };
  /** What its module plays itself, on the frame, when it says `ownSounds`. */
  const OWN = /^paymaster_(step|climb|fall|door_off)$/, owned = (n) => !!T()?.ownSounds && OWN.test(n);
  const from = (n, o = {}, ...j) => { if (owned(n)) return { stop() {} }; if (o.pos) return play(n, o); const node = o.node ?? joint(...j); return play(n, node ? { ...o, node } : T()?.center ? { ...o, pos: T().center } : o); }, spot = (pos, n, o = {}) => (pos && !owned(n) ? put(n, pos, o) : from(n, o)); const loops = ['p pay', 'p beam', 'p spill'];
  /** Its own module may put these on the exact frame; only if nobody has within `wait` seconds they are played here. */
  const unless = (n, wait, o = {}, ...j) => { const t = now(); if (!owned(n)) later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 1) from(n, o, ...j); }); };
  const dry = () => { if (quiet('paymaster_dry', 3)) from('paymaster_dry', {}, 'drum', 'core'); };
  on('paymaster:start', () => { if (quiet('paymaster_horn', 14)) from('paymaster_horn', {}, 'horn'); });
  on('paymaster:phase', ({ phase }) => { drain('p pay', 0.3); drain('p beam', 0.3); S.guns = 0; if (phase > 1) from('paymaster_horn', { delay: phase === 3 ? 1.8 : 0.3, volume: 0.9 }, 'horn'); if (phase === 2) unless('paymaster_climb', 1.2); if (phase === 3) { unless('paymaster_fall', 0.8); unless('paymaster_door_off', 3.2); } music.stir(0.3); });
  /** Attack names are matched loosely; one that nobody has told us about gets the valve gear. */
  on('paymaster:attack', ({ name = '', stage, time = 1, pos }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', end = stage === 'end'; if (go) music.stir(0.05);
    if (is(/beam|lamp/)) { if (tele) from('paymaster_beam_charge', { rate: clamp(1.2 / Math.max(time, 0.5), 0.55, 1.8) }, 'lamps', 'eyes'); else if (go) fill('p beam', 'paymaster_beam_loop', () => ({ node: joint('lamps', 'eyes') })); else if (end) drain('p beam', 0.25); }
    else if (is(/dry|empty|open/)) { if (go) dry(); else if (end) from('paymaster_servo', { rate: 1.1 }); }
    else if (is(/pay_?out|fan|pay\b/)) { if (tele) from('paymaster_servo', { rate: 1.2, volume: 1.2 }, 'drum'); else if (go) fill('p pay', 'paymaster_payout_loop', () => ({ node: joint('drum', 'core') })); else if (end) { const ran = S.own.has('p pay'); drain('p pay', 0.12); if (ran && !T()?.ownSounds) later(0.12, dry); } }
    else if (is(/strafe|gun|coin|lane/)) { if (tele) from('paymaster_servo', { rate: 1.25 }, 'gun_l'); else if (go) S.guns = now() + 8; else if (end) S.guns = 0; }
    else if (is(/stamp|stomp/)) { if (tele) from('paymaster_servo', { rate: 0.8, volume: 1.2 }); else if (go) { spot(pos, 'paymaster_stomp'); const d = (pos ?? T()?.center)?.distanceTo?.(cam()) ?? 99; if (d < 9) eng.deafen(0.35 * (1 - d / 9)); } }
    else if (is(/pillar|stuck/)) { if (!tele && !end) spot(pos, 'paymaster_pillar'); }
    else if (is(/charge|ram/)) { if (tele) from('paymaster_charge', { rate: clamp(0.9 / Math.max(time, 0.4), 0.7, 1.4) }); }
    else if (is(/swat|swipe/)) { if (go) spot(pos, 'paymaster_swat'); else if (tele) from('paymaster_servo', { rate: 1.4 }); }
    else if (is(/climb|step/)) { if (go) T()?.ownSounds ? from('paymaster_servo', { rate: 0.7, volume: 1.3 }) : from('paymaster_climb'); else if (tele) from('paymaster_servo', { rate: 0.75, volume: 1.3 }); }
    else if (is(/throw/)) { if (tele) from('paymaster_servo', { rate: 0.95 }); else if (go) from('paymaster_throw'); else if (end && pos) { put('bucket_crash', pos, { volume: 0.8 }); put('salt_land', pos, { volume: 0.7 }); } }
    else if (is(/fall/)) { if (go) spot(pos, 'paymaster_fall'); } else if (is(/door/)) { if (go) spot(pos, 'paymaster_door_off'); }
    else if (is(/rage|horn|notice|bailiff|call/)) { if (go) from('paymaster_horn', { volume: 0.85 }, 'horn'); }
    else if (tele) from('paymaster_servo');
  });
  /** One cough a shot, but only for its own guns: a bailiff pays in the same coin. */
  on('projectile:spawn', ({ p }) => { if (p?.kind === 'coin_slug' && (S.guns ?? 0) > now() && T()?.active && p.pos) put('paymaster_coin_guns', p.pos); });
  on('paymaster:hurt', ({ zone = '', point }) => { const core = /core|drum/.test(zone); if (!core && Math.random() > 0.55) return; spot(point, 'paymaster_hurt', { volume: core ? 1.4 : 0.8, rate: core ? 0.86 : 1 }); });
  on('paymaster:part', ({ name = '', pos }) => { if (/knee|leg/.test(name)) spot(pos, 'paymaster_knee_break'); else if (/door/.test(name)) spot(pos, 'paymaster_door_off'); else if (/rivet/.test(name)) { spot(pos, 'paymaster_hurt', { rate: 1.35 }); return; } else if (/core|drum/.test(name)) { spot(pos, 'paymaster_knee_break', { rate: 0.8, volume: 1.1 }); from('paymaster_horn', { delay: 0.7, volume: 0.9 }, 'horn'); } else spot(pos, 'paymaster_seal_break'); music.stir(0.25); });
  on('paymaster:stagger', ({ on: o, by = '', reason = '' } = {}) => { if (!o || /^(dry|fall|dying)$/.test(reason)) return; /* those have a sound of their own */ if (/pillar|arcade|stuck/.test(`${by}${reason}`)) from('paymaster_pillar'); else from('paymaster_hurt', { rate: 0.72, volume: 1.3 }); from('paymaster_servo', { rate: 0.7, delay: 0.4, volume: 1.2 }); });
  /** Something lies open: shoot now. The vault opens with its door, which is loud enough. */
  on('paymaster:open', ({ name = '', on: o, pos }) => { if (!/knee/.test(name)) return; const p = pos ?? T()?.center; if (p && quiet('signal_clunk', 0.25)) put('signal_clunk', p, o ? { volume: 3.2, rate: 1.25 } : { volume: 1.6, rate: 0.8 }); });
  const spill = () => { if (S.own.has('p spill')) return; fill('p spill', 'coin_spill_loop', () => { const n = joint('door', 'drum'); return n ? { node: n } : T()?.center ? { pos: T().center } : {}; }); later(9, () => drain('p spill', 3)); };
  on('paymaster:dying', () => { for (const k of loops) drain(k, 0.3); S.guns = 0; from('paymaster_die'); later(9.6, () => S.settling && spill()); S.settling = true; }); on('paymaster:dead', () => { S.vault?.stop?.(2); S.vault = null; if (S.settling) spill(); });
  /** At rest it breathes. Feet have no event: if the module does not play them, every metre and a half of its way is one. */
  let last = null, way = 0, mine = -9; const vault = (dt) => {
    const D = T(), r = D?.rig?.root, there = !!r?.visible && !!r.parent && !D.dead && !D.dying && !!(D.active || D.awake); if (there && still(S.vault)) { S.vault = from('paymaster_loop', { loop: true, fade: 1.5 }); if (!S.vault.state) S.vault = null; } else if (!there && S.vault) { S.vault.stop?.(1.5); S.vault = null; }
    const p = there ? D.pos ?? D.center : null; if (!p || D.ownSounds || !Number.isFinite(p.x)) { last = null; return; } if (!last) { last = new Vector3().copy(p); return; } const d = Math.hypot(p.x - last.x, p.z - last.z); last.copy(p); if (d > 1.5) return; way += d; if (way < 1.5) return; way = 0; const t = eng.last.get('paymaster_step') ?? -99; if (Math.abs(t - mine) > 0.02 && now() - t < 1.5) return; from('paymaster_step', { volume: 0.9 }); mine = now();
  };
  return {
    telegraph, fired,
    update(dt) { const town = ctx.convoy.train === 4; ropeway(dt, town); riding(); boilers(dt, town); const body = ctx.player?.body?.platform, P = town ? ctx.convoy.cars.find((c) => c.enabled && c.def?.train === 4 && Math.abs(c.position.z - cam().z) < c.size[2] / 2 + 3) ?? body ?? null : null; brine(P); if (town) whistle(); else S.pulled = false; lines(dt); vault(dt); },
    reset() {
      for (const b of [...falls.keys()]) hushed(b); down.clear(); passed.clear(); for (const e of [...trolleys.keys()]) offLine(e); for (const c of cables.values()) c.h.forEach((h) => h?.stop?.(0.2)); cables.clear(); for (const s of pans) s.h?.stop?.(0.2); pans = []; pansOf = null;
      for (const k of ['ride', 'boil', 'strain', 'vault']) { S[k]?.stop?.(0.2); S[k] = null; } S.pulled = false; S.guns = 0; S.settling = S.venting = false; was = 0; last = null; way = 0; look = 0;
    },
  };
}
