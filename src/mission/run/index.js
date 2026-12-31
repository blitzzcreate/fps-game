// Night Shift, the endless mode: one car after another, more robots every time, an upgrade in between, one life.
// The campaign's tools do the work (runner, encounters, dialogue); nothing in here runs while the campaign is being played.
import { Vector3 } from 'three';
import { clamp } from '../../core/math.js'; import { ALL, GUNS, iconOf } from '../../armoury/defs.js';
import { ARENAS, BIOME, Bag, chamber, hazards, roomy } from './arenas.js'; import { VALUE, breath, budget, crowd, overlap, plan, together, toughness, trickle } from './waves.js'; import { CARRY, pay, requisitionDue } from './pay.js';

const TAG = 'shift', FALL = 25, HEAL = 25, MAX_MULT = 5, STEP = 0.25, CHAIN = 5 /* s between kills that still count as quick */, HOLD = 8 /* s until the multiplier starts to run down */;
/** Seconds without a single hit after which whatever is left is taken away, so that a shift always ends. */ const GIVE_UP = 100;
/** Seconds that a robot may be shut off from the player by an air door of the pit before it comes round, and that the player has to stand behind one before it counts. */ const ROUND = 7, SETTLE = 1;
/** Where they like to arrive: metres from the player, at least and ideally. */
const RANGE = { drudge: [10, 17], stoker: [11, 17], bulwark: [11, 18], lancer: [14, 32], thumper: [13, 30], skitter: [5, 11], wasp: [8, 18], mender: [8, 20], pointsman: [8, 18], coupler: [12, 20], bailiff: [8, 16], usher: [8, 16], registrar: [11, 18], shotfirer: [9, 16], hewer: [11, 20], rigger: [9, 17], adjuster: [10, 20], legger: [9, 18], diver: [6, 16], packer: [9, 18], sealer: [10, 20], jumper: [9, 18], condenser: [11, 20], verger: [10, 20], mason: [11, 22], brasshand: [10, 19], keeper: [10, 20] };
const POOL = { skitter: 'climb', wasp: 'air', mender: 'air', bulwark: 'heavy', lancer: 'high', thumper: 'high', pointsman: 'climb', coupler: 'heavy', bailiff: 'breach', registrar: 'heavy', hewer: 'heavy', adjuster: 'heavy', legger: 'surface', diver: 'dive', packer: 'skate', sealer: 'heavy', jumper: 'spark', condenser: 'heavy', mason: 'heavy', keeper: 'heavy' };
const _p = new Vector3(), _q = new Vector3();

export class NightShift {
  constructor(m) {
    this.m = m; this.ctx = m.ctx; /** What the interface shows. Always the same object. */ this.run = {}; this.clear(); const e = this.ctx.events, on = (name, fn) => e.on(name, (p) => { if (this.run.active) fn(p); });
    on('enemy:spawn', ({ enemy: r }) => { const k = toughness(this.run.round); if (k !== 1 && r.health > 0) { r.health *= k; if (r.maxHealth) r.maxHealth *= k; } });
    on('enemy:death', ({ enemy, type, info }) => { this.idle = 0; if (info?.type !== 'script') this._kill(type ?? enemy?.type); });
    on('hit', (p) => { if (p.team === 'player' && p.target?.team !== 'player') this.idle = 0; });
    /* The whole game was erased in the middle of a run: nothing is owed for it. */ m.progress.shift.onClear = () => { this.cars = 0; };
    on('player:salt', () => { this.before = this.ctx.player.health; }); on('player:damage', (p) => this._hurt(p));
  }
  /** Back to nothing: no run. The best one so far stays. */
  clear() { this._leave(); Object.assign(this.run, { active: false, round: 0, car: null, kind: 'shift', score: 0, kills: 0, time: 0, multiplier: 1, picking: false, scrip: 0, best: this.m.progress.shift.best }); this.plan = null; this.queue = []; this.recent = []; this.fighting = false; this.idle = 0; this.chain = 99; this.hitAt = -99; this.before = null; this.inspection = null; this.prior = null; /** cars cleared */ this.cars = 0; this.called = false; /** When the dock was last filled for the leggers. */ this.filled = -99; }

  /** Begin with round 1 (tests may begin later). The game has just been reset. */
  begin(from = 1) {
    const { ctx, m } = this; if (!ctx.headless && !ctx.params?.has?.('seed')) ctx.rng.s = (Math.random() * 2 ** 32) >>> 0; /* no two runs alike */
    this.clear(); this.prior = this.run.best; this.bag = new Bag(ctx.rng); /** Lark explains it once per visit. */ this.new = !this.told; this.told = true; this.run.active = true; this._equip(); m.runner.go(() => this._loop(from), 'night shift');
  }

  // ── guns
  /** One gun on the way in. */
  _equip() {
    const { ctx, m } = this, W = ctx.weapons, A = ctx.armoury, id = GUNS[A?.start] && A.owned(A.start) ? A.start : 'kestrel'; m.owned = new Set([id]); m._try(() => (W.setLoadout ? W.setLoadout([id]) : W.loadout?.([id])), 'loadout');
  }
  /** Ids of the guns carried now. */ get guns() { const c = this.ctx.weapons.carried; return Array.isArray(c) && c.length ? c : [...this.m.owned]; }
  /** Nothing carried hits what flies or stands far off. */ get short() { return !this.guns.some((id) => GUNS[id]?.reach); }
  /** The gun on the requisition card of this round, or null. Whoever has only short guns is sent one that reaches further. */
  _requisition(round) {
    const { ctx } = this, have = this.guns; if (!requisitionDue(round) || have.length >= CARRY) return null; let left = ALL.filter((id) => ctx.armoury?.owned?.(id) && !have.includes(id)); if (this.short && left.some((id) => GUNS[id].reach)) left = left.filter((id) => GUNS[id].reach);
    if (!left.length) return null; const gun = ctx.rng.pick(left); return { id: `gun:${gun}`, kind: 'gun', gun, name: ctx.weapons.defs?.[gun]?.name ?? GUNS[gun].name, text: GUNS[gun].card, tier: 'requisition', icon: iconOf(gun), max: 1 };
  }

  *_loop(from = 1) {
    const { m, run, ctx } = this;
    for (let round = from; ; round++) {
      ctx.ui?.fade?.(1, round === from ? 0 : 0.35); if (round > from) yield 0.4;
      run.round = round; const car = this.bag.next(), train = [ARENAS[car].train]; if (ctx.game.wait?.(train)) yield () => ctx.game.ctx.parts.ready.has(train[0]); this.enter(car); if (round === from) m.go(() => this._leash(), 'leash'); this.plan = plan(round, ctx.rng, { difficulty: ctx.settings.difficulty, arena: ARENAS[run.car], last: this.inspection, short: this.short }); run.kind = this.plan.kind; if (run.kind === 'inspection') this.inspection = this.plan.name;
      ctx.events.emit('shift:start', { round, car: run.car, kind: run.kind }); this._opening(round); m.go(function* () { yield 0.15; ctx.ui?.fade?.(0, 0.6); }, 'fade in');
      const t0 = m.now; yield* this._fight(round); this._cleared(round, m.now - t0); yield 2.8;
      yield* this._pick(round); ctx.player.heal?.(HEAL, 'shift'); yield 0.35;
    }
  }

  /** Put the player on a car, with everything on it as new. Happens behind a black screen. */
  enter(car) {
    const { m, ctx, run } = this, A = ARENAS[car], T = (fn, what) => m._try(fn, what); run.car = car; this.recent.length = 0; this.fighting = false;
    m.spawns.reset(); T(() => (ctx.enemies.reset ? ctx.enemies.reset() : ctx.enemies.clear()), 'enemies'); ctx.combat.reset(); ctx.convoy.setTrain(A.train); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c');
    T(() => ctx.convoyArt.reset?.(), 'convoy reset'); /* doors, drums and every hazard as at the start of a game */ hazards(m, car);
    if (A.train === 3) m.matins('show', true); m.biome(BIOME[A.train], 0); m.weather(ctx.rng.pick(A.weather), 0); if (A.indoors) m.grade('coldroom', 0); if (A.grade) m.grade(A.grade, 0); /* the weather does not know that there is a roof */ this._stock(car); m.put(car, A.start, A.yaw); this.room = chamber(A, this.ctx.convoy.get(car).toLocal(ctx.player.body.pos, _p).z, _p.y); this.roomT = 0; this.shut = new Map(); this.filled = -99; this._turn(); ctx.enemies.ease = Math.max(0, 1 - 0.11 * (run.round - 1)); /* how gently they attack: from round 10 on nothing is held back */ m.aim(`Clear the ${A.name}`);
  }
  /** New boxes and kits on this car, none on its neighbours. */
  _stock(car) { const P = this.ctx.weapons.pickups; this.m._try(() => { P?.reset?.(); for (const b of P?.placed ?? []) if (b.platform.id !== car) { b.taken = true; b.cool = 0; } }, 'pickups'); }

  _opening(round) {
    const { m, run } = this; this._music(round > 7 || run.kind === 'inspection' ? 'combat_high' : 'combat');
    if (round === 1) { if (this.new) { m.say('lark_shift_intro', { delay: 0.8 }); m.say('lark_loadout', { delay: 1.5, wait: 30 }); } else m.say('pa_shift', { delay: 0.8, priority: 'banter' }); }
    else if (run.kind === 'inspection') m.say('lark_shift_inspection', { delay: 0.5 });
    else if (this.prior?.round > 2 && round === this.prior.round + 1) m.say('lark_shift_record', { delay: 0.6 }); else if (round === 2 && this.new) m.say('pa_shift', { delay: 0.8, priority: 'banter' }); else if (round % 5 === 3) m.say(round % 10 === 3 ? 'lark_shift_next_1' : 'lark_shift_next_2', { delay: 0.6, priority: 'banter' });
  }
  _music(state) { this.m.music({ 1: '', 2: 'char_', 3: 'yard_', 4: 'town_', 5: 'office_', 6: 'pit_', 7: 'air_', 8: 'cut_', 9: 'mole_', 10: 'pans_', 11: 'minster_', 12: 'lodestar_' }[ARENAS[this.run.car].train] + state, 1.6); }

  // ── the fight
  /** Robots of this shift that are still to come or still standing. */
  get left() { return this.queue.length + this.m.spawns.left(TAG); }
  *_fight(round) {
    const { m, ctx } = this, { waves } = this.plan; this.fighting = true; this.idle = 0;
    for (let i = 0; i < waves.length; i++) {
      if (i > 0) { const slow = m.now + 75; yield () => this.left <= overlap(round) || (m.now > slow && this.left <= overlap(round) + 3); yield breath(round); if (i === waves.length - 1 && round > 3) this._music('combat_high'); if (ctx.player.health < ctx.player.maxHealth * 0.35 && m.now - (this.lowAt ?? -99) > 90) { this.lowAt = m.now; m.say('lark_shift_low', { priority: 'banter' }); } }
      ctx.events.emit('shift:wave', { round, wave: i + 1, of: waves.length }); this._turn(); this.queue.push(...waves[i].list); let first = i === 0;
      while (this.queue.length) { const go = this._release(round, first); if (go && first) continue; first = false; yield go ? ctx.rng.range(...trickle(round)) : 0.25; }
    }
    yield () => this.left === 0; this.fighting = false;
  }
  /** Send the next robot that there is room for. Returns whether one went. */
  _release(round, first) {
    const { m, ctx } = this, alive = ctx.enemies.alive ?? [], wait = m.spawns.pending, n = (t) => alive.reduce((k, e) => k + (e.type === t), 0) + wait.reduce((k, p) => k + (p.type === t), 0); if (alive.length + wait.length >= crowd(round)) return false;
    const line = this._line(round), hoist = this._hoist(), i = this.queue.findIndex((t) => n(t) < together(t, round) && (t !== 'lineman' || line) && (t !== 'usher' || hoist) && (t !== 'legger' || this._water())); if (i < 0) return false; let [type] = this.queue.splice(i, 1); if (type === 'legger' && !this._inside(ARENAS[this.run.car].surface).length) type = 'drudge'; /* no water at all in this chamber */ const legs = type === 'drudge' || type === 'stoker', A = ARENAS[this.run.car], late = !first && legs && ctx.rng.chance(0.4) && (!(A.cut || A.volt || A.minster || A.magnet) || this._here(A.climb, type).length > 0), small = type === 'skitter' || type === 'pointsman'; const extra = first ? 7 : round < 5 ? 4 : 0;
    if (type === 'lineman') { m.wave(TAG, this.run.car, [[type, null, { line, or: A.ground[0] }]]); return true; }
    if (type === 'usher') { m.wave(TAG, this.run.car, [[type, null, { hoist, or: this._spot(type) }]]); return true; }
    // Down the pit: in on a belt (or on foot, if the player has turned it round), through the roof, or out of the floor.
    if (A.pit) { const boxed = POOL[type] === 'air' && !this._inside(A.air).length /* nothing flies into this chamber but where its belt comes in */, belt = boxed || (!first && (legs || small || type === 'shotfirer') && ctx.rng.chance(0.5)) ? this._belt() : null, spot = this._spot(type, extra, late ? 'climb' : null); if (belt) m.wave(TAG, this.run.car, [[type, null, { belt, or: spot, intro: late ? 'climb' : undefined }]]); else if ((late || small) && ctx.rng.chance(0.4) && this._inside(A.drop).some((n) => this._free(n, 6.6))) m.wave(TAG, this.run.car, [[type, this._spot(type, extra, 'drop'), { intro: 'drop' }]]); else m.wave(TAG, this.run.car, [[type, spot, late ? { intro: 'climb' } : {}]]); return true; }
    // On a train anybody can climb over the edge. In the yard and the town it is the wall, at its own places, or the beams of the roof.
    const spot = this._spot(type, extra, late && A.train >= 3 ? 'climb' : type === 'bailiff' && !this._doors().length ? 'heavy' : null), how = this._how(type, spot) ?? (A.roof ? (late || small ? { intro: 'drop' } : {}) : late ? { intro: 'climb' } : {}); m.wave(TAG, this.run.car, [[type, spot, how]]); return true;
  }
  /** What the marker itself says about how somebody arrives on the Cut, in the works after it and on the Lodestar, or null. */
  _how(type, spot) { const A = ARENAS[this.run.car]; return (A.cut || A.ice || A.volt || A.minster || A.magnet) && /_(drop|deck)_\d/.test(spot) ? { intro: 'drop' } : A.ice && type === 'packer' && /_skate_/.test(spot) ? { intro: 'skate' } : null; }
  /** Is there a pound in this chamber that is full, for a legger to come in on? Where there never is one by itself the paddle is opened for it: with a good four seconds' warning, and not before the last water has run off. */
  _water() {
    const { m, run } = this, A = ARENAS[run.car], P = this.ctx.convoy.get(run.car); if (!this._inside(A.surface).length || this._inside(A.surface).some((n) => m.spawns._afloat(P, n))) return true; const id = A.flood?.[this.room]; if (!id || m.now - this.filled < 40) return false;
    if (m.sluice(run.car, id, 'enemy', { warn: 4 })) { this.filled = m.now; m.hints.offer('flood', { seconds: 5, when: () => this.ctx.player.body.grounded && m.local(run.car, _p).y < 4 }); } return false;
  }
  /** The line of this section with the fewest linemen on it, or null when each has as many as get along: they can not pass each other. */
  _line(round) { const A = ARENAS[this.run.car]; if (!A.lines) return null; const on = (l) => (this.ctx.enemies.alive ?? []).reduce((k, e) => k + (e.type === 'lineman' && e.sentOn === l && (e.hanging !== false || e.mode === 'wait' || e.mode === 'intro')), 0), best = A.lines.map((l) => [l, on(l)]).sort((a, b) => a[1] - b[1])[0]; return best[1] < (round < 8 ? 1 : 2) ? best[0] : null; }
  /** A hoist of this hall in service that has no usher yet, or null. */
  _hoist() { const A = ARENAS[this.run.car]; return A.hoists?.find((id) => this.m.hoist(this.run.car, id)?.state === 'running' && !(this.ctx.enemies.alive ?? []).some((e) => e.type === 'usher' && e.sentOn === id) && !this.m.spawns.pending.some((p) => p.hoist === id)) ?? null; }
  /** The belt that brings robots into the chamber the player is in, or null. */
  _belt() { const { belts } = ARENAS[this.run.car]; return Object.keys(belts ?? {}).find((id) => belts[id] === this.room && this.m.belt(this.run.car, id)?.want === -1) ?? null; }
  /** Belts of the pit: the one of this chamber brings robots in, the others carry salt out, which is also the way on through the air doors. Whoever turns one round has it like that until the next wave. */
  _turn() { const { m, run } = this, { belts } = ARENAS[run.car]; for (const id in belts ?? {}) { const dir = belts[id] === this.room ? -1 : 1; if ((m.belt(run.car, id)?.want ?? dir) !== dir && this.ctx.player.body.belt?.def.belt !== id) m.beltTo(run.car, id, dir); } }
  /** Nobody goes through an air door on foot, past a full cell or from one floor of the flight to the next. So when the player has ridden on, whoever was left behind and can not see them any more goes away there and arrives here. */
  _follow(dt) {
    const { m, run, ctx } = this, A = ARENAS[run.car], b = ctx.player.body; if (!roomy(A) || ctx.player.overboard) return; const P = ctx.convoy.get(run.car);
    if (b.grounded && !b.belt && !ctx.player.plate /* a wall is no floor of its own */ && b.platform === P) { const now = chamber(A, m.local(run.car, _p).z, _p.y + 0.4); if (now === this.room) this.roomT = 0; else if ((this.roomT += dt) > SETTLE) { this.room = now; this.roomT = 0; this.recent.length = 0; this._turn(); } }
    for (const e of [...(ctx.enemies.alive ?? [])]) {
      if (e.tag !== TAG || e.platform !== P || !e.root) continue; _q.setFromMatrixPosition(e.root.matrixWorld); _q.y += 1; const out = chamber(A, P.toLocal(_q, _p).z, _p.y) !== this.room && !b.belt && !ctx.physics.clearLine(ctx.player.eyePos, _q), t = out ? (this.shut.get(e) ?? 0) + dt : 0;
      if (t < ROUND) { if (t) this.shut.set(e, t); else this.shut.delete(e); continue; } this.shut.delete(e); const type = e.type === 'legger' && !(A.surface ?? []).some((n) => chamber(A, P.marker(n).pos.z) === this.room && m.spawns._afloat(P, n)) ? 'drudge' /* leggers only come in over water */ : e.type; ctx.enemies.kill(e, { type: 'script' }); const spot = this._spot(type); m.wave(TAG, run.car, [[type, spot, this._how(type, spot) ?? {}]]);
    }
  }
  /** Doors of this section that nobody has come through yet. */
  _doors() { const { car } = this.run, P = this.ctx.convoy.get(car), list = this.ctx.convoyArt.panels?.list ?? []; return (ARENAS[car].breach ?? []).filter((n) => !list.some((p) => p.platform === P && p.name === P.marker(n).panel && p.broken)); }
  /** Those of these markers that are in the chamber the player is in. */
  _inside(list) { const A = ARENAS[this.run.car], P = this.ctx.convoy.get(this.run.car); return roomy(A) ? list.filter((n) => chamber(A, P.marker(n).pos.z, P.marker(n).pos.y + 0.4) === this.room) : list; }
  /** Is nobody standing at a marker, and the player at least this far off? */
  _free(name, far) { const P = this.ctx.convoy.get(this.run.car); return this.m.spawns._clear(P, P.marker(name), far); }
  /** Entrances in this chamber, the free ones if there are any: otherwise the campaign's tools take the next free one, and that may be behind an air door. Where nothing can fly in, flyers come through the roof. */
  _here(list, type) { const A = ARENAS[this.run.car]; if (!roomy(A) && !A.ice) return list; let l = this._inside(list); if (A.cut || A.ice || A.minster || A.magnet) { /* nobody on foot into deep water, nobody into a hole or on to a slab that has gone, or into the way of flying steel, and into a tank only while it is open */ const P = this.ctx.convoy.get(this.run.car); l = l.filter((n) => (type === 'legger' ? this.m.spawns._afloat(P, n) : !this.m.spawns._wet(P, P.marker(n)))); } if (!l.length && (POOL[type] === 'air' || ((A.cut || A.ice || A.volt || A.minster || A.magnet) && list === A.climb))) l = this._inside(A.drop); /* the pump hall has nothing to climb out of */ const free = l.filter((n) => this._free(n, 8)); return free.length ? free : l; }
  /** Name of the marker where a robot of this kind should arrive: far enough away (extra: metres on top, in the early rounds and for those who are there when the car comes into view), not where the last ones came from. */
  _spot(type, extra = 0, pool = null) {
    const A = ARENAS[this.run.car], P = this.ctx.convoy.get(this.run.car), me = this.m.local(this.run.car, _p), [near, best] = RANGE[type], min = near + extra; let list = (pool ?? POOL[type]) === 'breach' ? this._doors() : A[pool ?? POOL[type] ?? 'ground']; if (roomy(A) || A.ice) list = this._here(list, type); if (!list.length) list = this._here(A.ground, type); let pick = null, bs = 1e9;
    for (const name of list) { const d = P.marker(name).pos.distanceTo(me), s = Math.abs(d - best - extra) * 0.5 + (d < min ? 40 - d : 0) + this.ctx.rng.next() * 7 + (this.recent.includes(name) ? 10 : 0); if (s < bs) { bs = s; pick = name; } } this.recent.push(pick); if (this.recent.length > 3) this.recent.shift(); return pick;
  }

  // ── score
  _kill(type) { const { run } = this; run.kills++; if (this.chain < CHAIN) run.multiplier = Math.min(MAX_MULT, run.multiplier + STEP); this.chain = 0; run.score += Math.round((VALUE[type] ?? 50) * run.multiplier * (run.kind === 'inspection' ? 2 : 1)); }
  _hurt({ amount, info, health }) {
    const { run, ctx, m } = this, p = ctx.player;
    // Falling off costs 25 health, never the run: the player module puts whoever is still alive back on the car.
    if (info?.type === 'fall') { p.health = Math.max(1, (this.before ?? health + amount) - FALL); this.before = null; }
    if (m.now - this.hitAt < 0.8) return; this.hitAt = m.now; run.multiplier = Math.max(1, Math.floor((run.multiplier / 2) / STEP) * STEP);
  }
  _cleared(round, seconds) {
    this.cars++; this.card = this._requisition(round); const { m, run, ctx } = this, twice = run.kind === 'inspection' ? 2 : 1, par = 30 + budget(round, ctx.settings.difficulty) * 1.4, bonus = Math.round(twice * round * 100 * (1 + clamp((1 - seconds / par) * 2, 0, 1))); run.score += bonus;
    ctx.events.emit('shift:clear', { round, score: run.score, bonus }); m.progress.shift.keep(run); /* whoever quits now has still been here */ this._music('explore'); m.aim('Car clear'); if (this.card && !this.called) { this.called = true; m.say('lark_requisition', { delay: 0.3, priority: 'banter' }); } else if (round === 1 || round % 3 === 0) m.say(['lark_shift_clear_2', 'lark_shift_clear_1', 'lark_shift_clear_3'][round === 1 ? 1 : (round / 3) % 2 ? 0 : 2], { delay: 0.3, priority: 'banter' });
  }

  /** Three upgrades (or two and a gun), one goes along. The world stands still meanwhile, so this waits on the promise, not on the clock. */
  *_pick(round) {
    const { m, run, ctx } = this, P = ctx.perks, card = this.card, offers = [...(m._try(() => P?.offer?.(card ? 2 : 3, round), 'perk offer') ?? []).slice(0, card ? 2 : 3), ...(card ? [card] : [])]; this.card = null; if (!offers.length) return; if (card) ctx.events.emit('requisition:offer', { gun: card.gun });
    const ask = { done: false, id: null }, end = () => { ask.done = true; if (this.ask === ask) ctx.game.chosen?.(); }; this.ask = ask; run.picking = true;
    try { Promise.resolve(ctx.ui.choosePerk ? ctx.ui.choosePerk(offers) : offers[0].id).then((id) => { ask.id = id; end(); }, (e) => { console.error('[mission] the choice of upgrades failed', e); end(); }); } catch (e) { console.error('[mission] the choice of upgrades failed', e); end(); }
    try { yield ask; } finally { run.picking = false; if (this.ask === ask) this.ask = null; } const got = offers.find((o) => o.id === ask.id); if (!got) return;
    if (got === card) { m._try(() => ctx.weapons.give?.(card.gun, { equip: true }), 'requisition'); m.owned.add(card.gun); ctx.events.emit('requisition', { gun: card.gun }); } else m._try(() => P.add(ask.id), 'perk');
  }

  /** The neighbouring cars can be reached with a jump, but nothing happens there. */
  *_leash() {
    const { m, run, ctx } = this, p = ctx.player, here = () => m.on(run.car)() || (ARENAS[run.car].lines && !!p.body.platform?.def.bucket) /* riding a bucket over it */ || (ARENAS[run.car].hoists && !!p.body.platform?.def.lift) || (ARENAS[run.car].cut && !!p.body.platform?.def.barge), lost = () => !p.tumbling && p.body.grounded && !here();
    for (;;) { yield lost; const car = run.car, A = ARENAS[car], at = typeof A.start === 'string' ? A.start : [...A.start]; if (p.body.platform) { m.aim(`Get back to the ${A.name}`, [car, at], { kind: 'leap' }); yield* m.until(() => here() || run.car !== car, 7); } else yield 0.3; if (run.car === car) { if (!here() && !p.tumbling) m.put(car, A.start, A.yaw); if (this.fighting) m.aim(`Clear the ${A.name}`); } yield 0.2; }
  }

  update(dt) {
    const { run, m, ctx } = this; if (dt <= 0 || !run.active || ctx.game.state !== 'playing') return; run.time += dt; this.chain += dt; if (!this.fighting) { this.chain = Math.min(this.chain, CHAIN * 0.5); return; }
    if (this.chain > HOLD && run.multiplier > 1) run.multiplier = Math.max(1, run.multiplier - dt * STEP); this._follow(dt);
    if ((this.idle += dt) > GIVE_UP) { this.idle = 0; m.spawns.dismiss(TAG); for (const e of [...(ctx.enemies.alive ?? [])]) if (e.tag === TAG) ctx.enemies.kill(e, { type: 'script' }); }
  }

  /** Walking out of a run: the cars that were cleared are paid for. */
  _leave() { if (!this.run.active || !this.cars) return; const { ctx, run, cars } = this; this.run.active = false; ctx.armoury?.earn?.(pay({ cars, score: run.score, difficulty: ctx.settings.difficulty }), 'left'); }
  /** The player is dead: write it down, pay, and tell everyone. */
  over() {
    const { run, m, ctx, prior } = this; run.active = false; this.fighting = false; const record = run.score > 0 && (!prior || run.round > prior.round || run.score > prior.score); run.best = m.progress.shift.keep(run);
    run.scrip = pay({ cars: this.cars, score: run.score, record, difficulty: ctx.settings.difficulty }); m._try(() => ctx.armoury?.earn?.(run.scrip, 'run'), 'pay');
    ctx.events.emit('run:over', { round: run.round, score: run.score, kills: run.kills, time: run.time, perks: (ctx.perks?.list ?? []).map(({ def, stacks }) => ({ def, stacks })), best: run.best, record, scrip: run.scrip }); m.say(run.round > 5 || record ? 'lark_shift_over_2' : 'lark_shift_over', { delay: 0.8 }); if (run.scrip && !this.paid) { /* once per visit */ this.paid = true; m.say('pa_scrip', { delay: 1.6, wait: 20, priority: 'banter' }); }
  }
}
