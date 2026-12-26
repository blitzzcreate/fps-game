// Events in, sounds out. Everything other modules announce on the bus gets its sound here, so they do not have to ask for it.
import { Vector3 } from 'three';
import { clamp, clamp01 } from '../core/math.js';

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _w = new Vector3();
const HIT = { metal: 'imp_metal', grate: 'imp_grate', salt: 'imp_salt', robot: 'imp_robot', armor: 'imp_armor', shield: 'imp_shield', glass: 'imp_glass', rubber: 'imp_salt', concrete: 'imp_salt' };
const STEP = { metal: 'step_metal', armor: 'step_metal', grate: 'step_grate', salt: 'step_salt', rubber: 'step_salt', concrete: 'step_salt' };
const BOOM = { small: 'exp_small', medium: 'exp_medium', large: 'exp_large', boss: 'exp_boss', grenade: 'exp_grenade', barrel: 'exp_barrel' }, SHOCK = { small: 7, medium: 12, large: 26, boss: 60, grenade: 11, barrel: 13 };
const FIRE = { drudge: 'drudge_fire', bulwark: 'bulwark_fire', wasp: 'wasp_fire', lancer: 'lancer_fire' }, DIE = { drudge: 'drudge_die', skitter: 'skitter_die', bulwark: 'bulwark_die', wasp: 'wasp_die', lancer: 'lancer_die' };
/** The moving part of an enemy, raider or boss, whatever its module calls it. */
const nodeOf = (e) => e?.audioNode ?? e?.root ?? e?.object3D ?? e?.node ?? e?.group ?? e?.target?.root ?? null;

export function wire(ctx, eng, music, beds) {
  const E = ctx.events, S = { slide: null, heart: null, tail: 0, lastFire: 0, riders: new Map(), bugs: new Map(), wasps: new Map(), missiles: new Map(), near: new Map(), lance: null, saw: null, beam: null, boss: null, hush: false, health: 1, hurtAt: -9 };
  const play = (n, o) => { if (n === 'boss_horn') S.hornAt = now(); return eng.play(n, o); }, on = (n, f) => E.on(n, f), now = () => (eng.live ? eng.now : 0); const cam = () => eng.earPos; const plat = (p) => (typeof p === 'string' ? ctx.convoy.get(p) : p) ?? null;
  /** One-shot in the world, muffled at birth if something stands in between. */
  const put = (n, pos, o = {}) => { const v = play(n, { pos, ...o }); if (v.spatial && v.dist < 70) eng.judge(v); return v; };
  const later = (sec, f) => { S.timers.push([sec, f]); }; S.timers = [];

  // ── the player's guns
  on('weapon:fire', ({ weapon, team, last, origin }) => {
    if (team && team !== 'player') return; const t = now();
    if (weapon === 'kestrel') { play('kestrel_fire'); S.tail = 0.13; if (Math.random() < 0.65) shell('casing', 0.34 + Math.random() * 0.25, 1); } else if (weapon === 'anvil') play('anvil_fire'); else if (weapon === 'longbow') play('longbow_fire'); else play('kestrel_fire');
    if (last) play('dry_fire', { delay: 0.05, volume: 0.9 }); else { const w = ctx.weapons?.current; if (weapon === 'kestrel' && w && w.mag <= 6) play('low_ammo', { delay: 0.012, rate: 1.12 - w.mag * 0.025, volume: 0.9 }); } music.stir(0.012); S.lastFire = t;
  });
  const shell = (n, delay, rate) => { const p = ctx.player; if (!p?.body) return; _a.copy(p.forward).setY(0).normalize(); _b.set(-_a.z, 0, _a.x); _w.copy(p.body.pos).addScaledVector(_b, 0.9 + Math.random() * 0.7).addScaledVector(_a, (Math.random() - 0.5) * 0.8); if (p.body.platform) play(n, { pos: _w, platform: p.body.platform, delay, rate }); };
  on('weapon:dry', () => play('dry_fire'));
  on('weapon:reload', ({ weapon, stage, cycle }) => {
    if (weapon === 'kestrel') { const n = { mag_out: 'kestrel_mag_out', mag_in: 'kestrel_mag_in', bolt: 'kestrel_bolt' }[stage]; if (n) play(n); }
    else if (weapon === 'anvil') { if (stage === 'shell') play('anvil_shell'); else if (stage === 'bolt') { play('anvil_pump', cycle ? undefined : { delay: 0.05 }); if (cycle) shell('casing', 0.42, 0.72); } }
    else if (weapon === 'longbow') { const n = { mag_out: 'longbow_cell_out', mag_in: 'longbow_cell_in', bolt: 'longbow_cycle' }[stage]; if (n) play(n); } if (stage === 'start') play('ads_out', { volume: 1.4 });
  });
  on('weapon:switch', () => play('weapon_swap')); on('weapon:ads', ({ on: o }) => play(o ? 'ads_in' : 'ads_out')); on('weapon:melee', ({ hit }) => { play('melee_swing', { offset: 0.06 }); if (hit) play('melee_hit'); });
  on('grenade:throw', () => play('grenade_throw')); on('pickup', ({ kind }) => play(kind === 'health' ? 'pickup_health' : 'pickup_ammo', { rate: kind === 'grenade' ? 0.85 : 1 }));

  /**
   * Handling sounds are cued from the weapon's own action clock, so that the seat of a magazine or the close of a bolt lands on its frame and the
   * scrape before it is heard before it. The events above do the same job a little later for anything that has no clock; the second call is dropped.
   */
  const LEAD = { kestrel_mag_in: 0.080, kestrel_bolt: 0.152, longbow_cell_in: 0.120, longbow_cycle: 0.09, anvil_shell: 0.056 };
  const cuesFor = (a) => { const W = ctx.weapons, id = W.arsenal.id, r = a.r, c = []; const cue = (t, n, o) => c.push([t, n, o]);
    if (a.kind === 'reload' && r) { cue(r.in - LEAD[id === 'longbow' ? 'longbow_cell_in' : 'kestrel_mag_in'], id === 'longbow' ? 'longbow_cell_in' : 'kestrel_mag_in'); if (r.bolt) id === 'longbow' ? cue(r.bolt - LEAD.longbow_cycle, 'longbow_cycle', { rate: 1.2 }) : cue(r.bolt - LEAD.kestrel_bolt, 'kestrel_bolt'); }
    else if (a.kind === 'reload' && a.phase === 'shell') cue(a.phaseT + W.defs[id].reload.seat - LEAD.anvil_shell, 'anvil_shell'); else if (a.kind === 'melee') cue(0.03, 'melee_swing'); else if (a.kind === 'grenade') cue(0.08, 'grenade_throw'); else if (a.kind === 'holster') cue(0, 'weapon_swap'); else if (a.kind === 'inspect') { cue(0.15, 'weapon_swap', { volume: 0.7 }); cue(1.9, 'weapon_swap', { volume: 0.6, rate: 0.92 }); } return c; };
  const handling = () => { const a = ctx.weapons?.arsenal?.action ?? null, key = a && a.phase ? a.phaseT : 0; if (a !== S.act || key !== S.actKey) { S.act = a; S.actKey = key; S.cues = a ? cuesFor(a) : null; if (S.cues) S.cues = S.cues.filter((c) => a.t <= c[0] + 0.1); } if (S.cues) while (S.cues.length && a.t >= S.cues[0][0]) { const [, n, o] = S.cues.shift(); play(n, o); } };

  // ── the player's body
  on('player:step', ({ surface, speed = 5 }) => { const s = clamp(speed / 5.6, 0.35, 1.6); play(STEP[surface] ?? 'step_metal', { volume: 0.55 + 0.5 * (s - 0.35), rate: 0.94 + 0.05 * s }); });
  on('player:jump', () => play('jump')); on('player:dash', () => play('dash')); on('player:mantle', () => play('mantle'));
  on('player:land', ({ speed = 5, surface }) => { if (speed < 3) return void play(STEP[surface] ?? 'step_metal', { volume: 1 }); if (speed > 10.5) { play('land_hard', { volume: clamp(speed / 14, 0.75, 1.35) }); beds.nextGroan = Math.min(beds.nextGroan, 0.5); } else play('land_light', { volume: clamp(speed / 7.5, 0.6, 1.3) }); if (surface === 'salt' || surface === 'grate') play(STEP[surface], { volume: 1.3 }); });
  on('player:slide', ({ on: o, surface }) => { if (o) { play('slide_start'); S.slide?.stop(0.05); S.slide = play('slide_loop', { loop: true, volume: 0.9, fade: 0.06, rate: surface === 'grate' ? 1.12 : 1 }); } else { S.slide?.stop(0.16); S.slide = null; } });
  on('player:leap', () => { play('jump', { volume: 1.2, rate: 0.9 }); music.stir(0.15); }); on('player:salt', () => { play('land_hard', { volume: 1.2, rate: 0.8 }); play('imp_salt', { volume: 3, rate: 0.6 }); });
  on('player:dodge', () => play('robot_servo', { volume: 0.6, rate: 1.4 })); on('player:damage', ({ amount = 10, info, health }) => { const k = clamp(amount / 22, 0.5, 1.5); play('hurt', { volume: 0.6 + 0.4 * k, rate: 1.08 - 0.1 * k }); music.stir(0.08 + amount * 0.004); S.hurtAt = now(); if (health !== undefined) S.health = health / (ctx.player?.maxHealth ?? 100); if (info?.type === 'explosive') eng.deafen(clamp01(amount / 55)); });
  on('player:heal', ({ source, amount = 0 }) => { S.health = clamp01((ctx.player?.health ?? 100) / (ctx.player?.maxHealth ?? 100)); if (source !== 'regen' && amount >= 5) play('heal'); }); on('player:death', () => { play('player_death'); S.slide?.stop(0.1); S.slide = null; });

  // ── bullets arriving
  on('impact', ({ point, surface, team, weapon, platform, target, dir, normal }) => {
    if (!point) return; const own = team === 'player', d = point.distanceTo(cam()); if (d > (own ? 120 : 55) || (target && target.id === 'player')) return; if (weapon === 'melee') { return; } const n = HIT[surface] ?? 'imp_metal', big = weapon === 'longbow' || weapon === 'lance' ? 1.6 : weapon === 'battery' ? 1.35 : weapon === 'anvil' ? 0.75 : 1;
    put(n, point, { platform, volume: big * (own ? 1 : 0.85), rate: weapon === 'battery' || weapon === 'longbow' ? 0.82 : 1 }); if ((surface === 'metal' || surface === 'armor') && dir && normal && !target) { const graze = 1 - Math.abs(dir.dot(normal)); if (Math.random() < 0.06 + 0.4 * graze * graze) put('ricochet', point, { platform, volume: 0.6 + 0.5 * graze }); }
  });
  on('hit', ({ team, killed, blocked, zone, target, type }) => {
    if (team !== 'player' || !target || target.id === 'player') return; if (blocked) return; const crit = zone === 'head' || zone === 'core' || zone === 'weak'; if (killed) { play('killconfirm', { rate: crit ? 1.12 : 1 }); music.stir(0.07); } play(crit ? 'hitmark_crit' : 'hitmark', { volume: type === 'explosive' ? 0.8 : 1, rate: killed ? 0.92 : 1 }); music.stir(0.006);
  });
  /** Closest approach of a straight shot to the listener's head. */
  const whizz = (from, to, k = 1) => { _a.subVectors(to, from); const L2 = _a.lengthSq(); if (L2 < 9) return; const u = clamp01(_b.subVectors(cam(), from).dot(_a) / L2); if (u < 0.04 || u > 0.985) return; _c.copy(from).addScaledVector(_a, u); const d = _c.distanceTo(cam()); if (d < 4.5) play('bolt_whizz', { pos: _c, volume: k * (1.15 - d * 0.12), rate: 0.95 + Math.random() * 0.2 }); };
  on('tracer', ({ from, to, team, weapon }) => { if (team !== 'player') whizz(from, to, weapon === 'lancer' ? 1.3 : 1); });

  // ── things flying
  on('projectile:spawn', ({ p }) => { if (['missile', 'rocket'].includes(p.kind)) { const h = play('missile_loop', { pos: p.pos, loop: true, volume: p.kind === 'rocket' ? 0.8 : 1 }); if (h.set) S.missiles.set(p, h); } });
  const gone = ({ p }) => { S.missiles.get(p)?.stop(0.05); S.missiles.delete(p); S.near.delete(p); }; on('projectile:end', gone); on('projectile:hit', gone);
  on('projectile:hit', ({ p, point }) => { if (p.kind === 'harpoon') put('harpoon_hit', point); });
  on('projectile:bounce', ({ p, point, surface, speed = 4 }) => { if (surface === 'salt') put('imp_salt', point, { volume: 0.5 }); else if (p.kind === 'grenade' || p.kind === 'debris') put('grenade_bounce', point, { volume: clamp(speed / 8, 0.25, 1.1), rate: p.kind === 'debris' ? 0.7 : 1 }); });
  on('explosion', ({ pos, kind = 'medium', radius = 4, platform }) => {
    const n = BOOM[kind] ?? 'exp_medium', d = pos.distanceTo(cam()); put(n, pos, { platform: plat(platform) }); const k = clamp01(1 - d / SHOCK[kind] ) || 0; if (k > 0.05) eng.deafen(k ** 1.2 * ({ small: 0.45, grenade: 0.8, barrel: 0.8, medium: 0.8, large: 1, boss: 1 }[kind] ?? 0.7)); music.stir(0.05);
    if (kind !== 'small' || Math.random() < 0.3) { _w.copy(pos).x += (Math.random() - 0.5) * radius; later(0.35 + Math.random() * 0.4 + d / 343, () => put('debris', _w.copy(pos), { platform: plat(platform), volume: kind === 'large' || kind === 'boss' ? 1.8 : 1, rate: kind === 'large' || kind === 'boss' ? 0.75 : 1 })); }
  });

  // ── robots
  on('enemy:spawn', ({ enemy }) => { if (enemy.type === 'wasp') { const h = play('wasp_loop', { node: nodeOf(enemy), loop: true }); if (h.set) S.wasps.set(enemy, h); } });
  on('enemy:alert', ({ enemy }) => { const n = nodeOf(enemy); if (enemy.type === 'skitter') play('skitter_screech', { node: n, volume: 0.8 }); else if (enemy.type !== 'wasp') play('drudge_alert', { node: n, rate: { bulwark: 0.62, lancer: 1.2 }[enemy.type] ?? 1, volume: enemy.type === 'bulwark' ? 1.4 : 1 }); });
  on('enemy:telegraph', ({ enemy, kind = '', time = 1 }) => {
    const n = nodeOf(enemy); if (enemy.type === 'lancer') { S.lancers ??= new Map(); S.lancers.get(enemy)?.stop(0.05); const h = play('lancer_charge', { node: n, rate: clamp(1.6 / Math.max(time, 0.3), 0.6, 2.2) }); if (h.set) S.lancers.set(enemy, h); }
    else if (enemy.type === 'skitter') play(Math.random() < 0.5 ? 'skitter_screech' : 'robot_servo', { node: n, rate: 1.1 }); else if (enemy.type === 'bulwark') { play('robot_servo', { node: n, rate: 0.6, volume: 3 }); if (/slam|charge|bash/.test(kind)) play('drudge_alert', { node: n, rate: 0.55, volume: 1.5 }); } else play('robot_servo', { node: n, volume: 1.5 });
  });
  on('enemy:fire', ({ enemy, muzzle, weapon = '' }) => { const ty = enemy.type; music.stir(0.012); if (ty === 'skitter') return void play(/leap|jump/.test(weapon) ? 'skitter_leap' : 'skitter_bite', { node: nodeOf(enemy) }); if (ty === 'bulwark' && /slam|bash|melee/.test(weapon)) return void play('bulwark_slam', { node: nodeOf(enemy) }); if (ty === 'lancer') S.lancers?.get(enemy)?.stop(0.03); const o = muzzle ? { pos: muzzle } : { node: nodeOf(enemy) }; const v = play(FIRE[ty] ?? 'drudge_fire', o); if (v.spatial && v.dist < 60) eng.judge(v); });
  on('enemy:step', ({ enemy, pos, weight = 0.5 }) => {
    if (enemy.type === 'skitter') { let b = S.bugs.get(enemy); if (!b) S.bugs.set(enemy, (b = { h: null, heat: 0 })); b.heat = 0.28; if (!b.h || b.h.state === 'done') b.h = play('skitter_run', { node: nodeOf(enemy), loop: true, fade: 0.04 }); return; }
    if (!pos || pos.distanceTo(cam()) > 48) return; const heavy = enemy.type === 'bulwark'; play(heavy ? 'bulwark_step' : 'drudge_step', { pos, volume: heavy ? 0.7 + 0.5 * weight : 0.5 + 0.8 * weight, rate: enemy.type === 'lancer' ? 1.12 : 1 }); if (!heavy && Math.random() < 0.12) play('robot_servo', { pos, volume: 0.8 });
  });
  on('enemy:hurt', ({ enemy, zone }) => { if (enemy.type === 'skitter') play('drudge_hurt', { node: nodeOf(enemy), rate: 1.5, volume: 0.7 }); else if (enemy.type === 'wasp') play('drudge_hurt', { node: nodeOf(enemy), rate: 1.8, volume: 0.6 }); else if (Math.random() < (zone === 'head' ? 1 : 0.45)) play('drudge_hurt', { node: nodeOf(enemy), rate: enemy.type === 'bulwark' ? 0.62 : 1 }); });
  on('enemy:shield', ({ point }) => { if (point) put('imp_shield', point, { volume: 0.9 }); });
  on('enemy:death', ({ enemy, type, pos, platform }) => { put(DIE[type ?? enemy?.type] ?? 'drudge_die', pos, { platform: plat(platform) }); S.wasps.get(enemy)?.stop(0.08); S.wasps.delete(enemy); S.bugs.get(enemy)?.h?.stop?.(0.08); S.bugs.delete(enemy); S.lancers?.get(enemy)?.stop(0.05); S.lancers?.delete(enemy); });

  // ── turrets and raiders
  on('turret:active', ({ on: o }) => o && play('turret_dismount', { volume: 0.6 })); on('turret:mount', () => play('turret_mount')); on('turret:dismount', () => { play('turret_dismount'); S.lance?.stop(0.2); S.lance = null; });
  on('turret:fire', ({ id }) => { play(id === 'harpoon' ? 'harpoon_fire' : id === 'lance' ? 'lance_fire' : 'battery_fire'); music.stir(0.015); if (id === 'lance') { S.lance?.stop(0.03); S.lance = null; later(0.3, () => eng.deafen(0.4)); } }); on('turret:heat', ({ overheated }) => { if (overheated && !S.hot) play('battery_overheat'); S.hot = overheated; });
  on('turret:charge', ({ id, charge = 0, ready }) => { if (id !== 'lance') return; if (charge > (S.ch ?? 0) && charge > 0.01 && !S.lance) S.lance = play('lance_charge', { loop: false }); if (charge < (S.ch ?? 0) - 0.02 && S.lance) { S.lance.stop(0.25); S.lance = null; } if (ready && !S.rdy) play('lance_ready'); S.rdy = ready; S.ch = charge; });
  on('raider:spawn', ({ raider }) => { const h = play('raider_loop', { node: nodeOf(raider), loop: true, rate: 0.95 + Math.random() * 0.12 }); if (h.set) S.riders.set(raider, h); }); on('raider:fire', ({ raider, muzzle }) => play('raider_fire', muzzle ? { pos: muzzle } : { node: nodeOf(raider) })); on('raider:death', ({ raider, pos }) => { put('raider_die', pos); S.riders.get(raider)?.stop(0.12); S.riders.delete(raider); });

  // ── Foreman
  const rig = () => ctx.boss?.rig, bossNode = () => rig()?.root ?? nodeOf(ctx.boss) ?? null, bone = (loc, name) => rig()?.loc?.[loc] ?? rig()?.get?.(name) ?? bossNode(); const fromBoss = (n, o = {}) => { const node = o.node ?? bossNode(); return play(n, node ? { ...o, node } : o); };
  on('boss:start', () => { if (now() - S.hornAt > 14) { fromBoss('boss_horn', { node: bone('horn', 'head') }); } }); S.hornAt = -99;
  on('boss:phase', ({ phase }) => { if (phase === 2) fromBoss('boss_roar', { node: bone('horn', 'head') }); if (phase !== 2) { S.saw?.stop(0.8); S.saw = null; } music.stir(0.3); });
  // The boss module makes some of its own noise (launches, slams, doors); what is played here fills in the rest, and equal names within a moment merge.
  on('boss:attack', ({ name = '', stage, time = 1, pos }) => {
    const saw = /sweep|saw/.test(name), beam = /beam/.test(name), slam = /slam|clamp|fist/.test(name), at = (n, x = {}) => (pos ? play(n, { pos, ...x }) : fromBoss(n, x));
    if (stage === 'telegraph') {
      if (beam) { S.beamCh?.stop?.(0.05); S.beamCh = fromBoss('boss_beam_charge', { node: bone('furnace', 'torso'), rate: clamp(2.6 / Math.max(time, 0.6), 0.6, 2.4) }); } else fromBoss('boss_servo', { node: saw || slam ? bone('joint_r', 'arm_r') : bossNode(), rate: slam ? 0.85 : 1.05, volume: 1.1 });
      if (saw && !S.saw) S.saw = fromBoss('boss_saw_loop', { node: bone('hub', 'wheel'), loop: true, fade: 0.9, volume: 0.55, rate: 0.7 }); if (name === 'missiles') play('warning', { volume: 0.7 });
    } else if (stage === 'start') {
      if (saw) { if (!S.saw || S.saw.state === 'done') S.saw = fromBoss('boss_saw_loop', { node: bone('hub', 'wheel'), loop: true, fade: 0.15 }); S.saw.set?.({ volume: 1.15, rate: 1.08 }, 0.12); } if (beam) { S.beamCh?.stop?.(0.12); S.beamCh = null; S.beam?.stop(0.1); S.beam = fromBoss('boss_beam_loop', { node: bone('furnace', 'torso'), loop: true, fade: 0.06 }); } if (slam) at('boss_slam'); if (name === 'cannon') at('boss_cannon'); music.stir(0.06);
    } else if (stage === 'end') { if (saw && S.saw) { S.saw.set?.({ rate: 0.6, volume: 0.6 }, 0.35); S.saw.stop(1.1); S.saw = null; } if (beam) { S.beam?.stop(0.25); S.beam = null; S.beamCh?.stop?.(0.1); S.beamCh = null; } }
  });
  on('boss:hurt', ({ point, zone }) => { if (zone === 'furnace' || zone === 'core') { put('boss_hurt', point ?? cam(), { volume: 1.5, rate: 0.85 }); fromBoss('boss_roar', { node: bone('horn', 'head'), delay: 0.5 }); } else if (Math.random() < 0.55) point ? put('boss_hurt', point, { volume: 0.8 }) : fromBoss('boss_hurt'); }); on('boss:part', ({ name = '', pos }) => { const arm = name === 'arm'; put(arm ? 'boss_arm_rip' : 'boss_armor_break', pos ?? cam()); if (arm) { S.saw?.stop(1.2); S.saw = null; } });
  on('boss:stagger', ({ on: o }) => { if (o) { fromBoss('boss_hurt', { rate: 0.75, volume: 1.3 }); fromBoss('boss_servo', { rate: 0.7, delay: 0.3 }); } }); on('boss:dying', () => { for (const k of ['beam', 'saw', 'beamCh']) { S[k]?.stop?.(0.6); S[k] = null; } fromBoss('boss_die'); }); on('boss:dead', () => { S.boss?.stop?.(2); });

  // ── vehicles, weather, mission
  on('convoy:sever', ({ ids }) => { const p = plat(ids?.at(-1)); if (p) later(0.12, () => play('sever_blast', { pos: _w.set(p.position.x, 4.5, p.position.z - p.size[2] / 2), platform: p })); later(2.2, () => play('metal_groan', { volume: 4, rate: 0.75, bus: 'sfx' })); music.stir(0.3); });
  on('convoy:bump', ({ strength = 0.5, pos, id }) => { const o = pos ? { pos, platform: plat(id) } : { platform: plat(id) }; play('coupler_clank', { ...o, volume: 1.2 + strength * 3, rate: 1.05 - 0.25 * strength, bus: 'sfx' }); if (strength > 0.5) play('metal_groan', { ...o, volume: 2 + 2 * strength, rate: 0.85, bus: 'sfx', delay: 0.12 }); });
  on('objective', ({ text }) => text && play('objective')); on('checkpoint', () => play('checkpoint', { delay: 0.25 }));
  on('settings:change', () => eng.applySettings());

  const V = { hist: new Vector3() };
  return {
    update(dt, realDt) {
      if (dt > 0) { for (let i = S.timers.length - 1; i >= 0; i--) { const T = S.timers[i]; if ((T[0] -= dt) <= 0) { S.timers.splice(i, 1); T[1](); } } if (S.tail > 0 && (S.tail -= dt) <= 0) play('kestrel_tail'); }
      if (S.slide?.set) { const b = ctx.player?.body, v = b ? Math.hypot(b.vel.x, b.vel.z) : 6; S.slide.set({ volume: clamp(v / 9, 0.25, 1.15), rate: 0.78 + v * 0.028 }, 0.05); if (!ctx.player?.sliding && ctx.player && 'sliding' in ctx.player && S.slide.age > 0.4) { S.slide.stop(0.15); S.slide = null; } }
      // Low health: heartbeat up, the world drawn in a little
      const P = ctx.player; if (P) { const h = P.alive ? clamp01(P.health / (P.maxHealth || 100)) : 1; S.health = h; const k = P.alive && ctx.game.state === 'playing' ? clamp01((0.38 - h) / 0.3) : 0; if (k > 0.02) { if (!S.heart || S.heart.state === 'done') S.heart = play('heartbeat_loop', { loop: true, volume: 0, fade: 0.3 }); S.heart.set?.({ volume: 0.35 + 0.8 * k, rate: 1 + 0.28 * k }, 0.3); } else if (S.heart) { S.heart.stop(0.6); S.heart = null; } eng.muffle = 0.30 * k; }
      const br = rig()?.root, up = !!br?.visible && !ctx.boss.dead; if (up && (!S.boss || S.boss.state === 'done')) S.boss = play('boss_loop', { node: br, loop: true, fade: 1.5 }); else if (!up && S.boss) { S.boss.stop?.(1.5); S.boss = null; }
      if (ctx.game.cinematic && !S.skiff && (S.look = (S.look ?? 0) - realDt) <= 0) { S.look = 0.25; const o = ctx.scene.getObjectByName('skiff'); if (o?.visible) S.skiff = Object.assign(play('skiff_loop', { node: o, loop: true, fade: 0.4 }), { craft: o }); } if (S.skiff && !S.skiff.craft?.visible) { S.skiff.stop?.(0.5); S.skiff = null; }
      if (dt <= 0) return; handling();
      for (const [e, b] of S.bugs) { b.heat -= dt; b.h?.set?.({ volume: b.heat > 0 ? 1 : 0 }, b.heat > 0 ? 0.03 : 0.07); if (b.heat < -1.5 && b.h) { b.h.stop?.(0.05); b.h = null; } }
      for (const [r, h] of S.riders) if (r.alive === false) { h.stop(0.2); S.riders.delete(r); } for (const [e, h] of S.wasps) if (e.alive === false) { h.stop(0.1); S.wasps.delete(e); } if (S.beam && S.beam.state === 'done') S.beam = null;
      // Projectiles: missiles drag their sound along, everything hostile hisses as it goes by
      for (const p of ctx.combat.projectiles) { const m = S.missiles.get(p); if (m) m.set({ pos: p.pos }, 0.02); if (p.team === 'player' || !p.alive) continue; const d2 = p.pos.distanceToSquared(cam()), was = S.near.get(p); S.near.set(p, d2); if (was !== undefined && was < 22 && d2 > was && !(was < 0)) { const sp = p.vel.length(); if (sp > 14) play('bolt_whizz', { pos: p.pos, volume: clamp(1.2 - Math.sqrt(was) * 0.16, 0.2, 1.1) * (m ? 1.4 : 1), rate: clamp(sp / 90, 0.55, 1.15) }); S.near.set(p, -1); } }
      if (S.near.size > 200) S.near.clear();
    },
    reset() { for (const k of ['slide', 'heart', 'lance', 'saw', 'beam', 'beamCh', 'boss', 'skiff']) { S[k]?.stop?.(0.2); S[k] = null; } for (const m of [S.riders, S.wasps, S.missiles]) { for (const h of m.values()) h.stop?.(0.15); m.clear(); } for (const b of S.bugs.values()) b.h?.stop?.(0.1); S.bugs.clear(); S.lancers?.clear(); S.near.clear(); S.timers.length = 0; S.tail = 0; S.ch = 0; S.rdy = false; S.hot = false; S.health = 1; },
    S,
  };
}
