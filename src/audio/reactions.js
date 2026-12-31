// Events in, sounds out. Everything other modules announce on the bus gets its sound here, so they do not have to ask for it.
import { Vector3 } from 'three';
import { clamp, clamp01 } from '../core/math.js';
import { RUN_NEXT } from './score.js';
import { wireYard } from './yard.js';
import { wireTown } from './town.js';
import { wireOffice } from './office.js';
import { wirePit } from './pit.js';
import { wireAir } from './air.js';
import { wireCut } from './cut.js';
import { wireWorks } from './works.js';
import { wireStation } from './station.js';
import { wireMinster } from './minster.js';
import { wireLodestar } from './lodestar.js';

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _w = new Vector3();
const HIT = { metal: 'imp_metal', grate: 'imp_grate', salt: 'imp_salt', robot: 'imp_robot', armor: 'imp_armor', shield: 'imp_shield', glass: 'imp_glass', rubber: 'imp_salt', concrete: 'imp_concrete', gravel: 'imp_gravel', slag: 'imp_slag', brick: 'imp_brick', paving: 'imp_paving', plaster: 'imp_plaster', wood: 'imp_wood', marble: 'imp_marble', lino: 'imp_lino', carpet: 'imp_carpet', paper: 'imp_paper', rocksalt: 'imp_rocksalt', rubble: 'imp_rubble', belt: 'imp_belt', canvas: 'imp_canvas', rope: 'imp_rope', stone: 'imp_stone', timber: 'imp_timber', mud: 'imp_mud', water: 'imp_water', ice: 'imp_ice', grit: 'imp_salt', rime: 'imp_rime', cork: 'imp_cork', pan: 'imp_pan', brine: 'imp_brine', board: 'imp_board', crystal: 'imp_crystal', slate: 'imp_slate', porcelain: 'imp_porcelain', saltstone: 'imp_saltstone', saltwet: 'imp_saltstone', granite: 'imp_granite', gravestone: 'imp_granite', lead: 'imp_lead', oak: 'imp_oak', puddle: 'imp_water', gilt: 'imp_gilt', steel: 'imp_steel', plating: 'imp_steel', brass: 'imp_brass', teak: 'imp_teak', chain: 'imp_chain' };
const STEP = { metal: 'step_metal', armor: 'step_metal', grate: 'step_grate', salt: 'step_salt', rubber: 'step_salt', concrete: 'step_concrete', gravel: 'step_gravel', paving: 'step_paving', plaster: 'step_plaster', wood: 'step_wood', marble: 'step_marble', lino: 'step_lino', carpet: 'step_carpet', /* the tops of cabinets and stacks */ paper: 'step_wood', rocksalt: 'step_rocksalt', rubble: 'step_rubble', belt: 'step_belt', canvas: 'step_canvas', rope: 'step_rope', stone: 'step_stone', timber: 'step_timber', mud: 'step_mud', water: 'step_water', ice: 'step_ice', grit: 'step_grit', rime: 'step_rime', /* the tops of things in the cold store */ cork: 'step_rime', pan: 'step_pan', brine: 'step_brine', board: 'step_board', crystal: 'step_crystal', slate: 'step_slate', /* insulators and jars */ porcelain: 'step_slate', saltstone: 'step_saltstone', saltwet: 'step_saltwet', granite: 'step_granite', gravestone: 'step_granite', lead: 'step_lead', oak: 'step_oak', puddle: 'step_puddle', gilt: 'step_granite', steel: 'step_steel', teak: 'step_teak', chain: 'step_chain', plating: 'step_plating', /* the binnacle */ brass: 'step_steel' };
const BOOM = { small: 'exp_small', medium: 'exp_medium', large: 'exp_large', boss: 'exp_boss', grenade: 'exp_grenade', barrel: 'exp_barrel' }, SHOCK = { small: 7, medium: 12, large: 26, boss: 60, grenade: 11, barrel: 13 };
const FIRE = { drudge: 'drudge_fire', bulwark: 'bulwark_fire', wasp: 'wasp_fire', lancer: 'lancer_fire', thumper: 'thumper_fire', pointsman: 'pointsman_baton', coupler: 'coupler_throw', lineman: 'lineman_fire', bailiff: 'bailiff_fire', usher: 'usher_fire', registrar: 'registrar_fire', shotfirer: 'shotfirer_throw', hewer: 'hewer_fire', rigger: 'rigger_fire', legger: 'legger_fire', packer: 'packer_fire', jumper: 'jumper_fire' }, DIE = { brasshand: 'brasshand_die', keeper: 'keeper_die', verger: 'verger_die', mason: 'mason_die', jumper: 'jumper_die', condenser: 'condenser_die', packer: 'packer_die', sealer: 'sealer_die', legger: 'legger_die', diver: 'diver_die', rigger: 'rigger_die', adjuster: 'adjuster_die', shotfirer: 'shotfirer_die', hewer: 'hewer_die', usher: 'usher_die', registrar: 'registrar_die', lineman: 'lineman_die', bailiff: 'bailiff_die', pointsman: 'pointsman_die', coupler: 'coupler_die', stoker: 'stoker_die', thumper: 'thumper_die', mender: 'mender_die', drudge: 'drudge_die', skitter: 'skitter_die', bulwark: 'bulwark_die', wasp: 'wasp_die', lancer: 'lancer_die' };
/** The moving part of an enemy, raider or boss, whatever its module calls it. */
const nodeOf = (e) => e?.audioNode ?? e?.root ?? e?.object3D ?? e?.node ?? e?.group ?? e?.target?.root ?? null;

export function wire(ctx, eng, music, beds) {
  const E = ctx.events, S = { slide: null, heart: null, tail: 0, lastFire: 0, riders: new Map(), bugs: new Map(), wasps: new Map(), missiles: new Map(), near: new Map(), /** loops started here, by what they are for */ own: new Map(), /** presses by name */ presses: new Map(), lance: null, saw: null, beam: null, boss: null, hush: false, health: 1, hurtAt: -9 };
  const play = (n, o) => { if (n === 'boss_horn') S.hornAt = now(); return eng.play(n, o); }, on = (n, f) => E.on(n, f), now = () => (eng.live ? eng.now : 0); const cam = () => eng.earPos; const plat = (p) => (typeof p === 'string' ? ctx.convoy.get(p) : p) ?? null;
  /** One-shot in the world, muffled at birth if something stands in between. */
  const put = (n, pos, o = {}) => { const v = play(n, { pos, ...o }); if (v.spatial && v.dist < 70) eng.judge(v); return v; };
  /** On black glass everything that touches the ground sounds like it. */
  const GLASS = { imp_salt: 'imp_char', step_salt: 'step_char' }, ground = (n) => (ctx.environment?.biome === 'char' && GLASS[n]) || n;
  /**
   * Loops of part two belong to whoever makes the flame, the beam or the pour, and most of them start their own. `fill` starts one a moment later
   * if nobody has; `drain` ends it. Either way it is heard exactly once.
   */
  const heard = (n) => eng.voices.some((v) => v.name === n && v.state !== 'done' && v.state !== 'end'), fill = (key, n, o) => { const slot = {}; drain(key, 0.1); S.own.set(key, slot); later(0.08, () => { if (S.own.get(key) === slot && !heard(n)) slot.h = play(n, { loop: true, fade: 0.1, ...(typeof o === 'function' ? o() : o) }); }); }, drain = (key, fade = 0.3) => { S.own.get(key)?.h?.stop?.(fade); S.own.delete(key); };
  const later = (sec, f) => { S.timers.push([sec, f]); }; S.timers = [];

  // ── the player's guns. The four from the company store play all their own sounds (src/weapons), and brass is heard where fx lands it
  const SHOT = { kestrel: 'kestrel_fire', anvil: 'anvil_fire', longbow: 'longbow_fire' };
  on('weapon:fire', ({ weapon, team, last, origin }) => {
    if (team && team !== 'player') return; const t = now();
    if (weapon === 'kestrel') S.tail = 0.13; if (SHOT[weapon]) play(SHOT[weapon]);
    if (last) play('dry_fire', { delay: 0.05, volume: 0.9 }); else { const w = ctx.weapons?.current; if (weapon === 'kestrel' && w && w.mag <= 6) play('low_ammo', { delay: 0.012, rate: 1.12 - w.mag * 0.025, volume: 0.9 }); } music.stir(0.012); S.lastFire = t;
  });
  on('weapon:dry', () => play('dry_fire'));
  on('weapon:reload', ({ weapon, stage, cycle }) => {
    if (weapon === 'kestrel') { const n = { mag_out: 'kestrel_mag_out', mag_in: 'kestrel_mag_in', bolt: 'kestrel_bolt' }[stage]; if (n) play(n); }
    else if (weapon === 'anvil') { if (stage === 'shell') play('anvil_shell'); else if (stage === 'bolt') { play('anvil_pump', cycle ? undefined : { delay: 0.05 }); } }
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
    if (a.kind === 'reload' && !SHOT[id]) return c; if (a.kind === 'reload' && r) { cue(r.in - LEAD[id === 'longbow' ? 'longbow_cell_in' : 'kestrel_mag_in'], id === 'longbow' ? 'longbow_cell_in' : 'kestrel_mag_in'); if (r.bolt) id === 'longbow' ? cue(r.bolt - LEAD.longbow_cycle, 'longbow_cycle', { rate: 1.2 }) : cue(r.bolt - LEAD.kestrel_bolt, 'kestrel_bolt'); }
    else if (a.kind === 'reload' && a.phase === 'shell') cue(a.phaseT + W.defs[id].reload.seat - LEAD.anvil_shell, 'anvil_shell'); else if (a.kind === 'melee') cue(0.03, 'melee_swing'); else if (a.kind === 'grenade') cue(0.08, 'grenade_throw'); else if (a.kind === 'holster') cue(0, 'weapon_swap'); else if (a.kind === 'inspect') { cue(0.15, 'weapon_swap', { volume: 0.7 }); cue(1.9, 'weapon_swap', { volume: 0.6, rate: 0.92 }); } return c; };
  const handling = () => { const a = ctx.weapons?.arsenal?.action ?? null, key = a && a.phase ? a.phaseT : 0; if (a !== S.act || key !== S.actKey) { S.act = a; S.actKey = key; S.cues = a ? cuesFor(a) : null; if (S.cues) S.cues = S.cues.filter((c) => a.t <= c[0] + 0.1); } if (S.cues) while (S.cues.length && a.t >= S.cues[0][0]) { const [, n, o] = S.cues.shift(); play(n, o); } };

  // ── the player's body
  /** Brick is dry grit without a ring, wherever the train is; in the ice works and in the cell house it is a floor, and has a sound of its own. Rubber is the seal between two cars until part ten, where it is a mat one is glad of. */
  const engineRoom = () => ctx.convoy.train === 9 || ctx.convoy.train === 10, underfoot = (surface) => (surface === 'rubber' && ctx.convoy.train === 10 ? 'step_rubber' : surface === 'brick' && engineRoom() ? 'step_brick' : surface === 'brick' ? 'step_salt' : ground(STEP[surface] ?? 'step_metal'));
  on('player:step', ({ surface, speed = 5 }) => { if (cut.stepped(speed)) return; const s = clamp(speed / 5.6, 0.35, 1.6), b = surface === 'brick' && !engineRoom(); play(underfoot(surface), { volume: (0.55 + 0.5 * (s - 0.35)) * (b ? 0.8 : 1), rate: (0.94 + 0.05 * s) * (b ? 0.85 : 1) }); });
  on('player:jump', () => play('jump')); on('player:dash', () => cut.dashed() || play('dash')); on('player:mantle', () => play('mantle'));
  on('player:land', ({ speed = 5, surface }) => { if (cut.landed(speed)) return; if (speed < 3) return void play(underfoot(surface), { volume: 1 }); if (speed > 10.5) { play('land_hard', { volume: clamp(speed / 14, 0.75, 1.35) }); beds.nextGroan = Math.min(beds.nextGroan, 0.5); } else play('land_light', { volume: clamp(speed / 7.5, 0.6, 1.3) }); if (surface === 'salt' || surface === 'grate' || surface === 'brick' || surface === 'gravel' || surface === 'plaster' || surface === 'wood' || surface === 'marble' || surface === 'rocksalt' || surface === 'rubble' || surface === 'belt' || surface === 'canvas' || surface === 'rope' || surface === 'stone' || surface === 'timber' || surface === 'mud' || surface === 'ice' || surface === 'grit' || surface === 'rime' || /^(pan|brine|board|crystal|slate|rubber|saltstone|saltwet|granite|lead|oak|puddle|steel|teak|chain|plating)$/.test(surface ?? '')) play(underfoot(surface), { volume: 1.3 }); });
  on('player:slide', ({ on: o, surface }) => { if (o) { play('slide_start', { volume: surface === 'ice' ? 0.6 : 1 }); S.slide?.stop(0.05); S.slide = play('slide_loop', { loop: true, volume: 0.9, fade: 0.06, rate: surface === 'grate' ? 1.12 : surface === 'gravel' ? 0.86 : surface === 'wood' || surface === 'plaster' || surface === 'lino' ? 0.92 : surface === 'carpet' ? 0.7 : surface === 'rocksalt' ? 1.05 : surface === 'rubble' ? 0.84 : surface === 'belt' ? 0.75 : surface === 'canvas' ? 0.8 : surface === 'rope' || surface === 'timber' ? 0.9 : surface === 'mud' ? 0.62 : surface === 'grit' ? 0.88 : surface === 'rime' ? 0.95 : surface === 'brine' ? 0.8 : surface === 'board' ? 0.9 : surface === 'pan' ? 0.94 : surface === 'crystal' ? 1.15 : surface === 'saltwet' ? 0.7 : surface === 'saltstone' ? 0.92 : surface === 'puddle' ? 0.85 : surface === 'lead' ? 0.76 : surface === 'oak' || surface === 'teak' ? 0.9 : surface === 'chain' ? 1.12 : surface === 'plating' ? 0.94 : 1, low: surface === 'carpet' || surface === 'mud' || surface === 'saltwet' ? 2200 : surface === 'belt' || surface === 'canvas' ? 3000 : undefined }); } else { S.slide?.stop(0.16); S.slide = null; } });
  on('player:leap', () => { play('jump', { volume: 1.2, rate: 0.9 }); music.stir(0.15); }); on('player:salt', () => { play('land_hard', { volume: 1.2, rate: 0.8 }); play(ground('imp_salt'), { volume: 3, rate: 0.6 }); });
  on('player:dodge', () => play('robot_servo', { volume: 0.6, rate: 1.4 })); on('player:damage', ({ amount = 10, info, health }) => { const k = clamp(amount / 22, 0.5, 1.5); if (info?.type === 'fire') return burn(amount, info, health); if (info?.type === 'shock') return shock(amount, health, info); works.chilled(info); if (info?.weapon === 'wagon') { play('wagon_hit', { volume: 1.25 }); eng.deafen(0.35); } if (/^(lift|stack|drawer|roof|breaker|ballast|heave|rigger|underwriter_(block|sweep|beam)|receiver_(lot|sweep|grab)|diver|sealer|condenser|trustee_(plough|swing)|charge_strike|spout|load|mason|crown_(seal|sweep|tribute)|keeper|spike|lift_(drop|chain|salvage|sweep))$/.test(info?.weapon ?? '')) { play('melee_hit', { volume: 0.8, rate: 0.75 }); eng.deafen(0.35); } if (info?.weapon === 'salt') { play('imp_salt', { volume: 2.5, rate: 0.7 }); eng.deafen(0.4); } play('hurt', { volume: (0.6 + 0.4 * k) * (info?.weapon === 'scrap' || info?.weapon === 'overboard' || info?.weapon === 'washed' ? 0.55 : 1), rate: 1.08 - 0.1 * k }); music.stir(0.08 + amount * 0.004); S.hurtAt = now(); if (health !== undefined) S.health = health / (ctx.player?.maxHealth ?? 100); if (info?.type === 'explosive') eng.deafen(clamp01(amount / 55)); });
  on('player:heal', ({ source, amount = 0 }) => { S.health = clamp01((ctx.player?.health ?? 100) / (ctx.player?.maxHealth ?? 100)); if (source !== 'regen' && amount >= 5) play('heal'); }); on('player:death', () => { play('player_death'); S.slide?.stop(0.1); S.slide = null; });

  /** Fire comes in many small bites: a sear every half second at most, louder the more of them there were. */
  const burn = (amount, info, health) => { S.burn = (S.burn ?? 0) + amount; music.stir(amount * 0.006); if (health !== undefined) S.health = health / (ctx.player?.maxHealth ?? 100); if (now() - S.burnAt < 0.45) return; S.burnAt = S.hurtAt = now(); const k = clamp(S.burn / 9, 0.6, 1.5); S.burn = 0; play(/brine|steam/.test(info.weapon ?? '') ? 'scald_hurt' : 'burn_hurt', { volume: k, rate: 1.06 - 0.08 * k }); if (/slag|pour/.test(info.weapon ?? '')) play('slag_sizzle', { volume: 0.9 }); else if (/_(stamp|wax)$/.test(info.weapon ?? '')) play('writer_wax_hiss', { volume: 0.9, flat: true }); }; S.burnAt = -9;
  /** Live rail bites thirty times a second: the first one hits, the rest are a spasm every 0.4 s, as strong as what has come in since. Never the grunt of a bullet. */
  const shock = (amount, health, info) => { S.volts = (S.volts ?? 0) + amount; music.stir(amount * 0.004); if (health !== undefined) S.health = health / (ctx.player?.maxHealth ?? 100); if (now() - S.shockAt < 0.4) return; S.shockAt = S.hurtAt = now(); const k = clamp(S.volts / 14, 0.6, 1.4); S.volts = 0; if (station.shocked(info, k)) return; play('shock_hurt', { volume: k }); play('live_zap', { volume: 0.7 * k }); }; S.shockAt = -9;

  // ── bullets arriving
  on('impact', ({ point, surface, team, weapon, platform, target, dir, normal }) => {
    if (!point) return; const own = team === 'player', d = point.distanceTo(cam()); if (d > (own ? 120 : 55) || (target && target.id === 'player')) return; if (weapon === 'melee' || weapon === 'splicer' || (own && weapon === 'slag')) return; /* an arc does not knock, and slag is heard where it lands */ const n = HIT[surface] ?? 'imp_metal', big = weapon === 'longbow' || weapon === 'lance' ? 1.6 : weapon === 'battery' ? 1.35 : weapon === 'anvil' ? 0.75 : weapon === 'rivet' ? 0.5 /* riveter_stick carries it */ : 1;
    put(ground(n), point, { platform, volume: big * (own ? 1 : 0.85), rate: weapon === 'battery' || weapon === 'longbow' ? 0.82 : 1 }); if ((surface === 'metal' || surface === 'armor') && dir && normal && !target) { const graze = 1 - Math.abs(dir.dot(normal)); if (Math.random() < 0.06 + 0.4 * graze * graze) put('ricochet', point, { platform, volume: 0.6 + 0.5 * graze }); }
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
  /** Ten gobs of slag a second: one splash in four or so is heard. */
  on('projectile:hit', ({ p, point }) => { if (p.kind === 'harpoon') put('harpoon_hit', point); else if (p.kind === 'slag' && point && now() - S.gob > 0.22 && point.distanceTo(cam()) < 40) { S.gob = now(); put('imp_slag', point, { volume: 0.6 }); } }); S.gob = -9;
  on('projectile:bounce', ({ p, point, surface, speed = 4 }) => { if (surface === 'salt') put(ground('imp_salt'), point, { volume: 0.5 }); else if (p.kind === 'grenade' || p.kind === 'debris') put('grenade_bounce', point, { volume: clamp(speed / 8, 0.25, 1.1), rate: p.kind === 'debris' ? 0.7 : 1 }); });
  on('explosion', ({ pos, kind = 'medium', radius = 4, platform, team, source }) => {
    if (team === 'player' && kind === 'small' && now() - (eng.last.get('riveter_detonate') ?? -9) < 0.02) { eng.deafen(clamp01(1 - pos.distanceTo(cam()) / 4) * 0.35); return void music.stir(0.03); } // six in a third of a second: the gun plays its own small charge, a blast on each would be mush
    if (kind === 'small' && source?.type === 'shotfirer') { const q = pos.distanceTo(cam()); put('stick_burst', pos, { platform: plat(platform) }); eng.deafen(clamp01(1 - q / 9) ** 1.2 * 0.5); return void music.stir(0.05); } // a stick of the pit's own
    const n = BOOM[kind] ?? 'exp_medium', d = pos.distanceTo(cam()), mine = source === 'wagon' ? 0.6 : source === 'dispatch' ? 0.75 : source === 'chairman' || source === 'numberone' || source === 'underwriter' || source === 'receiver' || source === 'trustee' || source === 'charge' || source === 'crown' || source === 'lift' || (kind === 'small' && now() - (eng.last.get('condenser_jar_burst') ?? -9) < 0.05) /* the jars have said it */ ? 0.6 : 1; put(n, pos, { platform: plat(platform), volume: mine }); /* a wagon, the tower, the Chairman and Number One add a sound of their own to it */ const k = clamp01(1 - d / SHOCK[kind] ) || 0; if (k > 0.05) eng.deafen(k ** 1.2 * ({ small: 0.45, grenade: 0.8, barrel: 0.8, medium: 0.8, large: 1, boss: 1 }[kind] ?? 0.7)); music.stir(0.05);
    if (kind !== 'small' || Math.random() < 0.3) { _w.copy(pos).x += (Math.random() - 0.5) * radius; later(0.35 + Math.random() * 0.4 + d / 343, () => put('debris', _w.copy(pos), { platform: plat(platform), volume: kind === 'large' || kind === 'boss' ? 1.8 : 1, rate: kind === 'large' || kind === 'boss' ? 0.75 : 1 })); }
  });

  // ── robots
  on('enemy:spawn', ({ enemy }) => { const fan = { wasp: 'wasp_loop', mender: 'mender_loop' }[enemy.type]; if (fan) { const h = play(fan, { node: nodeOf(enemy), loop: true }); if (h.set) S.wasps.set(enemy, h); } });
  on('enemy:alert', ({ enemy }) => { const n = nodeOf(enemy); if (enemy.type === 'skitter') play('skitter_screech', { node: n, volume: 0.8 }); else if (enemy.type === 'mender') play('mender_chirp', { node: n }); else if (enemy.type === 'pointsman') play('pointsman_squeal', { node: n, volume: 0.6, rate: 0.9 }); else if (enemy.type === 'usher') play('usher_bell', { node: n }); else if (enemy.type !== 'wasp') play('drudge_alert', { node: n, rate: { bulwark: 0.62, lancer: 1.2, stoker: 0.55, thumper: 0.8, coupler: 0.5, lineman: 1.35, bailiff: 0.52, registrar: 0.47, shotfirer: 1.45, hewer: 0.42, rigger: 1.55, adjuster: 0.5, legger: 1.5, diver: 0.46, packer: 1.7, sealer: 0.44, jumper: 1.6, condenser: 0.41, verger: 1.3, mason: 0.43, brasshand: 1.75, keeper: 0.4 }[enemy.type] ?? 1, volume: { keeper: 1.4, mason: 1.4, condenser: 1.4, sealer: 1.4, diver: 1.4, bulwark: 1.4, stoker: 1.3, bailiff: 1.4, registrar: 1.4, hewer: 1.4, adjuster: 1.4 }[enemy.type] ?? 1 }); });
  const nozzle = (e) => e.rig?.node?.('muzzle') ?? nodeOf(e);
  on('enemy:telegraph', ({ enemy, kind = '', time = 1 }) => {
    if (town.telegraph(enemy, kind, time) || office.telegraph(enemy, kind, time) || pit.telegraph(enemy, kind, time) || air.telegraph(enemy, kind, time) || cut.telegraph(enemy, kind, time) || works.telegraph(enemy, kind, time) || station.telegraph(enemy, kind, time) || minster.telegraph(enemy, kind, time) || lodestar.telegraph(enemy, kind, time)) return; const n = nodeOf(enemy); if (enemy.type === 'stoker' || kind === 'flame') return void play('stoker_ignite', { node: nozzle(enemy), rate: clamp(0.5 / Math.max(time, 0.2), 0.75, 1.4) }); if (enemy.type === 'thumper' || kind === 'mortar') return; if (enemy.type === 'pointsman') return void play(/baton/.test(kind) ? 'live_on' : 'robot_servo', { node: n, rate: 1.6, volume: /baton/.test(kind) ? 0.5 : 2 }); if (enemy.type === 'coupler') { if (/hook|throw/.test(kind)) { fill(enemy, 'coupler_winch_loop', { node: n, rate: 1.5 }); later(time + 0.1, () => drain(enemy, 0.15)); } play('robot_servo', { node: n, rate: 0.55, volume: 3 }); return; } if (enemy.type === 'lancer') { S.lancers ??= new Map(); S.lancers.get(enemy)?.stop(0.05); const h = play('lancer_charge', { node: n, rate: clamp(1.6 / Math.max(time, 0.3), 0.6, 2.2) }); if (h.set) S.lancers.set(enemy, h); }
    else if (enemy.type === 'skitter') play(Math.random() < 0.5 ? 'skitter_screech' : 'robot_servo', { node: n, rate: 1.1 }); else if (enemy.type === 'bulwark') { play('robot_servo', { node: n, rate: 0.6, volume: 3 }); if (/slam|charge|bash/.test(kind)) play('drudge_alert', { node: n, rate: 0.55, volume: 1.5 }); } else play('robot_servo', { node: n, volume: 1.5 });
  });
  on('enemy:fire', ({ enemy, muzzle, weapon = '' }) => { const ty = enemy.type; music.stir(0.012); if (ty === 'mender' || town.fired(enemy, weapon) || office.fired(enemy, weapon) || pit.fired(enemy, weapon) || air.fired(enemy, weapon) || cut.fired(enemy, weapon) || works.fired(enemy, weapon) || station.fired(enemy, weapon) || minster.fired(enemy, weapon) || lodestar.fired(enemy, weapon)) return; if (ty === 'stoker') { let f = S.flames.get(enemy); if (!f) { S.flames.set(enemy, (f = { t: 0 })); fill(enemy, 'stoker_flame_loop', { node: nozzle(enemy) }); } f.t = Math.max(f.t, (enemy.burnT ?? 0.5) + 0.3); return; } if (ty === 'skitter') return void play(/leap|jump/.test(weapon) ? 'skitter_leap' : 'skitter_bite', { node: nodeOf(enemy) }); if (ty === 'bulwark' && /slam|bash|melee/.test(weapon)) return void play('bulwark_slam', { node: nodeOf(enemy) }); if (ty === 'coupler' && /melee|swing/.test(weapon)) return void play('coupler_hook', { node: nodeOf(enemy) }); if (ty === 'lancer') S.lancers?.get(enemy)?.stop(0.03); const o = muzzle ? { pos: muzzle } : { node: nodeOf(enemy) }; const v = play(FIRE[ty] ?? 'drudge_fire', o); if (v.spatial && v.dist < 60) eng.judge(v); });
  on('enemy:step', ({ enemy, pos, weight = 0.5 }) => {
    if (enemy.type === 'skitter') { let b = S.bugs.get(enemy); if (!b) S.bugs.set(enemy, (b = { h: null, heat: 0 })); b.heat = 0.28; if (!b.h || b.h.state === 'done') b.h = play('skitter_run', { node: nodeOf(enemy), loop: true, fade: 0.04 }); return; }
    if (!pos || pos.distanceTo(cam()) > 48) return; const heavy = enemy.type === 'bulwark' || enemy.type === 'stoker' || enemy.type === 'coupler' || enemy.type === 'bailiff' || enemy.type === 'registrar' || enemy.type === 'hewer' || enemy.type === 'adjuster' || enemy.type === 'diver' || enemy.type === 'sealer' || enemy.type === 'condenser' || enemy.type === 'mason' || enemy.type === 'keeper'; play(cut.footing(enemy) ?? works.footing(enemy) ?? station.footing(enemy) ?? minster.footing(enemy) ?? lodestar.footing(enemy) ?? { rigger: 'rigger_step', adjuster: 'adjuster_step', shotfirer: 'shotfirer_step', usher: 'usher_step', registrar: 'registrar_step', bailiff: 'bailiff_step', bulwark: 'bulwark_step', stoker: 'stoker_step', thumper: 'thumper_step', pointsman: 'pointsman_step', coupler: 'coupler_step' }[enemy.type] ?? 'drudge_step', { pos, volume: heavy ? 0.7 + 0.5 * weight : 0.5 + 0.8 * weight, rate: enemy.type === 'lancer' ? 1.12 : 1 }); if (!heavy && Math.random() < 0.12) play('robot_servo', { pos, volume: 0.8 });
  });
  on('enemy:hurt', ({ enemy, zone }) => { if (zone === 'float' || zone === 'lead') return; /* cork does not cry out, nor does a cable */ if (enemy.type === 'skitter') play('drudge_hurt', { node: nodeOf(enemy), rate: 1.5, volume: 0.7 }); else if (enemy.type === 'wasp') play('drudge_hurt', { node: nodeOf(enemy), rate: 1.8, volume: 0.6 }); else if (enemy.type === 'mender') { play('drudge_hurt', { node: nodeOf(enemy), rate: 2, volume: 0.6 }); play('mender_chirp', { node: nodeOf(enemy), rate: 1.35 }); } else if (enemy.type === 'stoker') { if (Math.random() < 0.55) play('stoker_hurt', { node: nodeOf(enemy) }); } else if (Math.random() < (zone === 'head' ? 1 : 0.45)) play('drudge_hurt', { node: nodeOf(enemy), rate: { bulwark: 0.62, thumper: 0.78, pointsman: 1.7, coupler: 0.66, lineman: 1.35, bailiff: 0.55, usher: 1.5, registrar: 0.5, shotfirer: 1.6, hewer: 0.48, rigger: 1.65, adjuster: 0.55, legger: 1.6, diver: 0.5, packer: 1.75, sealer: 0.46, jumper: 1.7, condenser: 0.45, verger: 1.4, mason: 0.47, brasshand: 1.85, keeper: 0.44 }[enemy.type] ?? 1 }); });
  on('enemy:shield', ({ point }) => { if (point) put('imp_shield', point, { volume: 0.9 }); });
  on('enemy:death', ({ enemy, type, pos, platform, info }) => { const swept = minster.gone(enemy, info, pos) || station.gone(enemy, info, pos) || works.gone(enemy, info, pos) || cut.gone(enemy, info, pos); if (!swept && !air.gone(enemy, info, pos)) put(DIE[type ?? enemy?.type] ?? 'drudge_die', pos, { platform: plat(platform) }); S.flames.delete(enemy); drain(enemy, 0.08); S.wasps.get(enemy)?.stop(0.08); S.wasps.delete(enemy); S.bugs.get(enemy)?.h?.stop?.(0.08); S.bugs.delete(enemy); S.lancers?.get(enemy)?.stop(0.05); S.lancers?.delete(enemy); });

  on('enemy:flame', ({ enemy, on: o }) => { if (!o) { S.flames.delete(enemy); drain(enemy, 0.2); } }); on('enemy:mend', ({ enemy, on: o }) => (o ? fill(enemy, 'mender_beam_loop', { node: nozzle(enemy) }) : drain(enemy, 0.12))); S.flames = new Map();

  // ── the Vesper's floor: ladles, presses, brakes
  const near = (pos, d) => pos && pos.distanceTo(cam()) < d;
  on('ladle:pour', ({ platform, pos, stage }) => {
    if (!near(pos, 70)) return; const P = plat(platform);
    if (stage === 'telegraph') { _w.copy(pos).setY(pos.y + 6); put('metal_groan', _w, { platform: P, volume: 3, rate: 1.35, bus: 'sfx' }); put('robot_servo', _w, { platform: P, volume: 3.5, rate: 0.55 }); } else if (stage === 'start') { put('ladle_pour', pos, { platform: P }); music.stir(0.02); }
    else if (stage === 'end') { put('slag_sizzle', pos, { platform: P }); const h = play('fire_loop', { pos, platform: P, loop: true, fade: 0.2, volume: 1.1 }); later(3.6, () => h.stop?.(0.7)); }
  });
  const press = (P, name) => { const k = `${P?.id}/${name}`; let p = S.presses.get(k); if (!p) S.presses.set(k, (p = { phase: '', slam: -9, polled: false })); return p; };
  on('press:slam', ({ platform, name = '', pos }) => { if (!pos) return; const P = plat(platform), p = press(P, name), at = pos.clone(), d = at.distanceTo(cam()); if (d > 90) return; put('press_slam', at, { platform: P }); if (d < 9) eng.deafen(0.35 * (1 - d / 9)); if (!p.polled) later(0.5, () => put('press_rise', at.setY(at.y + 1.5), { platform: P })); });
  /** The warning hiss and the way up have no event; the press tells its phase to whoever asks. */
  const presses = () => { const A = ctx.convoyArt?.presses; if (!A?.state) return; for (const P of ctx.convoy.cars) { if (!P.enabled || P.def?.train === 1) continue; for (const c of P.colliders) { if (c.kind !== 'press') continue; let s = null; try { s = A.state(P.id, c.name); } catch { /* not ready */ } if (!s?.phase) continue; const p = press(P, c.name); p.polled = true; if (s.phase === p.phase) continue; const was = p.phase; p.phase = s.phase; if (!was) continue; P.toWorld(_w.copy(c.center), _w); if (_w.distanceTo(cam()) > 45) continue; if (s.phase === 'warn') put('press_warn', _w, { platform: P }); else if (s.phase === 'rise') put('press_rise', _w, { platform: P }); } } };
  on('convoy:train', () => { S.presses.clear(); for (const k of [...S.own.keys()]) drain(k, 0.3); });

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

  // ── the Auditor. Her module starts most of these itself, at the right joint and frame; equal names within a moment merge, loops go through fill
  const crane = () => ctx.auditor?.rig, craneNode = (...names) => { const r = crane(); for (const n of names) { let o = r?.loc?.[n]; if (!o) try { o = r?.get?.(n); } catch { /* no such joint */ } if (o?.matrixWorld) return o; } return r?.root ?? nodeOf(ctx.auditor); };
  const fromHer = (n, o = {}, ...joints) => { const node = o.node ?? craneNode(...joints), at = o.pos ?? (node ? null : ctx.auditor?.center); return play(n, at ? { ...o, node: null, pos: at } : node ? { ...o, node } : o); };
  on('auditor:start', () => fromHer('auditor_horn', {}, 'horn')); on('auditor:phase', ({ phase }) => { for (const k of ['a pour', 'a flame']) drain(k, 0.5); if (phase > 1) fromHer('auditor_servo', { rate: 0.8, volume: 1.2 }, 'center'); if (phase === 3) fromHer('auditor_horn', { delay: 0.4 }, 'horn'); music.stir(0.3); });
  /** Attack names are matched loosely: what she drops, fires, swings, pours, burns, or runs you over with. */
  on('auditor:attack', ({ name = '', stage, time = 1, pos }) => {
    const is = (re) => re.test(name), tele = stage === 'telegraph', go = stage === 'start', end = stage === 'end'; if (go) music.stir(0.05);
    if (is(/crucible|smash/)) { if (tele) fromHer('auditor_cable', { delay: Math.max(0, time - 0.75) }, 'melt', 'trolley'); else if (go) pos ? put('auditor_crucible_fall', pos) : fromHer('auditor_crucible_fall', {}, 'trolley'); }
    else if (is(/pour|slag|lane/)) { if (tele) fromHer('auditor_servo', { rate: 0.9 }, 'melt', 'trolley'); else if (go) { if (pos) put('ladle_pour', pos, { volume: 1.3, rate: 0.8 }); fill('a pour', 'auditor_pour', () => ({ node: craneNode('melt', 'trolley') })); } else if (end) { drain('a pour', 0.5); if (pos) put('slag_sizzle', pos, { volume: 1.2, rate: 0.85 }); } }
    else if (is(/curtain|flame|burn/)) { if (tele) fromHer('stoker_ignite', { delay: Math.max(0, time - 0.5), rate: 0.75, volume: 2.2 }, 'burner', 'bridge'); else if (go) fill('a flame', 'auditor_flame_loop', () => ({ node: craneNode('burner', 'bridge') })); else if (end) drain('a flame', 0.6); }
    else if (is(/drop|magnet|ingot|bundle/)) { if (tele) heard('auditor_magnet') || fromHer('auditor_magnet', { volume: 0.9 }, 'hook_tip', 'hook'); else if (go) { fromHer('auditor_release', {}, 'hook_tip', 'hook'); if (pos) { const at = pos.clone(); later(time, () => put('auditor_drop', at)); } } }
    else if (is(/hook|swing/)) { if (tele) fromHer('auditor_servo', { rate: 1.1 }, 'hook_tip', 'hook'); else if (go) fromHer('auditor_hook', {}, 'hook_tip', 'hook'); }
    else if (is(/gun|strafe|pod/)) { if (tele) fromHer('auditor_servo', { rate: 1.25 }, 'muzzle_l'); }
    else if (is(/charge|ram|run/)) { if (tele) fromHer('auditor_charge', { rate: clamp(1.6 / Math.max(time, 0.8), 0.8, 1.3) }, 'horn', 'center'); else if (end) fromHer('auditor_servo', { rate: 0.75, volume: 1.3 }, 'center'); }
    else if (is(/overheat|vent|open/)) { if (go) fromHer('auditor_overheat', {}, 'core_c', 'trolley'); else if (end) fromHer('auditor_servo', { rate: 0.85 }, 'core_c', 'trolley'); }
    else if (is(/rage|horn/)) { if (go) fromHer('auditor_horn', {}, 'horn'); } else if (tele) fromHer('auditor_servo', {}, 'center');
  });
  on('auditor:hurt', ({ zone = '', point }) => { const core = /core/.test(zone); if (!core && Math.random() > 0.6) return; const o = { volume: core ? 1.5 : 0.85, rate: core ? 0.85 : 1 }; point ? put('auditor_hurt', point, o) : fromHer('auditor_hurt', o); });
  on('auditor:part', ({ name = '', pos }) => { const at = pos ?? ctx.auditor?.center ?? cam(); if (/truck/.test(name)) put('auditor_truck_break', at); else if (/ram/.test(name)) put('auditor_ram_break', at); else if (/crucible/.test(name)) put('auditor_crucible_fall', at); else if (/core/.test(name)) { put('auditor_ram_break', at, { rate: 0.82 }); fromHer('auditor_horn', { delay: 0.7 }, 'horn'); } else put('gantry_hit', at, { rate: 0.8, volume: 1.4 }); music.stir(0.25); });
  on('auditor:repair', () => { play('warning', { volume: 0.8 }); fromHer('auditor_servo', { rate: 1.2, volume: 1.3 }, 'center'); });
  on('auditor:stagger', ({ on: o }) => { if (o) { fromHer('auditor_hurt', { rate: 0.75, volume: 1.3 }, 'center'); fromHer('auditor_servo', { rate: 0.7, delay: 0.25 }, 'center'); } });
  on('auditor:dying', () => { drain('a pour', 0.3); drain('a flame', 0.3); fromHer('auditor_die', {}, 'center'); }); on('auditor:dead', () => { S.crane?.stop?.(2); S.crane = null; });

  // ── vehicles, weather, mission
  on('convoy:sever', ({ ids }) => { const p = plat(ids?.at(-1)); if (p) later(0.12, () => play('sever_blast', { pos: _w.set(p.position.x, 4.5, p.position.z - p.size[2] / 2), platform: p })); later(2.2, () => play('metal_groan', { volume: 4, rate: 0.75, bus: 'sfx' })); music.stir(0.3); });
  on('convoy:bump', ({ strength = 0.5, pos, id }) => { const o = pos ? { pos, platform: plat(id) } : { platform: plat(id) }; play('coupler_clank', { ...o, volume: 1.2 + strength * 3, rate: 1.05 - 0.25 * strength, bus: 'sfx' }); if (strength > 0.5) play('metal_groan', { ...o, volume: 2 + 2 * strength, rate: 0.85, bus: 'sfx', delay: 0.12 }); });
  on('objective', ({ text }) => text && play('objective')); on('checkpoint', () => play('checkpoint', { delay: 0.25 }));
  on('settings:change', () => eng.applySettings());

  // ── Night Shift. The upgrade screen plays perk_offer and perk_pick itself as well: equal names within their gap are played once
  on('run:start', ({ mode } = {}) => { S.over?.stop?.(0.3); S.pay?.stop?.(0.2); S.over = S.pay = null; S.shift = false; music.expect(mode === 'run' ? RUN_NEXT : []); });
  on('shift:start', ({ kind } = {}) => { S.shift = true; S.mult = 0; play(kind === 'inspection' ? 'shift_inspection' : 'shift_start'); music.stir(kind === 'inspection' ? 0.35 : 0.15); later(12, () => { if (S.shift) music.expect(['death']); }); });
  on('shift:clear', () => { S.shift = false; play('shift_clear'); music.expect(RUN_NEXT); });
  /** A moment after the fall itself, so that the two do not cover each other. */
  on('run:over', ({ record } = {}) => { S.shift = false; S.over = play(record ? 'run_record' : 'run_over', { delay: 0.6 }); });
  on('perk:offer', () => play('perk_offer')); on('perk:add', () => play('perk_pick'));
  /** A gun among the cards: its crate lands when the last plate has dropped. */
  on('requisition:offer', () => play('requisition', { delay: 0.45 }));

  // ── the company store and mastery. Lark's remarks are spoken by whoever runs the store and the mission
  on('store:buy', () => play('store_buy')); on('store:deny', () => play('store_deny')); on('mastery:level', () => play('mastery_level'));
  /** Pay at the end of a run is credited in the same moment as the breakers fall: let them fall first. */
  on('scrip', ({ amount = 0 } = {}) => { if (amount > 0) S.pay = play('scrip_pay', { delay: ctx.game.mode === 'run' ? 2.2 : 0 }); });
  /** The kill multiplier has no event. A tick for each whole step up, a relay for the first step down; silent between shifts, where it may be reset. */
  const multiplier = () => { const R = ctx.mission?.run; if (!S.shift || !R?.active) return; const m = Math.floor((R.multiplier ?? 1) + 1e-6); if (!S.mult) S.mult = m; else if (m > S.mult) { play('multiplier_up', { rate: 1 + 0.05 * Math.min(m - 2, 6) }); S.mult = m; S.falling = false; } else if (m < S.mult) { if (!S.falling) play('multiplier_break'); S.mult = m; S.falling = m > 1; } };

  /** Burning floor left behind by stokers and by the player's slag: the few nearest patches crackle. A pool of slag keeps its place in `at`. */
  S.patches = new Map(); const fires = () => { let L = ctx.enemies?.hazards?.fires ?? ctx.enemies?.system?.hazards?.fires; const pools = ctx.weapons?.arsenal?.special?.pools; if (pools?.length) L = [...(L ?? []), ...pools]; if (!L?.length && !S.patches.size) return; for (const [f, h] of S.patches) if (!L?.includes(f) || f.t < 0.35) { h.stop?.(0.4); S.patches.delete(f); } for (const f of L ?? []) { if (S.patches.has(f) || S.patches.size >= 5 || f.t < 0.6 || !f.P?.enabled) continue; const q = f.at ?? f; f.P.toWorld(_w.set(q.x, q.y + 0.3, q.z), _w); if (_w.distanceTo(cam()) > 18) continue; const h = play('fire_loop', { pos: _w, platform: f.P, loop: true, fade: 0.25 }); if (h.set) S.patches.set(f, h); } };
  // ── the Terminus
  const yard = wireYard({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now });
  // ── Basin Nine
  const town = wireTown({ ctx, eng, music, S, on, play, put, fill, drain, later, near, plat, nodeOf, cam, now });
  // ── Head Office
  const office = wireOffice({ ctx, eng, music, beds, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now });
  // ── Number One Pit
  const pit = wirePit({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now });
  // ── the Underwriter
  const air = wireAir({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now });
  // ── the Cut and the Receiver
  const cut = wireCut({ ctx, eng, music, S, on, play, put, fill, drain, heard, later, near, plat, nodeOf, cam, now });
  // ── the ice works and the Trustee
  const works = wireWorks({ ctx, eng, music, S, on, play, put, heard, later, near, plat, nodeOf, cam, now }); S.hooted = works.hooted;
  // ── the electric works and the Charge
  const station = wireStation({ ctx, eng, music, on, play, put, heard, later, near, plat, nodeOf, cam, now }); S.station = station;
  // ── the minster and the Crown
  const minster = wireMinster({ ctx, eng, music, on, play, put, heard, later, near, plat, nodeOf, cam, now }); S.minster = minster;
  // ── the Lodestar and the Lift
  const lodestar = wireLodestar({ ctx, eng, music, on, play, put, heard, later, near, plat, nodeOf, cam, now }); S.lodestar = lodestar;
  return {
    update(dt, realDt) {
      if (dt > 0) { for (let i = S.timers.length - 1; i >= 0; i--) { const T = S.timers[i]; if ((T[0] -= dt) <= 0) { S.timers.splice(i, 1); T[1](); } } if (S.tail > 0 && (S.tail -= dt) <= 0) play('kestrel_tail'); }
      if (S.slide?.set) { const b = ctx.player?.body, v = b ? Math.hypot(b.vel.x, b.vel.z) : 6; S.slide.set({ volume: clamp(v / 9, 0.25, 1.15) * works.slides(), rate: 0.78 + v * 0.028 }, 0.05); if (!ctx.player?.sliding && ctx.player && 'sliding' in ctx.player && S.slide.age > 0.4) { S.slide.stop(0.15); S.slide = null; } }
      // Low health: heartbeat up, the world drawn in a little
      const P = ctx.player; if (P) { const h = P.alive ? clamp01(P.health / (P.maxHealth || 100)) : 1; S.health = h; const k = P.alive && ctx.game.state === 'playing' ? clamp01((0.38 - h) / 0.3) : 0; if (k > 0.02) { if (!S.heart || S.heart.state === 'done') S.heart = play('heartbeat_loop', { loop: true, volume: 0, fade: 0.3 }); S.heart.set?.({ volume: 0.35 + 0.8 * k, rate: 1 + 0.28 * k }, 0.3); } else if (S.heart) { S.heart.stop(0.6); S.heart = null; } eng.muffle = 0.30 * k; }
      const br = rig()?.root, up = !!br?.visible && !ctx.boss.dead; if (up && (!S.boss || S.boss.state === 'done')) S.boss = play('boss_loop', { node: br, loop: true, fade: 1.5 }); else if (!up && S.boss) { S.boss.stop?.(1.5); S.boss = null; }
      const cr = crane()?.root, there = !!cr?.visible && cr.parent && !ctx.auditor.dead && !ctx.auditor.dying; if (there && (!S.crane || S.crane.state === 'done')) S.crane = play('auditor_loop', { node: craneNode('center'), loop: true, fade: 1.5 }); else if (!there && S.crane) { S.crane.stop?.(1.5); S.crane = null; }
      if (ctx.game.cinematic && !S.skiff && (S.look = (S.look ?? 0) - realDt) <= 0) { S.look = 0.25; const o = ctx.scene.getObjectByName('skiff'); if (o?.visible) S.skiff = Object.assign(play('skiff_loop', { node: o, loop: true, fade: 0.4 }), { craft: o }); } if (S.skiff && !S.skiff.craft?.visible) { S.skiff.stop?.(0.5); S.skiff = null; }
      if (dt <= 0) return; handling(); presses(); fires(); multiplier(); yard.update(dt); town.update(dt); office.update(dt); pit.update(dt); air.update(dt); cut.update(dt); works.update(dt); station.update(dt); minster.update(dt); lodestar.update(dt);
      for (const [e, f] of S.flames) if ((f.t -= dt) <= 0 || e.alive === false) { S.flames.delete(e); drain(e, 0.25); }
      for (const [e, b] of S.bugs) { b.heat -= dt; b.h?.set?.({ volume: b.heat > 0 ? 1 : 0 }, b.heat > 0 ? 0.03 : 0.07); if (b.heat < -1.5 && b.h) { b.h.stop?.(0.05); b.h = null; } }
      for (const [r, h] of S.riders) if (r.alive === false) { h.stop(0.2); S.riders.delete(r); } for (const [e, h] of S.wasps) if (e.alive === false) { h.stop(0.1); S.wasps.delete(e); } if (S.beam && S.beam.state === 'done') S.beam = null;
      // Projectiles: missiles drag their sound along, everything hostile hisses as it goes by
      for (const p of ctx.combat.projectiles) { const m = S.missiles.get(p); if (m) m.set({ pos: p.pos }, 0.02); if (p.team === 'player' || !p.alive) continue; const d2 = p.pos.distanceToSquared(cam()), was = S.near.get(p); S.near.set(p, d2); if (was !== undefined && was < 22 && d2 > was && !(was < 0)) { const sp = p.vel.length(); if (sp > 14 && p.kind !== 'mortar') play('bolt_whizz', { pos: p.pos, volume: clamp(1.2 - Math.sqrt(was) * 0.16, 0.2, 1.1) * (m ? 1.4 : 1), rate: clamp(sp / 90, 0.55, 1.15) }); S.near.set(p, -1); } }
      if (S.near.size > 200) S.near.clear();
    },
    reset() { for (const k of ['slide', 'heart', 'lance', 'saw', 'beam', 'beamCh', 'boss', 'skiff', 'crane']) { S[k]?.stop?.(0.2); S[k] = null; } for (const m of [S.riders, S.wasps, S.missiles]) { for (const h of m.values()) h.stop?.(0.15); m.clear(); } for (const b of S.bugs.values()) b.h?.stop?.(0.1); S.bugs.clear(); S.lancers?.clear(); for (const k of [...S.own.keys()]) drain(k, 0.15); S.flames.clear(); S.presses.clear(); for (const h of S.patches.values()) h.stop?.(0.15); S.patches.clear(); S.burn = S.volts = 0; yard.reset(); town.reset(); office.reset(); pit.reset(); air.reset(); cut.reset(); works.reset(); station.reset(); minster.reset(); lodestar.reset(); S.shift = S.falling = false; S.mult = 0; music.expect([]); S.near.clear(); S.timers.length = 0; S.tail = 0; S.ch = 0; S.rdy = false; S.hot = false; S.health = 1; },
    S,
  };
}
