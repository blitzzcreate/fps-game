// The ice works in sound: brine mains taking the cold, sheets that set, holes that open and skin over, hoppers and their salt, boots on ice, the compressors, packers and sealers, the Trustee, the stop valve and everything letting go.
// Called by reactions.js, built like cut.js: one-shots that a module also starts itself merge within their gap or are asked after (`unless`), loops are looked after here. World positions throughout. Water on this train is still cut.js's.
// Nothing in here acts unless train 9 is on stage, or somebody announces something that only exists out there.
import { Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _l = new Vector3(), _c = new Vector3();
/** Lengths as they were made: a warning is stretched to the time there is. */ const CREAK = 1.35, RUN = 0.66, WARN = 2.4;
/** Seconds a load is in the air (HOPPER.fall): the door opens that long before it lands. */ const FALL = 0.5;
/** src/trustee/finale.js: when the press comes down for the last time and when the pond lets go; from the hooter to the stroke after it. A stand-in does neither. */ const LAST = 1.52, CRACK = 6, STROKE = 4.6;
/** Whom the ice only has for a moment. */ const HEAVY = /^(bulwark|coupler|bailiff|registrar|hewer|adjuster|diver|sealer)$/;

export function wireWorks({ ctx, eng, music, S, on, play, put, heard, later, near, plat, nodeOf, cam, now }) {
  const art = () => ctx.convoyArt ?? {}, here = () => ctx.convoy.train === 9, still = (h) => !h || h.state === 'done' || h.state === 'end', kill = (o, k, fade = 0.3) => { o[k]?.stop?.(fade); o[k] = null; }, quiet = (n, sec) => now() - (eng.last.get(n) ?? -99) > sec, fine = (v) => !!v && Number.isFinite(v.x + v.y + v.z), idOf = (p) => (typeof p === 'string' ? p : p?.id) ?? null;
  const keep = (o, k, n, opts) => { if (still(o[k])) { const h = play(n, { loop: true, fade: 0.2, ...opts }); o[k] = h.state ? h : null; } return o[k]; }, say = (n, pos, o = {}, e = null) => (fine(pos) ? put(n, pos, o) : play(n, nodeOf(e) ? { node: nodeOf(e), ...o } : o));
  /** The nearest point to the listener of a rectangle on a platform, at height y. */
  const over = (P, r, y, out) => { P.toLocal(cam(), _l); return P.toWorld(out.set(clamp(_l.x, r[0], r[2]), y, clamp(_l.z, r[1], r[3])), out); };

  // ── sheets: the main creaks and goes white, the ice runs, and it is there
  const sheetOf = (e) => { const P = plat(e.platform), d = art().sheets?.get?.(idOf(e.platform), e.sheet)?.def ?? P?.def?.sheets?.find?.((x) => x.id === e.sheet) ?? null; return P?.toWorld && d ? { P, d } : null; }, edge = (s, out = new Vector3()) => over(s.P, s.d.box, s.d.level, out), key = (e) => `${idOf(e.platform)}/${e.sheet}`;
  /** Where one hears a main from: the plate on it that is nearest. */ const main = (s) => { let at = null, bd = 1e9; for (const c of s.P.def?.colds ?? []) { if (c.sheet !== s.d.id) continue; for (const n of c.panels ?? []) { const m = s.P.markers?.get?.(n); if (!m) continue; const d = s.P.toWorld(m.pos, _q).distanceTo(cam()); if (d < bd) { bd = d; at = _q.clone(); } } } return at ?? edge(s); };
  /** 'platform/sheet' -> the creak that is warning of it */ const creaks = new Map();
  on('cold:ping', ({ pos }) => { if (!pos) return; put('cold_ping', pos); music.stir(0.04); });
  on('sheet:warn', (e) => { const s = sheetOf(e); if (!s) return; const at = main(s); if (!near(at, 80)) return; const t = Math.max(e.time ?? 0.35, 0.2); creaks.get(key(e))?.stop?.(0.02); creaks.set(key(e), put('cold_creak', at, { rate: clamp(CREAK / t, 0.85, 1.9), volume: e.by === 'player' ? 0.8 : 1.15 })); });
  on('sheet:set', (e) => { const s = sheetOf(e); if (!s) return; creaks.get(key(e))?.stop?.(0.05); creaks.delete(key(e)); const at = edge(s), t = Math.max(e.time ?? 0.6, 0.1); if (!near(at, 70)) return; if (e.to === 'ice') { if (t > 0.15) put('freeze_run', at, { rate: clamp(RUN / t, 0.75, 1.3) }); music.stir(e.by === 'player' ? 0.08 : 0.05); } else if (t > 0.3) for (let i = 0; i < 3; i++) later(0.1 + i * t * 0.3, () => put('ice_tick', edge(s, _p), { volume: 1.6, rate: 0.8 })); });
  on('sheet:state', (e) => { const s = sheetOf(e); if (!s || !here()) return; const at = edge(s); if (!near(at, 55)) return; if (e.state === 'ice') put('freeze_set', at); else if (e.state === 'water' && quiet('pond_let_go', 6)) put('hole_break', at, { volume: 0.8, rate: 0.82 }); });
  on('hole:open', ({ pos, r = 2, by }) => { if (!near(pos, 60)) return; put('hole_break', pos, { volume: by === 'trustee' ? 0.6 : clamp(r / 2.4, 0.7, 1.2) }); music.stir(0.04); });
  /** A hole skins over for a second before it is shut, and nobody announces that: the sheets are asked. */ const skins = new WeakSet(); on('hole:shut', ({ pos }) => { if (near(pos, 45) && quiet('hole_skin', 1.6) && quiet('freeze_set', 0.3)) put('freeze_set', pos, { volume: 0.6, rate: 1.2 }); });
  const skinning = () => { for (const s of art().sheets?.list ?? []) for (const h of s.holes ?? []) { if (h.state !== 'skin' || skins.has(h)) continue; skins.add(h); const P = plat(s.platform); if (!P?.toWorld) continue; const at = P.toWorld(_p.set(h.rect ? (h.rect[0] + h.rect[2]) / 2 : h.x, s.def?.level ?? 0, h.rect ? (h.rect[1] + h.rect[3]) / 2 : h.z), _p); if (near(at, 45)) put('hole_skin', at); } };

  // ── hoppers: the plate, the door half a second before the load, two tonnes, and what they do to ice
  on('hopper:ping', ({ pos }) => { if (!pos) return; put('hopper_ping', pos); music.stir(0.04); });
  on('hopper:warn', (e) => {
    const P = plat(e.platform), hop = () => art().hoppers?.get?.(idOf(e.platform), e.hopper) ?? null, f = e.fall, at = () => { const h = hop(); if (fine(h?.pos)) return h.pos; return P?.toWorld && f ? P.toWorld(_c.set(f[0], 11, f[1]), _c) : null; }, a0 = at(); if (!a0 || !near(a0, 80)) return;
    if (e.by !== 'player') put('coupler_clank', a0, { volume: 2.4, rate: 0.85, bus: 'sfx' }); /* somebody else's: one is told before the door is */ later(Math.max(0.01, (e.time ?? 0.85) - FALL), () => { const h = hop(), p = at(); if (p && (!h || h.state === 'warn' || h.state === 'falling')) put('hopper_door', p); });
  });
  let laid = -9; on('hopper:drop', ({ pos, on: what }) => { if (!pos) return; laid = now(); const d = pos.distanceTo(cam()); if (d > 90) return; put('hopper_load', pos); if (what === 'sheet' || what === 'glaze') put('salt_hiss', pos, { delay: 0.35, volume: what === 'sheet' ? 1 : 0.7 }); eng.deafen(clamp01(1 - d / 6) * 0.35); music.stir(0.07); }); on('grit:lay', ({ pos }) => { if (near(pos, 40) && now() - laid > 0.3) put('salt_hiss', pos, { volume: 0.7 }); });

  // ── boots, a hip, and being held
  const own = { slide: null, slip: null, skid: null, plant: null, wheel: null, loop: null, run: null, ring: null, grip: null };
  /** On ice a slide is not heard as one on stone: reactions.js turns its own down by this. */ const slides = () => (here() && ctx.player?.onIce ? 0 : 1), onSlip = () => ctx.player?.body?.groundCollider?.kind === 'slip';
  const gliding = () => {
    const P = ctx.player, b = P?.body, v = b ? Math.hypot(b.vel.x, b.vel.y * 0.5, b.vel.z) : 0, live = here() && !!P?.alive && !ctx.game.cinematic && !P.held && P.onIce, down = live && P.sliding, slip = down && onSlip(), slide = down && !slip, move = ctx.input?.move, idle = !move || Math.hypot(move.x, move.y) < 0.2, skid = live && !down && v > 2.5 && (idle || P.dashing);
    if (slip) keep(own, 'slip', 'slip_loop', { volume: 0, flat: true, fade: 0.08 })?.set?.({ volume: clamp(v / 11, 0.35, 1.2), rate: 0.72 + 0.03 * v }, 0.08); else if (own.slip) kill(own, 'slip', 0.18);
    if (slide) keep(own, 'slide', 'slide_ice_loop', { volume: 0, flat: true, fade: 0.05 })?.set?.({ volume: clamp(v / 11, 0.2, 1.2), rate: 0.74 + 0.028 * v }, 0.06); else if (own.slide) kill(own, 'slide', 0.14);
    if (skid) keep(own, 'skid', 'skid_loop', { volume: 0, flat: true, fade: 0.06 })?.set?.({ volume: clamp((v - 2) / 7, 0, 1), rate: 0.85 + 0.03 * v }, 0.08); else if (own.skid) kill(own, 'skid', 0.12);
  };
  on('player:held', ({ on: o, by, reason = '' } = {}) => { if (o) { if (by === 'seal') { own.grip?.stop?.(0.05); const h = play('trustee_seal_hold'); own.grip = h.state ? h : null; } else play('held_in'); eng.deafen(by === 'snap' ? 0.3 : 0.12); music.stir(0.1); return; } kill(own, 'grip', 0.12); if (o === false && reason !== 'gone' && reason !== 'replaced') play('held_break', { volume: reason === 'dash' ? 1 : 0.55, rate: reason === 'dash' ? 1 : 1.1 }); });
  /** What the cold does to somebody is not what a bullet does. */ const chilled = (info) => { if (info?.type !== 'cold') return; play('imp_rime', { volume: 2.2, rate: 0.8, flat: true }); };

  // ── packer and sealer. Fire, hurt and deaths go through the tables in reactions.js
  /** packer -> {h, ph}, sealer -> its pump */ const skates = new Map(), tanks = new Map(), /** caught in the ice just now */ iced = new WeakSet(), sprays = new Map(), hush = (e) => { skates.get(e)?.h?.stop?.(0.1); skates.delete(e); tanks.get(e)?.stop?.(0.2); tanks.delete(e); sprays.get(e)?.stop?.(0.15); sprays.delete(e); };
  const crew = () => {
    const all = ctx.enemies?.list ?? []; for (const m of [skates, tanks]) for (const e of m.keys()) if (!e.alive || !here() || !all.includes(e)) hush(e); if (!here()) return;
    for (const e of all) {
      if (!e.alive) continue; if (e.type === 'packer') { const v = e.real ? Math.hypot(e.real.x, e.real.z) : e.vel ? Math.hypot(e.vel.x, e.vel.z) : 0; let s = skates.get(e); if (!s) skates.set(e, (s = { h: null, ph: e.phase ?? 0 })); const go = !!e.onIce && v > 1.2; if (go) { if (still(s.h)) { const h = play('packer_run_loop', { node: nodeOf(e), loop: true, volume: 0, fade: 0.12 }); s.h = h.state ? h : null; } s.h?.set?.({ volume: clamp(v / 8, 0.15, 1.1), rate: 0.76 + 0.03 * v }, 0.1); } else s.h?.set?.({ volume: 0 }, 0.08); const ph = (e.phase ?? 0) % 1; if (go && (e.drive ?? 0) > 0.3 && ph < s.ph - 0.4) play('packer_kick', { node: nodeOf(e), volume: 0.6 + 0.5 * e.drive }); s.ph = ph; }
      else if (e.type === 'sealer' && still(tanks.get(e))) { const h = play('sealer_pump_loop', { node: nodeOf(e), loop: true, fade: 0.4 }); if (h.state) tanks.set(e, h); }
    }
  };
  /** Returns true when the wind-up has been given its sound. */
  const telegraph = (e, kind) => { const n = nodeOf(e); if (e.type === 'packer') { play('robot_servo', { node: n, rate: 1.85, volume: 1.4 }); return true; } if (e.type !== 'sealer') return false; if (!/spray/.test(kind)) play('robot_servo', { node: n, rate: 0.56, volume: 3 }); return true; };
  const fired = (e) => { if (e.type !== 'sealer') return false; play('sealer_lance', { node: nodeOf(e) }); return true; }, footing = (e) => (e.type === 'sealer' ? 'sealer_step' : e.type === 'packer' ? (e.onIce ? 'packer_kick' : 'packer_scrape') : null);
  on('enemy:spray', ({ enemy: e, stage, pos }) => { if (!e) return; if (stage === 'aim') play('robot_servo', { node: nodeOf(e), rate: 0.7, volume: 3 }); else if (stage === 'spray') { const h = say('sealer_spray', null, {}, e); if (h.state) sprays.set(e, h); else if (fine(pos)) put('sealer_spray', pos); music.stir(0.05); } else if (stage === 'end') { sprays.get(e)?.stop?.(0.35); sprays.delete(e); } });
  on('enemy:rime', ({ enemy: e, on: o, pos }) => { if (!e) return; say(o ? 'sealer_rime' : 'sealer_shed', pos, {}, e); if (!o) music.stir(0.08); });
  on('enemy:skid', ({ enemy: e, pos }) => { if (e || pos) say('robot_skid', pos, {}, e); }); on('enemy:through', ({ enemy: e, pos }) => { if (!e && !pos) return; const heavy = HEAVY.test(e?.type ?? ''); say('water_in', pos, { volume: heavy ? 1.6 : 1.1, rate: heavy ? 0.7 : 0.95, bus: 'sfx' }, e); music.stir(0.08); });
  on('enemy:held', ({ enemy: e, on: o, pos }) => { if (!e) return; const heavy = HEAVY.test(e.type ?? ''); if (o === false) { iced.delete(e); if (e.alive !== false) say('held_break', pos, { volume: heavy ? 1 : 0.7, rate: heavy ? 0.8 : 1.15, bus: 'sfx' }, e); return; } iced.add(e); say(heavy ? 'held_in' : 'robot_frozen', pos, heavy ? { volume: 1.2, rate: 0.78 } : {}, e); music.stir(0.07); });
  /** What was one piece of ice goes to pieces; what was frozen in under it only stops. True if that was all there is to hear of this death. */
  const gone = (e, info, pos) => { if (!e && !info) return false; const was = !!e && iced.has(e); if (e) { hush(e); iced.delete(e); } if (info?.weapon === 'frozen') { say(quiet('robot_frozen', 0.05) ? 'robot_frozen' : 'shatter', pos, {}, e); music.stir(0.07); return true; } if (!was || info?.weapon === 'drowned') return false; say('shatter', pos, { rate: HEAVY.test(e.type ?? '') ? 0.8 : 1, volume: HEAVY.test(e.type ?? '') ? 1.3 : 1 }, e); return !HEAVY.test(e.type ?? ''); };

  // ── the compressors, behind glass in the store and behind the end wall at the pond
  let turning = false, plantAt = null; const engines = () => { const g = here(), P = g ? (near(plat('pond')?.position, 75) ? plat('pond') : plat('coldstore')) : null, go = g && !!P?.enabled && !!art().plant?.active; if (P?.toWorld) { const s = P.id === 'pond'; plantAt = P.toWorld((plantAt ?? new Vector3()).set(s ? 6 : -15, s ? 9 : 8, s ? -41 : -30)); } if (go) keep(own, 'plant', 'plant_loop', { pos: plantAt, fade: 1.5 })?.set?.({ pos: plantAt, low: P.id === 'pond' ? 900 : 5200 }, 0.3); else if (own.plant) { kill(own, 'plant', turning && g ? 0.25 : 0.8); if (turning && g && plantAt) put('plant_stop', plantAt); } turning = go; };

  // ── the Trustee. It plays its hooter, its press, the seals as they leave, wall, glaze, bank and floes, its loops, the drum and the letting go itself; the rest follows from what it announces
  const T = () => ctx.trustee, joint = (...names) => { const r = T()?.rig; for (const n of names) { let o = r?.loc?.[n]; if (!o) try { o = r?.get?.(n); } catch { /* no such joint */ } if (o?.matrixWorld) return o; } return null; };
  const from = (n, o = {}, ...j) => { if (o.pos) return play(n, o); const node = o.node ?? joint(...j, 'center'); return play(n, node ? { ...o, node } : fine(T()?.center) ? { ...o, pos: T().center } : o); }, spot = (pos, n, o = {}, ...j) => (fine(pos) ? put(n, pos, o) : from(n, o, ...j));
  /** Only if nobody has played it within `wait` seconds from now. */ const unless = (n, wait, o = {}, ...j) => { const t = now(), at = o.pos?.clone?.() ?? null; later(wait, () => { if ((eng.last.get(n) ?? -99) < t - 0.5) from(n, at ? { ...o, pos: at } : o, ...j); }); };
  /** index.js says when the hooter blows, whoever asked for it: one stroke of the press belongs to it, and comes later. */ const hooted = () => { const t = now(); later(STROKE, () => { if ((eng.last.get('trustee_stamp') ?? -99) < t && !(T()?.awake && !T().active) /* it is on its way, and stamps when it has come to rest */) from('trustee_stamp', { volume: 0.8 }, 'die'); }); };
  on('trustee:start', () => { const t = now(); later(1.2, () => { if ((eng.last.get('trustee_horn') ?? -99) < t - 25) { from('trustee_horn', {}, 'horn'); hooted(); } }); });
  on('trustee:phase', ({ phase }) => { if (phase > 1) music.stir(0.3); if (phase === 2 && T()?.standin) unless('trustee_sit', 0.4); chill = 0; });
  /** Attack names are matched loosely. */
  on('trustee:attack', ({ name = '', stage, time = 1, pos }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', end = stage === 'end', lean = (o = {}) => later(0.03, () => quiet('trustee_servo', 0.3) && from('trustee_servo', o)), at = fine(pos) ? { pos } : {}; if (go) music.stir(0.05);
    if (is(/charge|plough/)) { if (tele) lean(); else if (go) unless('trustee_charge', 0.1, {}, 'share'); else if (end) { unless('trustee_bank', 0.08, at); if (fine(pos)) eng.deafen(clamp01(1 - pos.distanceTo(cam()) / 10) * 0.45); } }
    else if (is(/^seal/)) { if (tele) unless('trustee_seal_fire', Math.max(0.15, time - 0.7), {}, 'die'); } else if (is(/ring/)) { if (tele) unless('trustee_seal_fire', 0.1, {}, 'die'); }
    else if (is(/wall/)) { if (tele) lean({ rate: 1.1 }); else if (go) unless('trustee_wall', 0.1, {}, 'nozzle'); } else if (is(/glaze/)) { if (tele) lean({ rate: 1.1 }); else if (go) unless('trustee_glaze', 0.1, at, 'nozzle'); }
    else if (is(/floe/)) { if (tele) { if (fine(pos)) put('cold_creak', pos, { rate: clamp(CREAK / Math.max(time, 0.6), 0.6, 1.2) * 0.8, volume: 1.2 }); } else if (go) unless('trustee_floe', 0.08, at); }
    else if (is(/swing/)) { if (tele) lean({ rate: 0.92 }); else if (go) unless('trustee_swing', 0.06, {}, 'share'); }
    else if (is(/snap/)) { /* trustee:snap says it */ } else if (is(/rage/)) { if (go) from('trustee_servo', { rate: 1.15, volume: 1.3 }); } else if (is(/crew|call/)) { /* they are heard coming */ } else if (tele) lean();
  });
  on('trustee:seal', ({ pos, what }) => { if (what === 'player') { if (still(own.grip) && quiet('trustee_seal_hold', 0.5)) play('trustee_seal_hold'); return; } if (!near(pos, 60)) return; if (what === 'water') put('water_in', pos, { volume: 0.7, rate: 1.2, bus: 'sfx' }); else put('trustee_stamp', pos, { volume: 0.6, rate: 1.18 }); });
  on('trustee:wall', ({ on: o, pos }) => { if (!near(pos, 45)) return; if (o === false) put('shatter', pos, { volume: 0.9, rate: 0.72 }); else if (quiet('freeze_set', 0.22)) put('freeze_set', pos, { volume: 0.6, rate: 1.1 }); });
  /** How near the next cold snap is, 0..1: a layer of the score rises with it. */ let chill = 0, rise = 0; on('trustee:snap', ({ stage, time = 1.6, pos }) => { if (stage === 'warn') { rise = 1 / Math.max(time, 0.4); own.ring?.stop?.(0.05); const h = spot(pos, 'trustee_snap_warn', { rate: clamp(WARN / Math.max(time, 0.8), 0.8, 1.5) }); own.ring = h.state ? h : null; } else { rise = chill = 0; kill(own, 'ring', 0.06); spot(pos, 'trustee_snap'); const d = fine(pos) ? pos.distanceTo(cam()) : 20; eng.deafen(clamp01(1 - d / 30) * 0.3); music.stir(0.12); } });
  on('trustee:lock', ({ on: o, pos }) => spot(pos, 'trustee_lock', o === false ? { volume: 0.5, rate: 1.25 } : {})); on('trustee:defrost', ({ pos }) => unless('trustee_defrost', 0.08, fine(pos) ? { pos } : {}));
  /** Shoot now. A box says so with its hasp, a coil with the frost coming off it, the drum with its shutters. */
  on('trustee:open', ({ name = '', on: o, pos }) => { const at = fine(pos) ? { pos } : {}; if (/runner|box/.test(name)) { if (o !== false) spot(pos, 'trustee_lock', { rate: 0.78, volume: 1.2 }); else if (!T()?.dying) spot(pos, 'trustee_lock', { rate: 1.1, volume: 0.45 }); } else if (/coil/.test(name)) { if (o !== false) unless('trustee_coil_strip', 0.08, at); else if (!T()?.dying) spot(pos, 'sealer_rime', { rate: 0.8, volume: 1.2 }); } else if (/drum|core/.test(name)) { if (o !== false) unless('trustee_recharge', 0.08, {}, 'drum_c'); else if (!T()?.dying) from('trustee_servo', { rate: 0.85 }, 'drum_c'); } });
  on('trustee:hurt', ({ zone = '', point }) => { if (/drum|core/.test(zone)) spot(point, 'trustee_drum_hit'); else if (Math.random() < 0.65) spot(point, 'trustee_hurt'); });
  on('trustee:part', ({ name = '', pos }) => { if (/runner|box/.test(name)) spot(pos, 'trustee_box_break'); else if (/coil/.test(name)) spot(pos, 'trustee_coil_break'); else spot(pos, 'trustee_hurt', { rate: 0.68, volume: 1.5 }); music.stir(0.25); });
  /** In phase three it is staggered every time it recharges, and has a sound for that. */ on('trustee:stagger', ({ on: o }) => { if (!o || T()?.phase === 3) return; later(0.12, () => { if (T()?.dying || ['trustee_bank', 'trustee_box_break', 'trustee_coil_break', 'trustee_defrost', 'trustee_die'].some((n) => !quiet(n, 1.2))) return; from('trustee_hurt', { rate: 0.75, volume: 1.3 }); }); });
  on('trustee:dying', () => { for (const k of ['loop', 'run', 'ring', 'grip']) kill(own, k, 0.6); from('trustee_die', {}, 'drum_c'); unless('trustee_stamp', LAST + 0.2, { volume: 0.7 }, 'die'); const t = now(); later(CRACK + 0.25, () => { for (const n of ['pond_let_go', 'trustee_settle']) if ((eng.last.get(n) ?? -99) < t) from(n); }); }); on('trustee:dead', () => { for (const k of ['loop', 'run', 'ring']) kill(own, k, 0.8); });
  const last = new Vector3(NaN); let pace = 0; const standing = (dt) => {
    const R = T(), there = here() && !!R && !!(R.active || R.awake) && !R.dead && !R.dying && R.phase !== 0; if (there && still(own.loop) && !heard('trustee_loop')) { const h = from('trustee_loop', { loop: true, fade: 1.5 }); own.loop = h.state ? h : null; } else if (!there && own.loop) kill(own, 'loop', 1.2);
    const v = there && fine(R.center) && fine(last) ? R.center.distanceTo(last) / dt : 0; if (there && fine(R.center)) last.copy(R.center); else last.set(NaN, NaN, NaN); pace = damp(pace, Math.min(v, 25), 4, dt); if (there && pace > 2.5 && (own.run || !heard('trustee_run_loop'))) { if (still(own.run)) { const h = from('trustee_run_loop', { loop: true, volume: 0, fade: 0.3 }); own.run = h.state ? h : null; } own.run?.set?.({ volume: clamp01(pace / 11), rate: 0.72 + 0.024 * pace }, 0.15); } else if (own.run) kill(own, 'run', 0.5);
  };

  // ── the stop valve: the wheel goes round, brass meets brass, and a harbour finds out
  on('stopvalve:turn', ({ pos, seconds = 6 } = {}) => { const at = pos?.clone?.() ?? null, turn = clamp(seconds * 0.4, 1, 2.6), one = (n, o = {}) => (at ? put(n, at, o) : play(n, o)); kill(own, 'wheel', 0.05); const h = play('valve_wheel_loop', { ...(at ? { pos: at } : {}), loop: true, fade: 0.1 }); own.wheel = h.state ? h : null; later(turn, () => { kill(own, 'wheel', 0.1); one('valve_shut'); }); for (const [t, v, r] of [[turn + 1.4, 0.8, 1], [turn + 2.9, 1, 0.86], [turn + 4.9, 0.7, 1.1]]) later(t, () => play('ice_boom', { volume: v, rate: r })); });

  const score = (dt) => { if (rise > 0) chill = Math.min(1, chill + rise * dt); music.gate?.('snap', here() && ctx.trustee?.active ? chill : 0); };
  return {
    telegraph, fired, gone, footing, slides, chilled, hooted,
    update(dt) { score(dt); if (!here() && !skates.size && !tanks.size && !Object.values(own).some(Boolean)) return; if (here()) skinning(); gliding(); crew(); engines(); standing(dt); },
    reset() { for (const m of [skates, tanks]) for (const e of [...m.keys()]) hush(e); for (const h of sprays.values()) h?.stop?.(0.1); sprays.clear(); for (const h of creaks.values()) h?.stop?.(0.05); creaks.clear(); for (const k of Object.keys(own)) kill(own, k, 0.2); turning = false; chill = rise = pace = 0; last.set(NaN, NaN, NaN); laid = -9; },
  };
}
