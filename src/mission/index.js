// The mission: runs the campaign script (sections/*.js) beat by beat and gives it a small vocabulary to work with.
// Everything a script starts is owned by the runner, so start() and reset() can drop a run at any moment.
import { Vector3 } from 'three';
import { CHECKPOINTS, BEATS } from './sections/index.js';

import { Cinematics } from './cinematics.js';
import { Dialogue, LINES } from './dialogue.js';
import { Director } from './director.js';
import { Encounters } from './encounters.js';
import { Hints } from './hints.js';
import { Progress } from './progress.js'; import { LeapGuide } from './leapguide.js';
import { Props } from './props.js';
import { Runner } from './runner.js';
import { Stage } from './stage.js';
import { NightShift } from './run/index.js';

const newStats = () => ({ kills: 0, shots: 0, hits: 0, headshots: 0, time: 0, deaths: 0, /* the pit: roofs brought down, robots under them, robots sent to a breaker */ roofs: 0, buried: 0, fed: 0, /* the ship: cells vented, robots sent over the side, times Lark had the player */ vents: 0, overboard: 0, caught: 0, /* the Cut: paddles opened, robots washed out or drowned, times Lark fished the player out */ paddles: 0, washed: 0, fished: 0, /* the ice works: cold plates and hoppers shot, robots held or frozen in, robots through the ice, metres slid on it */ plates: 0, held: 0, dropped: 0, slid: 0, /* the electric works: breakers and standpipes shot, robots taken by the current, pillars of salt left standing, the longest run of one shot in pans */ breakers: 0, shocked: 0, pillars: 0, ran: 0, /* the minster: spouts run, robots through a floor (they count with those through the ice), stones melted, bells and saints brought down */ spouts: 0, stones: 0, loads: 0, /* the Lodestar: coils switched on, hits by a bent shot, robots pinned, robots taken by scrap */ coils: 0, bent: 0, pinned: 0, scrap: 0 });
const _v = new Vector3(), GUNS = new Set(['kestrel', 'anvil', 'longbow']), FLOOR = new Set(['slag', 'pour', 'fire_patch', 'press', 'live', 'brine']);
/** Robots of part five that get a word from Lark the first time one turns up. */ const NEW_FACES = { usher: 'lark_hq_ushers', registrar: 'lark_hq_registrars' }, /** And of part six. */ NEW_BELOW = { shotfirer: 'lark_pit_shotfirers', hewer: 'lark_pit_hewers' }, /** And of part seven. */ NEW_ABOVE = { rigger: 'lark_keel_riggers', adjuster: 'lark_back_adjusters' }, /** And of part eight. */ NEW_AFLOAT = { legger: 'lark_flight_leggers', diver: 'lark_dock_divers' }, /** And of part nine. */ NEW_ON_ICE = { packer: 'lark_tank_packers', sealer: 'lark_store_sealers' }, /** And of part ten. */ NEW_ON_PANS = { jumper: 'lark_cell_jumpers', condenser: 'lark_yard_condenser' }, /** And of part eleven. */ NEW_IN_MINSTER = { verger: 'lark_nave_vergers', mason: 'lark_chapter_mason' }, /** And of part twelve. */ NEW_ON_SHIP = { brasshand: 'lark_hold_brass', keeper: 'lark_tier_keeper' };
/** What Lark says when she has put somebody back, in turn. */ const OVER = ['lark_over_1', 'lark_over_2', 'lark_over_3'], /** And with the boathook (part eight). */ FISHED = ['lark_fished_1', 'lark_fished_2', 'lark_fished_3'], /** When something has the player by the feet (part nine). */ HELD = ['lark_held_1', 'lark_held_2', 'lark_held_3'], /** When the current has the player (part ten). */ SHOCK = ['lark_shock_1', 'lark_shock_2', 'lark_shock_3'], /** When the player stands under a spout (part eleven). */ SPOUT = ['lark_spout_1', 'lark_spout_2'], /** When the player stands in a lane (part twelve). */ LANE = ['lark_lane_1', 'lark_lane_2'];
/** What Lark says the next time after the yard itself has killed the player. */ const LESSON = { wagon: 'lark_respawn_4', roof: 'lark_respawn_6', breaker: 'lark_respawn_6' };
/** What Lark shouts when the town hurts the player (part four), by weapon. */ const TOWN_HURT = { brine: 'lark_hurt_brine', steam: 'lark_hurt_steam', salt: 'lark_hurt_salt', bucket: 'lark_hurt_salt' }, /** And the pit (part six). */ PIT_HURT = { roof: 'lark_hurt_roof', breaker: 'lark_hurt_breaker' }, /** And the ship (part seven). */ AIR_HURT = { ballast: 'lark_hurt_ballast' }, /** And the Cut (part eight). */ CUT_HURT = { receiver_tag: 'lark_hurt_tag' }, /** And the ice works (part nine). */ ICE_HURT = { salt: 'lark_hurt_hopper', trustee_seal: 'lark_hurt_seal' }, /** And the electric works (part ten). */ VOLT_HURT = { charge_bolt: 'lark_hurt_bolt', charge_fix: 'lark_hurt_fix', charge_strike: 'lark_hurt_strike' }, /** And the minster (part eleven). */ RAIN_HURT = { load: 'lark_hurt_load', crown_seal: 'lark_hurt_great_seal', crown_writ: 'lark_hurt_writ' }, /** And the Lodestar (part twelve). */ SHIP12_HURT = { lift_drop: 'lark_hurt_drop', keeper: 'lark_hurt_return' };

const IDS = BEATS.map((b) => b.id), /** Where the second campaign begins: a bridge, which is no place to come back to. */ FIRST2 = 'buoy';
export class Mission {
  constructor(ctx) {
    this.ctx = ctx; this.runner = new Runner(); this.dialogue = new Dialogue(ctx); this.spawns = new Encounters(this); this.stage = new Stage(this); this.dir = new Director(this); this.cine = new Cinematics(this); this.hints = new Hints(this); this.leap = new LeapGuide(this); this.props = new Props(this); this.progress = new Progress(CHECKPOINTS.map((c) => c.id));
    /** Id of the checkpoint a respawn goes back to. */ this.checkpoint = null;
    /** Current objective text. */ this.objective = '';
    /** Where the objective is: {platform, pos (platform-local), kind: 'go'|'leap'|'use'|'take'|'mark' (something to look at, not a place to stand), label, use()} or null. The HUD marker and the test bot follow it. */ this.goal = null;
    this.stats = newStats(); this.checkpoints = CHECKPOINTS; this.beat = null; this.owned = new Set(); this.offers = new Set(); /** Deaths in a row at the current checkpoint. */ this.tries = 0; this._respawns = 0; this._hurtAt = -99; this._fireAt = -99; /** When a wagon or live rail last hurt the player. */ this._yardAt = {}; this._hookAt = -99; this._hooked = false; this._killer = null; this._musicState = null; this._slid = 0; /** The endless mode (run/index.js). */ this.shift = new NightShift(this); this._listen();
  }
  get now() { return this.runner.now; }
  get lines() { return LINES; }

  // ── Module interface ──
  /** Ids of all beats in the order of the story. */ get beats() { return IDS; }
  init() { if (this.ctx.game.state === 'menu' || this.ctx.game.state === 'loading') this._menu(); }
  /** Begin at a checkpoint id (null: from the top, with the opening). */
  start(checkpoint = null, { respawn = false } = {}) {
    this._stop(); const i = Math.max(0, BEATS.findIndex((b) => b.id === checkpoint)), beat = BEATS[i]; this.tries = respawn && this._triedAt === beat.id ? this.tries + 1 : respawn ? 1 : 0; this._triedAt = beat.id; if (!respawn) { this.stats = newStats(); this.owned.clear(); this._respawns = 0; const run = this.progress.run; if (checkpoint && this.progress.last === beat.id && run) Object.assign(this.stats, run); }
    const p = this.ctx.params, quick = !p?.has?.('intro') && (p?.has?.('shot') || p?.has?.('at') || p?.has?.('nointro')); const how = { respawn, fresh: true, intro: !respawn && i === 0 && !quick }; this.checkpoint = beat.saveAs && !beat.save && beat.id === FIRST2 ? beat.saveAs : beat.id; this._try(() => this.ctx.weapons.setHidden?.(false)); this.runner.go(() => this._campaign(i, how), 'campaign');
  }
  /** Begin a Night Shift, the endless mode. The campaign's checkpoint and progress are left alone. */
  startRun() { this._stop(); this.tries = 0; this.stats = newStats(); this._try(() => this.ctx.weapons.setHidden?.(false)); this.shift.begin(); }
  /** The Night Shift that is running or has just ended: {active, round, car, kind, score, kills, time, multiplier, picking, best}. */
  get run() { return this.shift.run; }
  update(dt, realDt) {
    if (this._again) { this._again = false; if (this.ctx.game.state === 'menu') this._menu(); /* reset while already on the title: start its camera again */ } const g = this.ctx.game; if (g.state === 'playing' && !g.cinematic) this.stats.time += dt;
    this.runner.update(dt); this.shift.update(dt); this.dialogue.update(dt > 0 ? realDt : 0); this.spawns.update(dt); this.stage.update(dt); this.dir.update(dt); this.cine.update(dt); this.props.update(dt); this.leap.update(dt); this.hints.update(dt); this.goal?.track?.(this.goal.pos); this._hook(); this._skated(); this._marker();
  }
  /** A coupler has the player on its chain: say what breaks it. */
  _hook() { const on = !!this.ctx.player.tethered; if (on && !this._hooked) { this.hints.offer('hooked', { seconds: 2.6, when: () => !!this.ctx.player.tethered }); if (this.now - this._hookAt > 30) { this._hookAt = this.now; this.say('lark_hooked', { priority: 'urgent' }); } } else if (!on && this._hooked) this.hints.drop('hooked'); this._hooked = on; }
  /** Metres on ice for the report. The player counts them from the last reset on. */
  _skated() { const s = this.ctx.player.slid ?? 0; if (s > (this._slid ?? 0) && !this.run.active) this.stats.slid += s - this._slid; this._slid = s; }
  reset() { this._again = true; this._stop(); this.objective = ''; }
  /** Skip the running cutscene, if it can be skipped. */
  skip() { return this.dir.skip(); }

  _stop() { this.runner.clear(); this.shift.clear(); this.dialogue.clear(); this.spawns.reset(); this.stage.reset(); this.dir.reset(); this.cine.reset(); this.props.reset(); this.leap.clear(); this.hints.reset(); this._clearOffers(); this.goal = null; this._musicState = null; this.beat = null; }
  _clearOffers() { for (const h of [...this.offers]) h.remove(); }
  /** Title screen: the train runs by itself and the camera films it. The player waits out of sight on the last car. */
  _menu() { this._stop(); this._try(() => { this.put('tail', 'player_start'); this.ctx.weapons.setHidden?.(true); }, 'menu setup'); this.biome('salt'); this.weather('clear', 0); this.grade('day', 0); this.runner.go(() => this.cine.menuLoop(), 'menu'); this.music('menu', 2); }
  *_campaign(i, how) {
    this.ctx.ui?.fade?.(1, 0); this.biome(BEATS[i].biome ?? 'salt'); this._try(() => BEATS[i].setup?.(this, how), `${BEATS[i].id} setup`); this._arm(BEATS[i]); if (how.respawn && !how.intro) { const n = this._respawns++, floor = this._killer; this._killer = null; const lesson = this.ctx.convoy.train === 4 ? (floor && !this.dialogue.heard.has('lark_respawn_3') ? 'lark_respawn_3' : 'lark_respawn_5') : this.ctx.convoy.train === 12 ? 'lark_respawn_12' : this.ctx.convoy.train === 11 ? 'lark_respawn_11' : this.ctx.convoy.train === 10 ? 'lark_respawn_10' : this.ctx.convoy.train === 9 ? 'lark_respawn_9' : this.ctx.convoy.train === 8 ? 'lark_respawn_8' : this.ctx.convoy.train === 7 ? 'lark_respawn_7' : this.ctx.convoy.train === 6 ? (this.dialogue.heard.has('lark_pit_roof') ? 'lark_respawn_6' : null) : floor && (LESSON[floor] ?? 'lark_respawn_3'); if (lesson && !this.dialogue.heard.has(lesson)) this.say(lesson, { priority: 'banter', delay: 0.9 }); else if (n % 3 !== 2) this.say(n % 2 ? 'lark_respawn_2' : 'lark_respawn_1', { priority: 'banter', delay: 0.9 }); }
    if (!how.intro) this.go(function* () { yield 0.12; this.ctx.ui?.fade?.(0, 0.7); }.bind(this), 'fade in');
    for (let k = i; k < BEATS.length; k++) { const b = BEATS[k]; this.beat = b.id; this.dialogue.prune(b.id); if (k > i) { this._clearOffers(); if (b.save !== false) this._save(b.id); else if (b.saveAs) this._save(b.saveAs, true); } const G = this.ctx.game; if (k > i && G.lacking?.(b.id).length) { G.wait(G.lacking(b.id)); yield () => !G.lacking(b.id).length; } G.ahead?.(b.id); yield this.runner.go(() => b.play(this, k === i ? how : { respawn: false, fresh: false, intro: false }), b.id); if (b.stops) return; }
  }
  /** Weapons the player should own at a checkpoint. */
  _arm(b) { const W = this.ctx.weapons; for (const id of b.weapons ?? []) this.owned.add(id); const list = ['kestrel', 'anvil', 'longbow'].filter((id) => this.owned.has(id)); this._try(() => (W.loadout ? W.loadout(list) : list.forEach((id) => W.give?.(id))), 'loadout'); }
  _save(id, quiet = false) { this.checkpoint = id; this.progress.reach(id, this.stats); if (!quiet) this.ctx.events.emit('checkpoint', { id }); }
  _try(fn, what = 'call') { try { return fn(); } catch (e) { console.error(`[mission] ${what} failed`, e); return undefined; } }

  _listen() {
    const { events: e, game } = this.ctx; let counted = true;
    e.on('state', ({ state, from }) => { if (state === 'menu' && from !== 'loading') this._menu(); });
    e.on('weapon:fire', (p) => { if (p.team === 'player' && game.state === 'playing') { this.stats.shots++; counted = false; } });
    e.on('hit', (p) => { if (p.team !== 'player' || p.target?.team === 'player') return; this.spawns.touched(); if (GUNS.has(p.weapon) && p.type === 'bullet' && !counted) { counted = true; this.stats.hits++; } if (p.killed && p.type === 'bullet' && (p.zone === 'head' || p.zone === 'core')) this.stats.headshots++; });
    // Quiet mercy: whoever keeps dying at the same checkpoint meets robots that have already taken some damage. Not on hard.
    e.on('enemy:spawn', ({ enemy }) => { const k = this.mercy >= 6 ? 0.55 : this.mercy >= 3 ? 0.75 : 1; if (k < 1 && enemy.health > 0) enemy.health *= k; });
    e.on('enemy:death', ({ info }) => { if (info?.type !== 'script') this.stats.kills++; this.spawns.touched(); }); e.on('raider:death', () => this.stats.kills++);
    e.on('player:death', ({ info } = {}) => { this.stats.deaths++; /** Killed by the floor itself. */ this._killer = FLOOR.has(info?.weapon) || LESSON[info?.weapon] ? info.weapon : null; this.runner.clear(); this.stage.reset({ ghosts: false }); this.hints.reset(); this.goal = null; this.dialogue.clear(); if (this.run.active) this.shift.over(); else this.say('lark_death_1', { delay: 0.7 }); this.music('death', 0.6); });
    e.on('player:damage', ({ health, info }) => { const p = this.ctx.player, train = this.ctx.convoy.train, town = train === 4 ? TOWN_HURT[info?.weapon] : train === 6 ? PIT_HURT[info?.weapon] : train === 7 ? AIR_HURT[info?.weapon] : train === 8 ? CUT_HURT[info?.weapon] : train === 9 ? ICE_HURT[info?.weapon] : train === 10 ? VOLT_HURT[info?.weapon === 'condenser' && this.now - (this._boltAt ?? -99) < 0.6 /* and not its rod */ ? 'charge_bolt' : info?.weapon] : train === 11 ? RAIN_HURT[info?.weapon] : train === 12 ? (info?.weapon === 'keeper' && info.type === 'melee' ? null /* that was the magnet itself */ : SHIP12_HURT[info?.weapon]) : null; if (train === 12 && info?.weapon === 'scrap') return this._struck(health); if (train === 11 && info?.weapon === 'spout') return; /* player:wet says that */ if (train === 10 && info?.weapon === 'shock') return; /* player:shock says that */ if (info?.weapon === 'overboard' || info?.weapon === 'washed') return; /* she says something about that herself */ if (town) { if (health > 0 && this.now - (this._yardAt[town] ?? -99) > 30) { this._yardAt[town] = this.now; this.say(town, { priority: 'bark' }); } return; } if (info?.type === 'fire' && health > 0 && this.now - this._fireAt > 40) { this._fireAt = this.now; this.say('lark_hurt_fire', { priority: 'bark' }); return; } const w = info?.weapon; if (health > 0 && (w === 'wagon' || w === 'live') && this.now - (this._yardAt[w] ?? -99) > 40) { this._yardAt[w] = this.now; this.say(w === 'live' ? 'lark_hurt_live' : 'lark_hurt_wagon', { priority: 'bark' }); return; } if (health > 0 && health < p.maxHealth * 0.32 && this.now - this._hurtAt > 45) { this._hurtAt = this.now; this.say('lark_hurt', { priority: 'bark' }); } });
    // The ropeway: the first load that finds somebody, and the first one tipped from under the player's own feet.
    e.on('enemy:death', ({ info }) => { if (info?.weapon === 'salt' && this._playing4) this.say('lark_drop_hit', { priority: 'urgent', once: true, delay: 0.5 }); });
    e.on('bucket:release', ({ bucket, by }) => { if (by === 'player' && this._playing4 && bucket?.vehicle && this.ctx.player.body.platform === bucket.vehicle) this.say('lark_drop_self', { priority: 'urgent', once: true, delay: 0.9 }); });
    // Head Office: whoever turns up for the first time.
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_FACES[enemy?.type]; if (line && this._playing5) this.say(line, { once: true, delay: 0.8, wait: 24 }); });
    // Number One Pit: the first roof that finds somebody, and whoever turns up for the first time.
    e.on('roof:fall', ({ by }) => { if (by === 'player') this.stats.roofs++; }); e.on('enemy:death', ({ info }) => { if (info?.weapon === 'roof') this.stats.buried++; else if (info?.weapon === 'breaker') this.stats.fed++; });
    e.on('enemy:death', ({ info }) => { if (info?.weapon === 'roof' && this._playing6) this.say('lark_pit_roof_hit', { priority: 'urgent', once: true, delay: 0.5 }); });
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_BELOW[enemy?.type]; if (line && this._playing6 && !this.ctx.numberone?.active) this.say(line, { priority: 'urgent', once: true, delay: 0.8, wait: 24 }); });
    // Number One speaks when it rings: a signal that is a line of the script is that line, once a run. What it opens a phase with and its last one are never dropped.
    e.on('numberone:bells', ({ id } = {}) => { if (LINES.has(id) && this.ctx.convoy.train === 6 && !this.run.active && this.ctx.game.state === 'playing') this.say(id, { priority: /_p\d$/.test(id) ? 'urgent' : 'key', beat: null, once: true }); });
    // The Underwriter: the first one off the walk, whoever turns up for the first time, and the player over the side. That is no failure, so it costs a remark, and at most one every twenty seconds.
    e.on('cell:jet', ({ on, by }) => { if (on && by === 'player') this.stats.vents++; }); e.on('player:caught', () => { if (this.ctx.convoy.train === 8 || this.ctx.convoy.train === 12) this.stats.fished++; else this.stats.caught++; }); e.on('player:overboard', ({ by }) => { this._overBy = by; });
    e.on('enemy:death', ({ info }) => { if (info?.weapon !== 'overboard') return; if (info.team === 'player') this.stats.overboard++; if (info.team === 'player' && this._playing7) this.say('lark_stern_hit', { priority: 'urgent', once: true, delay: 0.5 }); });
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_ABOVE[enemy?.type]; if (line && this._playing7 && !this.ctx.underwriter?.active) this.say(line, { priority: 'urgent', once: true, delay: 0.8, wait: 24 }); });
    e.on('player:aboard', () => { if (this.ctx.convoy.train === 8 || this.ctx.convoy.train === 12) return this._fished(); if (!this.ctx.player.alive || this.now - (this._overAt ?? -99) < 20) return; this._overAt = this.now; if (this._overBy === 'gust' && this.now - (this._windAt ?? -99) > 60) { this._windAt = this.now; this.say('lark_hurt_wind', { priority: 'bark', wait: 3 }); return; } this._overN = ((this._overN ?? -1) + 1) % OVER.length; this.say(OVER[this._overN], { priority: 'bark', wait: 3 }); });
    // The Cut: the first one down the drain, whoever turns up for the first time, the first time in deep water, and one's own water.
    e.on('gate:warn', ({ by } = {}) => { if (by === 'player') this.stats.paddles++; });
    e.on('enemy:death', ({ info }) => { if ((info?.weapon !== 'washed' && info?.weapon !== 'drowned') || this.ctx.convoy.train === 9) return; if (info.team !== 'player') return; this.stats.washed++; if (this._playing8) this.say('lark_wharf_hit', { priority: 'urgent', once: true, delay: 0.5 }); });
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_AFLOAT[enemy?.type]; if (line && this._playing8 && !this.ctx.receiver?.active) this.say(line, { priority: 'urgent', once: true, delay: 0.8, wait: 24 }); });
    e.on('player:water', ({ state } = {}) => { if (state === 'swim' && this._playing8 && !this.ctx.receiver?.active) this.say('lark_wharf_swim', { once: true, delay: 1.2 }); });
    e.on('player:washed', ({ on, by } = {}) => { if (!on || by !== 'player' || !this._playing8) return; this._ownWater = this.now; this.go(function* () { yield 3; if (!this.ctx.player.overboard) this._ownFault(); }.bind(this), 'own water'); });
    // The ice works: plates, whoever is caught by the feet or goes through, whoever turns up for the first time, and the player's own feet.
    const plate = ({ by } = {}) => { if (by === 'player') this.stats.plates++; }; e.on('sheet:warn', plate); e.on('hopper:warn', plate); /** Each robot counts once for either. */ const caught = new WeakSet(), sunk = new WeakSet(), once = (set, enemy, key) => { if (!enemy || set.has(enemy)) return false; set.add(enemy); this.stats[key]++; return true; };
    e.on('enemy:held', ({ enemy, on, by }) => { if (!on || by !== 'player') return; once(caught, enemy, 'held'); if (this._playing9) this.say('lark_tank_held', { priority: 'urgent', once: true, delay: 0.3 }); });
    const through = (enemy) => { once(sunk, enemy, 'dropped'); if (this._playing9) this.say('lark_mole_hit', { priority: 'urgent', once: true, delay: 0.6 }); }; e.on('enemy:through', ({ enemy, by }) => { if (by === 'player') through(enemy); });
    e.on('enemy:death', ({ enemy, pos, info }) => { if (info?.team !== 'player' || this.ctx.convoy.train !== 9) return; if (info.weapon === 'frozen') { once(caught, enemy, 'held'); if (this._playing9 && this.beat !== 'mole' /* that lesson comes later */) this.say('lark_store_lid', { priority: 'urgent', once: true, delay: 0.5 }); } else if (info.weapon === 'drowned') through(enemy); else if (info.weapon === 'salt' && pos) { const q = this.ctx.physics.ice.at(pos); if (q && !q.rec.def.shallow && !q.rec.block && q.state !== 'water') through(enemy); /* the load was the end of it, and then the ice went */ } });
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_ON_ICE[enemy?.type]; if (line && this._playing9 && !this.ctx.trustee?.active) this.say(line, { priority: 'urgent', once: true, delay: 0.8, wait: 24 }); });
    e.on('player:held', ({ on } = {}) => { if (!on || !this.ctx.player.alive || !this._playing10) return; this.hints.offer('held', { seconds: 2.6, when: () => !!this.ctx.player.held }); if (this.now - (this._yardAt.lark_hurt_fix ?? -99) < 30) return; this._yardAt.lark_hurt_fix = this.now; this.say('lark_hurt_fix', { priority: 'urgent', wait: 2 }); });
    e.on('player:held', ({ on, by } = {}) => { if (!on) { this.hints.drop('held'); return; } if (!this.ctx.player.alive || !this._playing9) return; this.hints.offer('held', { seconds: 2.6, when: () => !!this.ctx.player.held }); if (this.now - (this._heldAt ?? -99) < 20 || this.now - (this._yardAt.lark_hurt_seal ?? -99) < 3 /* that says it already */) return; this._heldAt = this.now; this._heldN = ((this._heldN ?? -1) + 1) % HELD.length; this.say(HELD[this._heldN], { priority: 'urgent', wait: 2 }); });
    // The electric works: plates, whoever the current takes and what it leaves standing, how far one shot ran, whoever turns up for the first time, what the two new ones do, and the player's own feet.
    e.on('bar:warn', ({ by } = {}) => { if (by === 'player') this.stats.breakers++; }); e.on('pipe:run', ({ by } = {}) => { if (by === 'player') this.stats.breakers++; }); e.on('pillar:stand', ({ by } = {}) => { if (by === 'player') this.stats.pillars++; });
    /** Each robot counts once. */ const taken = new WeakSet(), took = (enemy) => { if (this.ctx.convoy.train !== 10) return; if (once(taken, enemy, 'shocked') && this._playing10) this.say('lark_pans_hit', { priority: 'urgent', once: true, delay: 0.5 }); }; e.on('enemy:shock', ({ enemy, by }) => { if (by === 'player') took(enemy); }); e.on('enemy:death', ({ enemy, info }) => { if (info?.weapon === 'shock' && info.team === 'player') took(enemy); });
    /** One shot goes on for as long as the next pan follows within a moment. */ let ranAt = -99; const ran = new Set(); e.on('pan:live', ({ platform, pan, on, by }) => { if (!on || by !== 'player') return; if (this.now - ranAt > 0.75) ran.clear(); ranAt = this.now; ran.add(`${platform} ${pan}`); this.stats.ran = Math.max(this.stats.ran, ran.size); if (ran.size >= 4 && platform === 'switchyard' && this._playing10) this.say('lark_yard_run', { priority: 'urgent', once: true, delay: 0.9 }); });
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_ON_PANS[enemy?.type]; if (line && this._playing10 && !this.ctx.charge?.active) this.say(line, { priority: 'urgent', once: true, delay: 0.8, wait: 24 }); });
    e.on('enemy:lead', ({ stage } = {}) => { if (stage !== 'lay' || !this._playing10) return; this.hints.offer('lead', { seconds: 4 }); this.say('lark_cell_lead', { priority: 'urgent', once: true, delay: 0.2, wait: 12 }); }); e.on('enemy:drink', () => { if (!this._playing10) return; this.hints.offer('feet', { seconds: 6 }); this.say('lark_yard_feet', { priority: 'urgent', once: true, delay: 0.6, wait: 24 }); });
    e.on('enemy:bolt', ({ stage } = {}) => { if (stage === 'throw') this._boltAt = this.now; });
    e.on('player:pan', ({ state, insulated } = {}) => { if (state === 'wet' && !insulated && this._playing10) this.hints.offer('boards', { seconds: 5, when: () => this.ctx.player.inPan === 'wet' && !this.ctx.player.insulated }); });
    e.on('player:shock', ({ on } = {}) => { if (!on || !this.ctx.player.alive || !this._playing10 || this.now - (this._shockAt ?? -99) < 20) return; this._shockAt = this.now; this._shockN = ((this._shockN ?? -1) + 1) % SHOCK.length; this.say(SHOCK[this._shockN], { priority: 'urgent', wait: 2 }); });
    // The minster: plates, stones, whoever goes through a floor or stands under a bell, whoever turns up for the first time, and where the player is.
    e.on('spout:warn', ({ by } = {}) => { if (by === 'player') { this.stats.spouts++; if ((this._spat = (this._spat ?? 0) + 1) > 2) this.hints.learn('spout'); } }); e.on('awning:out', ({ on, by } = {}) => { if (on && by === 'player' && (this._cloths = (this._cloths ?? 0) + 1) > 2) this.hints.learn('awning'); }); e.on('stone:gone', ({ by } = {}) => { if (by === 'player') this.stats.stones++; });
    const fallen = new WeakSet(); e.on('enemy:fell', ({ enemy, by } = {}) => { if (by !== 'player' || !once(fallen, enemy, 'dropped') || !this._playing11 || this.ctx.crown?.active) return; this.say('lark_nave_drop', { priority: 'urgent', once: true, delay: 0.5 }); });
    e.on('load:land', ({ by, platform } = {}) => { if (by !== 'player') return; this.stats.loads++; if (platform === 'chapter' && this._playing11) this.say('lark_chapter_ring', { priority: 'urgent', once: true, delay: 0.7 }); });
    e.on('floor:crack', ({ pos } = {}) => { if (this._playing11 && pos && pos.distanceTo(this.ctx.player.body.pos) < 6) this.hints.offer('floor', { seconds: 2.5 }); });
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_IN_MINSTER[enemy?.type]; if (!line || !this._playing11 || this.ctx.crown?.active) return; this.say(line, { priority: 'urgent', once: true, delay: 0.8, wait: 24 }); this.hints.offer(enemy.type, { seconds: 8 }); });
    e.on('enemy:block', ({ stage } = {}) => { if (stage === 'throw' && this._playing11 && !this.ctx.crown?.active) this.say('lark_chapter_coat', { priority: 'urgent', once: true, delay: 1.2, wait: 24 }); });
    e.on('player:crypt', ({ on } = {}) => { if (!on || !this._playing11 || !this.ctx.player.alive) return; this.hints.offer('crypt', { seconds: 5, when: () => this.ctx.player.inCrypt }); if (!this.ctx.crown?.active) this.say('lark_nave_crypt', { priority: 'urgent', once: true, delay: 0.6, wait: 12 }); });
    e.on('player:wet', ({ state } = {}) => { if (state !== 'stream' || !this.ctx.player.alive || !this._playing11 || this.now - (this._wetAt ?? -99) < 20) return; this._wetAt = this.now; this._wetN = ((this._wetN ?? -1) + 1) % SPOUT.length; this.say(SPOUT[this._wetN], { priority: 'urgent', wait: 2 }); });
    // The Lodestar: plates, shots that went round something, whoever a coil has, whoever steel has found; whoever turns up for the first time and what the two new ones do; and the player on a wall.
    const talks = () => this._playing12 && !this.ctx.lift?.active, first = (id, o) => { if (talks()) this.say(id, { priority: 'urgent', once: true, delay: 0.5, wait: 12, ...o }); }, plates = { coil: 0, cut: 0 }, used = (kind) => { if (++plates[kind] > 2) this.hints.learn(kind); };
    e.on('coil:warn', ({ by } = {}) => { if (by === 'player') { this.stats.coils++; used('coil'); } }); e.on('coil:cut', ({ by } = {}) => { if (by === 'player') used('cut'); });
    e.on('hit', (p) => { if (!p.bent || p.team !== 'player' || p.target?.team !== 'enemy') return; this.stats.bent++; if (this.stats.bent > 8) this.hints.learn('bend'); if (this.ctx.player.body.platform?.id === 'afterdeck') first('lark_after_bent', { wait: 16 }); });
    const stuck = new WeakSet(), ours = (by) => by === undefined || by === 'player'; e.on('enemy:pinned', ({ enemy, on, by, platform, coil } = {}) => { if (!on) return; const P = platform?.id ?? platform ?? enemy?.platform?.id, who = by ?? (P && coil ? this.coil(P, coil.id ?? coil)?.by ?? undefined : undefined); if (!ours(who) || !once(stuck, enemy, 'pinned')) return; if (this.ctx.player.body.platform?.id !== 'afterdeck' /* there it is all about the corner and the crate */) first('lark_hold_pin', { delay: 0.2, wait: 3 }); });
    e.on('enemy:death', ({ info }) => { if (info?.weapon !== 'scrap' || info.team !== 'player') return; this.stats.scrap++; if (this.beat !== 'afterdeck') first('lark_hold_taken'); });
    e.on('enemy:spawn', ({ enemy }) => { const line = NEW_ON_SHIP[enemy?.type]; if (!line || !talks()) return; this.say(line, { priority: 'urgent', once: true, delay: 0.8, wait: 24 }); this.hints.offer(enemy.type, { seconds: 8 }); });
    e.on('enemy:keeper', ({ state } = {}) => { if (state === 'turned') first('lark_tier_turned', { delay: 0.2, wait: 4 }); else if (state === 'broken') first('lark_tier_grenade'); }); e.on('enemy:return', ({ stage } = {}) => { if (stage === 'warn' && this._playing12) this.hints.offer('return', { seconds: 2 }); });
    e.on('player:plate', ({ on } = {}) => { if (!on || !this._playing12) return; if (this.ctx.player.body.platform?.id === 'afterdeck') first('lark_after_walked', { delay: 0.4 }); if ((this._walls = (this._walls ?? 0) + 1) > 4) this.hints.learn('plating'); this._blink(); });
    e.on('player:salt', () => { if (this.ctx.player.alive) this.say('lark_fall', { priority: 'story', delay: 0.5 }); });
  }

  /** A coil whose plating the player stands on is about to let go. */
  _blink() { if (this._blinking) return; this.go(function* () { const p = this.ctx.player; this._blinking = true; try { yield 0.2; while (p.alive && p.plate) { const q = p.plate, c = this.coil(q.platform?.id ?? q.platform, q.coil?.coil ?? q.coil); if (c?.state === 'on' && c.t < 2.2) this.hints.offer('blink', { seconds: 2, when: () => !!p.plate }); yield 0.2; } } finally { this._blinking = false; } this.hints.drop('blink'); }.bind(this), 'it blinks'); }
  /** Something heavy was on its way to a coil, and the player was as well: a word about it, in turn, at most one every twenty seconds. */
  _struck(health) { this.hints.offer('lane', { seconds: 3 }); if (health <= 0 || this.now - (this._laneAt ?? -99) < 20) return; this._laneAt = this.now; this._laneN = ((this._laneN ?? -1) + 1) % LANE.length; this.say(LANE[this._laneN], { priority: 'urgent', wait: 2 }); }
  /** That was the player's own race: a word about it, at most once a minute. Returns whether there was one. */
  _ownFault() { if (this.now - (this._raceAt ?? -99) < 60) return false; this._raceAt = this.now; this.say('lark_hurt_race', { priority: 'bark', wait: 3 }); return true; }
  /** Lark has put the player back on the quay: a remark, at most one every twenty seconds and never the same twice running. */
  _fished() { if (!this.ctx.player.alive || this.now - (this._fishAt ?? -99) < 20) return; this._fishAt = this.now; if (this.now - (this._ownWater ?? -99) < 6 && this.stats.fished > 1 && this._ownFault()) return; this._fishN = ((this._fishN ?? -1) + 1) % FISHED.length; this.say(FISHED[this._fishN], { priority: 'bark', wait: 3 }); }

  /** The second campaign, on the Lodestar (and not a Night Shift). */
  get _playing12() { return this.ctx.convoy.train === 12 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is in the minster (and not a Night Shift). */
  get _playing11() { return this.ctx.convoy.train === 11 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is at the electric works (and not a Night Shift). */
  get _playing10() { return this.ctx.convoy.train === 10 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is on the mole (and not a Night Shift). */
  get _playing9() { return this.ctx.convoy.train === 9 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is on the Cut (and not a Night Shift). */
  get _playing8() { return this.ctx.convoy.train === 8 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is on the ship (and not a Night Shift). */
  get _playing7() { return this.ctx.convoy.train === 7 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is in the pit (and not a Night Shift). */
  get _playing6() { return this.ctx.convoy.train === 6 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is in Head Office (and not a Night Shift). */
  get _playing5() { return this.ctx.convoy.train === 5 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }
  /** The campaign is in the town (and not a Night Shift). */
  get _playing4() { return this.ctx.convoy.train === 4 && !this.run.active && this.ctx.game.state === 'playing' && !this.ctx.game.cinematic; }

  // ── Vocabulary for the scripts ──
  /** Start a script that belongs to the current one and ends with it. */
  go(script, name) { return this.runner.go(script, name); }
  /** Start a script that outlives the current beat. */
  detach(script, name) { return this.runner.go(script, name, { detached: true }); }
  until(pred, seconds) { return this.runner.until(pred, seconds); }
  race(entries) { return this.runner.race(entries); }
  /** Deaths in a row that count towards going easier on the player. Whoever picks hard gets hard. */
  get mercy() { return this.ctx.settings.difficulty === 'hard' ? 0 : this.tries; }
  say(id, o) { return this.dialogue.say(id, { beat: this.beat, ...o }); }
  /** Say lines one after the other. */
  *talk(...ids) { for (const id of ids) yield this.say(id); }

  /** Player position in the frame of a platform. */
  local(platform, out = _v) { return this.ctx.convoy.get(platform).toLocal(this.ctx.player.body.pos, out); }
  /** Condition: the player has moved forward beyond local z of a car. */
  past(platform, z) { return () => this.ctx.player.alive && !this.ctx.player.overboard && this.local(platform).z < z; }
  /** Condition: the player stands on (or is mounted to something on) a platform. */
  on(platform) { return () => { const p = this.ctx.player; return p.alive && (p.body.platform?.id === platform || p.mounted?.platform?.id === platform || p.mounted?.platform === platform); }; }
  /** Condition: within r metres of a marker or platform-local point. */
  near(platform, at, r = 3) { const P = this.ctx.convoy.get(platform), q = typeof at === 'string' ? P.marker(at).pos : new Vector3(...at); return () => this.ctx.player.alive && !this.ctx.player.overboard && this.local(platform).distanceTo(q) < r; }
  wave(tag, platform, list) { this.spawns.wave(tag, platform, list); }
  cleared(tag, left) { return this.spawns.cleared(tag, left); }
  /** Set the objective line. at: [platform, marker | [x,y,z]] shows a marker there; track(pos) keeps it on something that moves (platform-local). */
  aim(text, at = null, { kind = 'go', label = '', use = null, show = true, gap = null, track = null, ride = null, roof = null, cell = null, gate = null, cold = null, salt = null, breaker = null, pipe = null, spout = null, awning = null, coil = null, cut = null } = {}) {
    if (text && text !== this.objective) { this.objective = text; this.ctx.events.emit('objective', { text }); this.ctx.ui?.objective?.(text); }
    if (at) { const P = this.ctx.convoy.get(at[0]); this.goal = { platform: at[0], pos: typeof at[1] === 'string' ? P.marker(at[1]).pos.clone() : new Vector3(...at[1]), kind, label, use, show, gap, track, ride, /** The bay whose yield plate this is (part six). */ roof, /** The gas cell whose rip panel this is (part seven). `ride` may be {skiff, on, off} there: the landings where one steps on (null: one is on her already) and off. */ cell, /** The gate whose paddle plate this is (part eight). `ride` may be {barge, on, off} there. */ gate, /** The cold plate, or the hopper, whose plate this is (part nine). `ride` may be {run, on, off} there: a run of ice to go down sitting. */ cold, salt, /** The bar, or the standpipe, whose plate this is (part ten). */ breaker, pipe, /** The spout, or the awning, whose plate this is (part eleven). */ spout, awning, /** The coil whose round plate, or whose square one, this is (part twelve). */ coil, cut }; track?.(this.goal.pos); } else this.goal = null; this._shown = undefined;
  }
  /** Objective: get on a mounted gun. The marker follows the gun, wherever it was left. */
  aimGun(text, id) { const T = this.ctx.turrets.get?.(id), P = { battery: 'gundeck', lance: 'gundeck', harpoon: 'outrider_c' }[id]; this.aim(text, [P, id], { kind: 'use', use: () => T?.use?.(), track: T?.local ? (o) => { o.copy(T.local); o.y += id === 'battery' ? 1.05 : 0.9; } : null }); }
  music(state, seconds = 2) { if (state === this._musicState) return; this._musicState = state; this.ctx.events.emit('music', { state }); this._try(() => this.ctx.audio.music?.(state, seconds), 'music'); }
  sound(name, o) { return this._try(() => this.ctx.audio.play?.(name, o), `sound ${name}`); }
  weather(name, seconds) { this._try(() => this.ctx.environment.setWeather?.(name, seconds), 'weather'); }
  grade(name, seconds) { this._try(() => this.ctx.render.setGrade?.(name, seconds), 'grade'); }
  /** The ground the trains run on: 'salt' (part one), 'char' (part two), 'yard' (part three), 'town' (part four), 'office' (part five), 'pit' (part six), 'pithead' (what stands over it), 'air' (part seven), 'flats' (the salt beyond the last house), 'cut' or 'harbour' (part eight), 'mole' or 'pond' (part nine), 'pans' or 'station' (part ten), 'minster' or 'mirror' (part eleven), 'sea' (part twelve). */
  biome(name, seconds = 0) { const E = this.ctx.environment; if ((E.biome ?? 'salt') !== name || seconds > 0) this._try(() => E.setBiome?.(name, seconds), 'biome'); }
  ladles(platform, on) { this._try(() => this.ctx.convoyArt.ladles?.setActive?.(platform, on), 'ladles'); }
  /** One ladle over one `pour` marker, now. */
  pour(platform, marker) { this._try(() => this.ctx.convoyArt.ladles?.pour?.(platform, marker), 'pour'); }
  presses(platform, on) { this._try(() => this.ctx.convoyArt.presses?.setActive?.(platform, on), 'presses'); }
  // The yard (part three). Everything is tolerated as missing: then nothing rolls and the scripts go on by themselves.
  /** Set points: state 0 is the main road, 1 the spur. They refuse while a wagon is at the blades, so this keeps asking for a while. */
  points(platform, id, state) { const P = () => this.ctx.convoyArt.points, set = () => this._try(() => { P()?.set?.(platform, id, state, 'script'); return (P()?.state?.(platform, id) ?? state) === state; }, 'points') ?? true; if (!set()) this.go(function* () { yield* this.until(set, 8); }.bind(this), 'points'); }
  /** Send one wagon down a road now. Returns it, or null when the road is taken or none is left. opts: {kind, speed, warn, cargo}. */
  wagon(platform, track, opts) { return this._try(() => this.ctx.convoyArt.wagons?.send?.(platform, track, opts), 'wagon') ?? null; }
  /** The same, asking again until the road is free, for at most `seconds`. Use with yield*. */
  *send(platform, track, opts, seconds = 4) { return yield* this.until(() => this.wagon(platform, track, opts), seconds); }
  /** Let the roads of a section send wagons by themselves. */
  wagons(platform, on) { this._try(() => this.ctx.convoyArt.wagons?.setActive?.(platform, on), 'wagons'); }
  live(platform, on) { this._try(() => this.ctx.convoyArt.live?.setActive?.(platform, on), 'live rail'); }
  /** The third train: show, depart(seconds), derail. */
  matins(what, ...a) { this._try(() => this.ctx.convoyArt.matins?.[what]?.(...a), `matins ${what}`); }
  // The town (part four). As before, whatever is missing is left out and the scripts go on by themselves.
  /** Run the ropeway of a section. The pool of buckets is shared: use runLines() in sections/common.js to change over. */
  ropeway(platform, on) { this._try(() => this.ctx.convoyArt.ropeway?.setActive?.(platform, on), 'ropeway'); }
  /** Make a line stand still for some seconds. */
  hold(platform, line, seconds) { this._try(() => this.ctx.convoyArt.ropeway?.hold?.(platform, line, seconds), 'hold'); }
  /** The buckets on the ropeway now, of one section and line if given. */
  buckets(platform = null, line = null) { const list = this.ctx.convoyArt.ropeway?.buckets ?? []; return platform ? list.filter((b) => b.platform === platform && (!line || (b.line?.id ?? b.line) === line)) : list; }
  /** Steam vents in the floor. */
  vents(platform, on) { this._try(() => this.ctx.convoyArt.vents?.setActive?.(platform, on), 'vents'); }
  /** Boiler pressure, 0..1. It is drama and nothing else: no clock ever kills the player. */
  pressure(p, seconds = 6) { this._try(() => this.ctx.convoyArt.boilers?.set?.(p, seconds), 'boilers'); }
  // Head Office (part five). The same again: without hoists the scripts still go on by themselves.
  /** Run the hoists of a hall. The pool of cars is shared: use runHoists() in sections/common.js to change over. */
  hoists(platform, on) { this._try(() => this.ctx.convoyArt.hoists?.setActive?.(platform, on), 'hoists'); }
  /** The entry of one hoist: {id, state, car, weight, def}, or null. `def` is that of the layout. */
  hoist(platform, id) { const h = this.ctx.convoyArt.hoists?.list?.find((x) => x.platform === platform && x.id === id); if (!h) return null; if (!h.def) h.def = this.ctx.convoy.get(platform).def.hoists.find((d) => d.id === id); return h; }
  /** Make a hoist stand still for some seconds. */
  holdHoist(platform, id, seconds) { this._try(() => this.ctx.convoyArt.hoists?.hold?.(platform, id, seconds), 'hold a hoist'); }
  /** The rolling stacks of Records. */
  stacks(on) { this._try(() => this.ctx.convoyArt.stacks?.setActive?.('records', on), 'stacks'); }
  /** The blinds of the boardroom: 0 up, 1 down. */
  blinds(p, seconds = 0) { this._try(() => this.ctx.convoyArt.blinds?.set?.(p, seconds), 'blinds'); }
  // Number One Pit (part six). The same again.
  /** Run the belts of a district. Use runBelts() in sections/pit.js to change over. */
  belts(platform, on) { this._try(() => this.ctx.convoyArt.belts?.setActive?.(platform, on), 'belts'); }
  /** The entry of one belt: {id, dir, want, state, locked}, or null. */
  belt(platform, id) { return this._try(() => this.ctx.convoyArt.belts?.get?.(platform, id), 'belt') ?? null; }
  /** Send a belt this way (1, -1) or stop it (0). */
  beltTo(platform, id, dir, by = 'script') { this._try(() => this.ctx.convoyArt.belts?.set?.(platform, id, dir, by), 'belt'); }
  /** Take the switch of a belt out of the player's hands, or give it back. */
  lockBelt(platform, id, on) { this._try(() => this.ctx.convoyArt.belts?.lock?.(platform, id, on), 'belt'); }
  /** The entry of one bay of roof: {id, state, rect, fall, locked}, or null. */
  bay(platform, id) { return this._try(() => this.ctx.convoyArt.props?.get?.(platform, id), 'bay') ?? null; }
  /** The lighting main of a district. */
  main(platform, on, seconds = 0.6, by = 'script') { this._try(() => this.ctx.convoyArt.lights?.set?.(platform, on, seconds, by), 'main'); }
  /** Is the main of a district on? */
  lit(platform) { return this._try(() => this.ctx.convoyArt.lights?.mains?.find((x) => x.platform === platform)?.on, 'main') ?? false; }
  /** The cap lamp: hand it over (switched on), or take it away. */
  lamp(has = true) { this._try(() => this.ctx.player.giveLamp?.(has), 'lamp'); }
  /** The roof works: dust from every joint and a shudder. It is drama and nothing else. */
  shudder(strength = 0.5, seconds = 2) { this._try(() => this.ctx.convoyArt.subside?.(strength, seconds), 'subside'); }
  // The Underwriter (part seven). The same again.
  /** The entry of one gas cell: {id, state, fill, locked, def}, or null. */
  cell(platform, id) { return this._try(() => this.ctx.convoyArt.cells?.get?.(platform, id), 'cell') ?? null; }
  /** Let the wind blow across a section, or not. */
  gusts(platform, on) { this._try(() => this.ctx.convoyArt.gusts?.setActive?.(platform, on), 'gusts'); }
  /** How far down the ground is drawn, in metres. */
  altitude(metres, seconds = 0) { this._try(() => this.ctx.environment.setAltitude?.(metres, seconds), 'altitude'); }
  /** How many of the lamps of the town below are on, 0..1. */
  townLights(k, seconds = 0) { this._try(() => this.ctx.environment.townLights?.(k, seconds), 'town lights'); }
  /** The lamp on the mast of Head Office. */
  mast(on, seconds = 0) { this._try(() => this.ctx.environment.mast?.(on, seconds), 'mast'); }
  // The Cut (part eight). The same again.
  /** The entry of one pound: {id, state, level, held, def}, or null. */
  pound(platform, id) { return this._try(() => this.ctx.convoyArt.pounds?.get?.(platform, id), 'pound') ?? null; }
  /** Send a pound to 'high' or 'low'. */
  poundTo(platform, id, to, seconds = 3) { this._try(() => this.ctx.convoyArt.pounds?.set?.(platform, id, to, { seconds, by: 'script' }), 'pound'); }
  /** A pound stays as it is, or goes back to its rest by itself again. */
  holdPound(platform, id, on = true) { this._try(() => this.ctx.convoyArt.pounds?.hold?.(platform, id, on), 'pound'); }
  /** The entry of one gate and its paddle: {id, state, locked, def}, or null. */
  paddle(platform, id) { return this._try(() => this.ctx.convoyArt.gates?.get?.(platform, id), 'gate') ?? null; }
  /** Open a paddle. by: 'enemy' for the other side. Returns whether it opened. */
  sluice(platform, id, by = 'script', o) { return this._try(() => this.ctx.convoyArt.gates?.open?.(platform, id, by, o), 'gate') ?? false; }
  /** How high the water stands in the shaft of Number One, 0..1. It is a dial and no countdown. */
  shaft(level, seconds = 0) { this._try(() => this.ctx.convoyArt.pumps?.setLevel?.(level, seconds), 'shaft'); }
  /** The three back-pumps in the pump hall. */
  backPumps(on) { this._try(() => this.ctx.convoyArt.pumps?.setActive?.(on), 'back-pumps'); }
  /** The sea outside the last gate: 1 high, 0 low. */
  tide(k, seconds = 0) { this._try(() => this.ctx.environment.tide?.(k, seconds), 'tide'); }
  // The ice works (part nine). The same again.
  /** The entry of one sheet: {id, state, held, holes, grit, def}, or null. */
  sheet(platform, id) { return this._try(() => this.ctx.convoyArt.sheets?.get?.(platform, id), 'sheet') ?? null; }
  /** Send a sheet to 'ice' or 'water'. */
  sheetTo(platform, id, to, seconds) { this._try(() => this.ctx.convoyArt.sheets?.set?.(platform, id, to, { ...(seconds === undefined ? {} : { seconds }), by: 'script' }), 'sheet'); }
  /** A sheet stays as it is, or goes back to its rest by itself again. */
  holdSheet(platform, id, on = true, o) { this._try(() => this.ctx.convoyArt.sheets?.hold?.(platform, id, on, o), 'sheet'); }
  /** The entry of one cold plate: {id, sheet, state, locked, dead}, or null. */
  cold(platform, id) { return this._try(() => this.ctx.convoyArt.colds?.get?.(platform, id), 'cold plate') ?? null; }
  /** The entry of one hopper: {id, state, locked, fall, moving, panels}, or null. */
  hopper(platform, id) { return this._try(() => this.ctx.convoyArt.hoppers?.get?.(platform, id), 'hopper') ?? null; }
  /** Let the load of a hopper go. Returns whether it did. */
  dropSalt(platform, id, by = 'script', o) { return this._try(() => this.ctx.convoyArt.hoppers?.drop?.(platform, id, by, o), 'hopper') ?? false; }
  lockHopper(platform, id, on = true) { this._try(() => this.ctx.convoyArt.hoppers?.lock?.(platform, id, on), 'hopper'); }
  /** Let a hopper of the pond go round its chain, or stop it. */
  runHopper(platform, id, on = true) { this._try(() => this.ctx.convoyArt.hoppers?.move?.(platform, id, on), 'hopper'); }
  /** How far up the Cut the frost stands, 0..1. It is a dial and no countdown. */
  chill(level, seconds = 0) { this._try(() => this.ctx.convoyArt.plant?.setCold?.(level, seconds), 'cold dial'); }
  /** The compressors in the engine house. */
  compressors(on) { this._try(() => this.ctx.convoyArt.plant?.setActive?.(on), 'compressors'); }
  /** How much rime lies on Basin Nine, 0..1. */
  rime(level, seconds = 0) { this._try(() => this.ctx.convoyArt.frost?.(level, seconds), 'rime'); }
  /** How far up the Cut the white has got, seen from the mole. */
  frostline(level, seconds = 0) { this._try(() => this.ctx.environment.frostline?.(level, seconds), 'frost line'); }
  // The electric works (part ten). The same again.
  /** The entry of one pan: {id, state, held, pillars, def}, or null. */
  pan(platform, id) { return this._try(() => this.ctx.convoyArt.pans?.get?.(platform, id), 'pan') ?? null; }
  /** Make a pan 'wet' or 'dry'. */
  panTo(platform, id, to, o) { this._try(() => this.ctx.convoyArt.pans?.set?.(platform, id, to, { by: 'script', ...o }), 'pan'); }
  /** The entry of one bar and its breaker: {id, state, locked, pans, def}, or null. */
  bar(platform, id) { return this._try(() => this.ctx.convoyArt.bars?.get?.(platform, id), 'bar') ?? null; }
  /** The entry of one standpipe: {id, pan, state, locked, def}, or null. */
  pipe(platform, id) { return this._try(() => this.ctx.convoyArt.pipes?.get?.(platform, id), 'standpipe') ?? null; }
  /** The entry of what hangs on a bar: {id, bar, kind, state, t}, or null. */
  motor(platform, id) { return this._try(() => this.ctx.convoyArt.motors?.get?.(platform, id), 'motor') ?? null; }
  /** Let a motor run for so long without its bar. */
  runMotor(platform, id, seconds = 1) { this._try(() => this.ctx.convoyArt.motors?.run?.(platform, id, seconds), 'motor'); }
  /** Rain in the pans: every one that has no roof is wet and stays so. */
  rain(on) { this._try(() => this.ctx.convoyArt.pans?.rain?.(on), 'rain'); }
  /** What the storm has put into the works, 0..1. It is a dial and no countdown. */
  stored(v, seconds = 0) { this._try(() => this.ctx.convoyArt.station?.setCharge?.(v, seconds), 'charge dial'); }
  /** The works under load. */
  mains(on) { this._try(() => this.ctx.convoyArt.station?.setActive?.(on), 'station'); }
  /** How much crystal stands on Basin Nine, 0..1. */
  crust(v, seconds = 0) { this._try(() => this.ctx.convoyArt.crust?.(v, seconds), 'crust'); }
  /** Basin Nine in the rain. */
  rainfall(on) { this._try(() => this.ctx.convoyArt.rainfall?.(on), 'rainfall'); }
  /** How far over the cloud has come, 0..1. */
  thunder(v, seconds = 0) { this._try(() => this.ctx.environment.thunder?.(v, seconds), 'thunder'); }
  // The minster (part eleven). The same again.
  /** The entry of one stone: {id, kind, stage, wear, wet, def}, or null. */
  stone(platform, id) { return this._try(() => this.ctx.convoyArt.stones?.get?.(platform, id), 'stone') ?? null; }
  /** Take a stone to 'whole', 'worn', 'thin' or 'gone'. */
  stoneTo(platform, id, stage, o) { this._try(() => this.ctx.convoyArt.stones?.set?.(platform, id, stage, { by: 'script', ...o }), 'stone'); }
  /** The entry of one spout: {id, state, locked, t, by, def}, or null. */
  spout(platform, id) { return this._try(() => this.ctx.convoyArt.spouts?.get?.(platform, id), 'spout') ?? null; }
  /** The entry of one awning: {id, state, t, by, def}, or null. */
  awning(platform, id) { return this._try(() => this.ctx.convoyArt.awnings?.get?.(platform, id), 'awning') ?? null; }
  /** How much salt is left under the town, 0..1. It is a dial and no countdown. */
  saltLeft(v, seconds = 0) { this._try(() => this.ctx.convoyArt.minster?.setLeft?.(v, seconds), 'rain dial'); }
  /** All the gutters on that roof running. */
  gutters(on) { this._try(() => this.ctx.convoyArt.minster?.setActive?.(on), 'gutters'); }
  /** How far the rain has got with the salt in the street of Basin Nine, 0..1. */
  washed(v, seconds = 0) { this._try(() => this.ctx.convoyArt.washed?.(v, seconds), 'washed'); }
  /** Basin Nine on a hand of still water. */
  mirror(on) { this._try(() => this.ctx.convoyArt.mirror?.(on), 'mirror'); }
  // The Lodestar (part twelve). The same again.
  /** The entry of one coil: {id, state, locked, t, by, def}, or null. */
  coil(platform, id) { return this._try(() => this.ctx.convoyArt.coils?.get?.(platform, id), 'coil') ?? null; }
  /** Switch a coil on. Returns whether it did. */
  fireCoil(platform, id, by = 'script', o) { return this._try(() => this.ctx.convoyArt.coils?.fire?.(platform, id, by, o), 'coil') ?? false; }
  /** Cut one dead. */
  cutCoil(platform, id, by = 'script') { return this._try(() => this.ctx.convoyArt.coils?.cut?.(platform, id, by), 'coil') ?? false; }
  lockCoil(platform, id, on = true) { this._try(() => this.ctx.convoyArt.coils?.lock?.(platform, id, on), 'coil'); }
  /** The entry of one piece of scrap: {id, kind, state, coil, def}, or null. */
  piece(platform, id) { return this._try(() => this.ctx.convoyArt.scrap?.get?.(platform, id), 'scrap') ?? null; }
  /** How far the compass lies, 0..1. It is a dial and no countdown. */
  deviation(v, seconds = 0) { this._try(() => this.ctx.convoyArt.lodestar?.setDev?.(v, seconds), 'compass'); }
  /** The ship at work: hum, lamps, the gantry. */
  shipOn(on) { this._try(() => this.ctx.convoyArt.lodestar?.setActive?.(on), 'ship'); }
  /** One stroke of lightning: the flash comes from the renderer, the rest from the sky. */
  lightning(power = 0.8) { this._try(() => { this.ctx.environment.lightning?.(); this.ctx.render.flash?.(power); }, 'lightning'); }
  /** Do something that moves a vehicle in one go (a hidden switch) and take the player along if they are standing on it. */
  carry(platform, fn) { const P = this.ctx.convoy.get(platform), p = this.ctx.player, l = this.on(platform)() ? P.toLocal(p.body.pos, new Vector3()) : null; fn(); if (l) { const yaw = p.yaw, pitch = p.pitch; p.teleport(P.toWorld(l, new Vector3()), yaw, pitch); } }
  door(platform, name, open, seconds = 2) { this._try(() => this.ctx.convoyArt.door?.(platform, name, open, seconds), 'door'); }
  /** Put the player on a platform. yaw in degrees, 0 looks forward along the train. */
  put(platform, at, yaw = 0, pitch = 0) { const P = this.ctx.convoy.get(platform), p = this.ctx.player, l = typeof at === 'string' ? P.marker(at).pos.clone() : new Vector3(...at); p.teleport(P.toWorld(l, new Vector3()), (yaw * Math.PI) / 180, (pitch * Math.PI) / 180); if (p.lastSafe) { p.lastSafe.platform = P; if (p.lastSafe.local?.copy) p.lastSafe.local.copy(l); else p.lastSafe.local = l.clone(); } }
  /** Offer something to pick up or use. Returns a handle: {done, use(), remove()}. Offers that were not taken go away with their beat. */
  offer({ platform, at, label, hold = 0, radius = 2.4, onUse, enabled }) { const P = this.ctx.convoy.get(platform), l = typeof at === 'string' ? P.marker(at).pos.clone() : new Vector3(...at); l.y += 0.9; const h = { done: false, use: () => { if (h.done) return; h.done = true; h.remove(); onUse?.(); }, remove: () => { off(); this.offers.delete(h); h.gone?.(); } }; const off = this.ctx.interact.add({ label, hold, radius, enabled, pos: (o) => P.toWorld(l, o), onUse: h.use }); this.offers.add(h); return h; }

  /** Kill the player for a reason that is not a bullet ('left_behind', 'tender', ...). */
  lose(type) { const p = this.ctx.player; p.dismount?.(); for (let i = 0; i < 2 && p.alive; i++) p.damage(9999, { type, team: 'neutral' }); }
  /** Marker name or [x,y,z] to a new vector (platform-local points only). */
  _at(at) { return new Vector3(...at); }

  /** Tell the HUD what to point at: the objective, or the last robots of a fight when they are hard to find. */
  _marker() {
    const live = this.ctx.game.state === 'playing' && !this.ctx.game.cinematic, g = live && this.goal?.show && !(this.goal.kind === 'use' && this.ctx.player.mounted) ? this.goal : null, q = live && !g ? this.spawns.quarry : null, now = g ?? q; if (now === this._shown) return; this._shown = now;
    this.ctx.ui?.marker?.(g ? { platform: this.ctx.convoy.get(g.platform), pos: g.pos, kind: g.kind, label: g.label, gap: g.gap } : q ? { at: (o) => this.spawns.quarryAt(o), kind: 'hunt' } : null);
  }
}
export function create(ctx) { return new Mission(ctx); }
