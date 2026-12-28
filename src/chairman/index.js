// The Chairman: a chair nine metres high at the head of the company's boardroom with nobody in it, and everything in that room that moves. The last boss, fought on foot with the guns and with the hoists. He never leaves the chair; the room moves.
// This module runs the whole fight and announces it with events. The Chair stands dark whenever the tower is on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js. The room: floor.js, and through `ctx.convoyArt` the hoists, bays, drawers and blinds. Patterns: phase1.js, hands.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/chairman.md.
import { Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, BOX, FLOOR, G1, HOIST } from './arena.js';
import { Floor } from './floor.js';
import { lamps } from './materials.js';
import { HANDS, HOISTS, HOUSINGS, RIG, Rig, jointAt } from './rig.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import * as HD from './hands.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one governor, one housing of a hand, the whole seal. */ export const HP = { governor: 600, housing: 580, seal: 2000 };
const LINE = { 1: 'Apologies for absence', 2: 'Restructuring', 3: 'Any other business' }, BRIEF = { spark_shower: 0.45, steam_jet: 0.8, smoke_column: 4 }, FALLBACK = { usher: 'drudge', registrar: 'bulwark' }, KEYS = ['pen', 'press'], ROOM = 'boardroom';
const _v = new Vector3(), _w = new Vector3(), _p = new Vector3(), UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, 0.3, 1).normalize();

export class Chairman {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.rig = new Rig(ctx); this.floor = new Floor(this); this.script = new Script('chairman'); this.fxs = new Set(); this.sounds = new Set();
    /** True from start() until he is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Names for the HUD: everything there is, and what to shoot now. */ this.parts = [...HOISTS.map((h) => `governor_${h}`), ...HOUSINGS, 'seal']; this.targetParts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.glow = { tool: {}, toolT: {}, gov: {}, hand: {} }; this.kept = null;
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('chairman/chairman')); this.floor.init(); this.bar = P3.makeBar(this);
    // The layout has the Chair as one block. It is a seat with a back: shots have to get at the seal over the seat.
    const c = G.collider('chair'), y0 = c.center.y - c.half.y; c.half.y = 1.55; c.center.y = y0 + 1.55; c.refresh(); this.backCol = G.addCollider({ name: 'chairman_back', kind: 'chair', surface: 'wood', c: [0, y0 + 4.5, -34.9], s: [5.2, 9, 1.4] });
    /** The governors are solid while they stand. */ this.govCol = Object.fromEntries(HOISTS.map((h) => [h, G.addCollider({ name: `chairman_gov_${h}`, kind: 'machinery', surface: 'metal', c: [HOIST[h][0], FLOOR + 0.8, HOIST[h][1]], s: [0.9, 1.6, 0.9], tags: ['dynamic'], enabled: false })])); G.refreshBounds();
    const on = (n, f) => ctx.events.on(n, f), mine = (e) => (e.platform?.id ?? e.platform ?? e.car?.platform?.id ?? e.car?.platform) === ROOM, id = (e) => e.car?.hoist?.id ?? e.car?.hoist; on('lift:land', (e) => mine(e) && this._landed(id(e))); on('lift:stop', (e) => { if (mine(e) && e.stop === 0 && this.phase === 1 && this.active) this.openGovernor(id(e)); });
    on('lift:release', (e) => { if (mine(e) && this.phase === 1 && this.active) for (const h of HOISTS) if (h !== id(e) && this.governors[h].alive) this.lock(h, true); }); /* he learns while the first car is still falling */ on('player:death', () => { if (this.active && !this.dying) this.kept = { governors: this.governors, housings: this.housings, seal: Math.ceil(this.sealLeft * 3 - 1e-6) / 3 }; }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this._targets(); this.reset(); this._stage();
  }
  /** Is the tower on stage? */ get here() { return this.ctx.convoy.train === 5; }
  get hoists() { return this.ctx.convoyArt?.hoists ?? null; }
  /** The art of the hall may bring governors of its own: then ours stay out of sight and only their state is ours. */
  _stage() { this.rig.show(this.here); if (this.here) { this.rig._adopt(); const box = this.arena.G.object3D.getObjectByName('chair'); if (box?.isMesh) box.visible = false; /* the plain box a hall without art draws for him */ this.rig.update(1 / 60); this._where(); } }

  // ── module interface
  /** Sit dark: the way he is until somebody opens the meeting. */
  park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** The lamps light one after another, the bell rings, the hands come down off their rails, the ring finds the player. Returns the seconds this takes; then he waits, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.62 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) {
    const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.awake = this.active = true; this.reached = Math.max(this.reached, phase); const H = this.hoists; if (H?.list?.some((h) => h.platform === ROOM && h.state === 'dead')) H.clear?.(); H?.setActive?.(ROOM, true); this._arm(); if (!seen) this._setup(phase); this._resume(phase); this._wake(!seen); this.ctx.convoyArt?.blinds?.set?.(1, 2.5); this.shut = true; this.ctx.events.emit('chairman:start', {}); this.script.run(this._fight(phase));
  }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); this._setup(3); this.awake = this.dead = true; this.sealLeft = 0; wrecked(this); this.targetParts = []; for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */
  get health() { if (this.dead || !this.governors) return this.dead ? 0 : 1; const share = (o) => { const l = Object.values(o); return l.reduce((s, r) => s + clamp01(r.hp / r.max), 0) / l.length; }; return clamp01((share(this.governors) + share(this.housings) + this.sealLeft) / 3); }

  _wake(now) { const G = this.glow; G.onT = G.lampT = G.otherT = 1; if (now) G.on = 1; this.rig.clockworkT = 1.6; this.rig.head.target = () => this.ctx.player.eyePos; this.solid(true); }
  _clear() {
    const { ctx } = this; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); for (const p of ctx.combat.projectiles) if (p.source === 'chairman') p.alive = false; this.unlockAll(); this.rig.reset(); if (this.floor.halves) this.floor.reset(); if (this.shut) ctx.convoyArt?.blinds?.set?.(0, 0); this.shut = false; if (this.bar) this.bar.visible = false;
    this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; this.targetParts = []; const hp = ctx.difficulty.health, mk = (n) => ({ hp: n * hp, max: n * hp, alive: true, open: 0, free: false }); this.governors = Object.fromEntries(HOISTS.map((h) => [h, mk(HP.governor)])); this.housings = Object.fromEntries(HOUSINGS.map((k) => [k, mk(HP.housing)]));
    this.sealLeft = 1; this.floorLeft = 2; this.open = this.pierced = this.shock = this.idle = false; this.inShaft = null; this.hurtAt = -9; this.temper = this.calm = 0; this.supplyT = 6; this.bumps = new WeakMap(); this.lost = 0; this.voice = null; this.creak = null; this.due = 0; const zero = () => ({ g: 0, h: 0, j: 0 });
    Object.assign(this.glow, { on: 0, onT: 0, dead: 0, lamp: 0, lampT: 0, chase: 0, other: 0, otherT: 0, seal: 0, sealT: 0, tool: { pen: 0, press: 0 }, toolT: { pen: 0, press: 0 }, gov: zero(), hand: Object.fromEntries(HOUSINGS.map((k) => [k, 0])) }); for (const t of Object.values(this.targets ?? {})) { ctx.combat.unregister(t); t.alive = false; } if (this.govCol) this.solid(false); this._materials();
  }
  /** Stop every sound of his own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = this.creak = null; }
  /** The governors stand in the way, or do not. Nobody is shut in one. */
  solid(on) { for (const h of HOISTS) { const c = this.govCol[h], want = on && this.governors[h].alive; if (want && !c.enabled && this.here) this.arena.clearOf(HOIST[h][0], HOIST[h][1], 0.7, FLOOR + 1.6); c.enabled = want; } this.arena.G.refreshBounds(); }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; this.targetParts = []; for (const t of Object.values(this.targets)) t.alive = false; this.arena.clear(); this.unlockAll(); this.ctx.enemies.killAll?.('chairman'); this.ctx.events.emit('chairman:dying', { pos: this.center.clone() }); yield* death(this); this.shut = false;
    this.active = this.dying = false; this.dead = true; this.stagger(false); for (const t of Object.values(this.targets)) this.ctx.combat.unregister(t); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('chairman:dead', {});
  }
  *_enter(T, horn) {
    const { rig, ctx, glow } = this, b = this, { pen, press } = rig.hands; pen.goal.set(-8.2, 8.5, -10); press.goal.set(8.2, 8.5, -10); this.script.run((function* () { yield Math.max(0.05, horn); b.sound('chairman_horn', { node: rig.loc.horn, volume: 1 }); rig.bell.kick(8); glow.lamp = 2.4; rig.recline.kick(0.5); ctx.cameraRig.shake(0.15); })());
    yield T * 0.06; glow.otherT = 1; rig.clockworkT = 1.6; glow.onT = 1; glow.lampT = 1; yield T * 0.3; rig.wings.target = 0.8; for (const h of HOISTS) rig.gov[h].vT = 5; pen.home(); press.home(); b.sound('chairman_servo', { node: rig.loc.nib, volume: 0.8 }); yield T * 0.3; rig.wings.target = 0; rig.head.target = () => ctx.player.eyePos; rig.recline.target = 0.06; yield T * 0.18; b.slap('r'); press.goal.set(3, 3.6, -15); yield 0.5; press.home(); rig.recline.target = 0; for (;;) yield 1;
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { if (phase >= 2) { for (const h of HOISTS) this._loseGovernor(h, true); this.rig.slats.reset(1); } if (phase >= 3) for (const k of HOUSINGS) this._loseHousing(k, true); this.rig.update(1 / 60); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (!k) return; const back = (now, was, lose) => { for (const n in now) if (now[n].alive) { if (!was[n].alive) lose(n); else now[n].hp = now[n].max * clamp01(was[n].hp / was[n].max); } }; if (phase === 1) back(this.governors, k.governors, (h) => this._loseGovernor(h, true)); else if (phase === 2) back(this.housings, k.housings, (n) => this._loseHousing(n, true)); else this.sealLeft = clamp(k.seal, 1 / 3, 1); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; this.ctx.events.emit('chairman:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting him. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */ windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('chairman:attack', { ...extra, name, stage, time, pos: (pos ?? this.center).clone() }); }
  part(name, pos) { this.ctx.events.emit('chairman:part', { name, pos: pos.clone() }); }
  stagger(on) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('chairman:stagger', { on }); }
  /** He brings an armrest down. */ slap(s) { this.rig.armrest[s].kick(-4); this.rig.recline.kick(0.25); }

  // ── the hoists
  entry(h) { return this.hoists?.list?.find((e) => e.platform === ROOM && e.id === h) ?? null; }
  /** Lock a brake plate, or let it go. A locked governor glows and spins fast; a free one is slow and dim. */
  lock(h, on) { if (!!this.locks?.[h] === on) return; (this.locks ??= {})[h] = on; this.hoists?.lock?.(ROOM, h, on); if (this.active) this.ctx.events.emit('chairman:lock', { hoist: h, on, pos: this.arena.world(HOIST[h][0], G1, HOIST[h][1]) }); if (this.governors?.[h].alive) this.rig.gov[h].vT = on ? 13 : 7; }
  unlockAll() { for (const h of HOISTS) if (this.locks?.[h]) this.lock(h, false); }
  /** A car has come down in its pit. */
  _landed(h) {
    if (!this.active || this.dying || !HOISTS.includes(h)) return; const at = this.arena.world(HOIST[h][0], FLOOR + 1, HOIST[h][1]); if (this.phase === 1 && this.governors[h].alive) { this._hurt(`governor_${h}`, this.governors[h].hp, at); this._loseGovernor(h); return; }
    if (this.phase === 2 && this.inShaft?.id === h) { const k = this.inShaft.hand; this.inShaft = null; this._crushed(k); return; } if (this.phase === 3 && h === 'j') this.jolt();
  }
  /** Phase 3: hoist j has come down. Does nothing while the seal is open anyway. */
  jolt() { if (this.phase !== 3 || this.staggered || this.dying) return; this.calm = 0; this.shock = true; }
  /** A car has fallen on a hand in a hoistway: its housings stay open, and have taken a knock. */
  _crushed(k) { const { rig } = this, h = rig.hands[k], s = h.s, at = rig.at(`wrist_${s}`).clone(); h.shake = 3; this.fx('spark_shower', { pos: at, scale: 2 }); this.fx('debris_metal', { pos: at, scale: 2 }); this.boom(at, 'medium', 4); rig.recline.kick(-1.6); rig.sway.kick(h.x < 0 ? 0.8 : -0.8); this.ctx.game.slowmo?.(0.45, 0.35); for (const n of [`wrist_${s}`, `elbow_${s}`]) { const r = this.housings[n]; if (!r.alive) continue; r.free = true; r.open = Infinity; this.ctx.events.emit('chairman:open', { name: n, on: true, time: Infinity, pos: rig.at(n).clone() }); this._housingHit(n, r.max * 0.6, rig.at(n).clone()); } this.script.run(this._reel(2)); }
  *_reel(s) { this.stagger(true); this.glow.lampT = 0.25; yield s; this.glow.lampT = 1; if (!this.open && !this.dying) this.stagger(false); }

  // ── things that can be shot
  governorsLeft() { return HOISTS.filter((h) => this.governors[h].alive).map((h) => `governor_${h}`); } housingsLeft() { return HOUSINGS.filter((k) => this.housings[k].alive); }
  handLeft(k) { const { s } = HANDS[k]; return Math.max(0, this.housings[`wrist_${s}`].hp) + Math.max(0, this.housings[`elbow_${s}`].hp); }
  _opened(name, r, seconds) { const T = seconds / Math.min(1, this.ctx.difficulty.tempo); r.open = T; this.ctx.events.emit('chairman:open', { name, on: true, time: T, pos: this.rig.at(name).clone() }); return T; }
  openGovernor(h, seconds = 3) { const r = this.governors[h]; if (r?.alive && !this.dying) this._opened(`governor_${h}`, r, seconds); }
  /** Both housings of a hand lie open. Returns for how long. */ openHand(k, seconds) { const { s } = HANDS[k]; for (const n of [`wrist_${s}`, `elbow_${s}`]) { const r = this.housings[n]; if (r.alive && !r.free) this._opened(n, r, seconds); } return seconds / Math.min(1, this.ctx.difficulty.tempo); }
  _targets() {
    const n = (k) => this.rig.get(k), rb = (node, c, s, o = {}) => { const a = jointAt(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone: 'armor', mult: 1, surface: 'armor', ...o }; }, core = { zone: 'core', surface: 'robot', enabled: false };
    const T = (this.targets = {}), mk = (id, node, radius, hitboxes, onDamage, aim) => (T[id] = { id: `chairman_${id}`, name: 'The Chairman', type: 'chairman', boss: true, team: 'enemy', alive: false, root: n(node), platform: this.arena.G, radius, hitboxes, onDamage, aimPoint: aim, blastRadius: 1 });
    mk('hull', 'chairman', 90, [rb('chair', [0, 3, -32.6], [5, 3.2, 4.6]), rb('arm_l', [-2.15, 5.1, -32], [0.9, 0.9, 3.4]), rb('arm_r', [2.15, 5.1, -32], [0.9, 0.9, 3.4]), rb('back', [0, 7.6, -34.2], [4.6, 6.4, 0.9]), rb('back', [-1.95, 6.5, -33.3], [0.9, 3, 1]), rb('back', [1.95, 6.5, -33.3], [0.9, 3, 1]), { node: n('head'), type: 'sphere', c: [0, 0, -0.1], r: 1.35, zone: 'armor', mult: 1, surface: 'armor' }, ...['l', 'r'].flatMap((s) => { const x = HANDS[s === 'l' ? 'pen' : 'press'].x; return [rb(`upper_${s}`, [x, 9, 0], [0.6, 6, 0.6]), rb(`fore_${s}`, [x, 3.2, 0], [0.6, 4, 0.6]), rb(`hand_${s}`, [x, -0.9, 0.1], s === 'l' ? [0.9, 1.4, 1] : [1.9, 1.7, 1.9])]; }),
      this.lid = rb('back', [0, 6.4, -32.9], [3.2, 2.9, 0.3], { part: 'lid' })], () => this._spark(), (o) => o.copy(this.center));
    for (const h of HOISTS) { const [x, z] = HOIST[h]; mk(`governor_${h}`, 'chairman', 90, [rb('chairman', [x, FLOOR + 1.08, z], [1.84, 2.16, 1.84], { part: 'glass', surface: 'glass' }), rb('chairman', [x, FLOOR + 1.08, z], [1.78, 2.14, 1.78], { part: 'works', ...core })], (d) => this._governorHit(h, d), (o) => this.rig.at(`governor_${h}`, o)); }
    for (const k of HOUSINGS) { const s = k.slice(-1), x = s === 'l' ? -8.2 : 8.2, wrist = k[0] === 'w', node = `${wrist ? 'f4' : 'fore'}_${s}`, y = wrist ? 0.62 : 5.7, r = wrist ? 0.55 : 0.68; mk(k, node, 9, [rb(node, [x, y, 0], [r * 2, r * 2, r * 2], { part: 'clam' }), { node: n(node), type: 'sphere', c: [0, y - jointAt(node)[1], 0], r: r * 1.02, part: 'coil', ...core, mult: 1 }], (d) => this._housingHit(k, d.hitbox?.part === 'coil' || (d.type === 'explosive' && this.housings[k].open > 0) ? d.amount : 0, d.point), (o) => this.rig.at(k, o)); }
    mk('seal', 'seal', 2.4, [{ node: n('seal'), type: 'sphere', c: [0, 0, 0.35], r: 1.1, mult: 1, ...core }], (d) => this._sealHit(d), (o) => this.rig.at('seal_c', o));
  }
  _arm() { for (const t of Object.values(this.targets)) { t.alive = true; this.ctx.combat.register(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _governorHit(h, d) { const r = this.governors[h]; if (!r.alive || this.phase !== 1 || !(r.open > 0)) return this._spark(); r.hp -= d.amount; this.glow.gov[h] = 2.2; this._hurt(`governor_${h}`, d.amount, d.point); if (r.hp <= 0) this._loseGovernor(h); return { dealt: d.amount, killed: !r.alive }; }
  _housingHit(k, amount, point) { const r = this.housings[k]; if (!r.alive || this.phase !== 2 || !(r.open > 0) || !amount) return this._spark(); r.hp -= amount; this.glow.hand[k] = 2.2; this._hurt(k, amount, point); if (r.hp <= 0) this._loseHousing(k); return { dealt: amount, killed: !r.alive }; }
  _sealHit(d) { if (!this.open || this.phase !== 3) return this._spark(); const least = this.floorLeft / 3; this.sealLeft = Math.max(least, this.sealLeft - d.amount / (HP.seal * this.ctx.difficulty.health)); this.glow.seal = Math.max(this.glow.seal, 3); this._hurt('seal', d.amount, d.point); if (this.sealLeft <= least + 1e-6) { this.sealLeft = least; this.open = false; this.pierced = true; return { dealt: d.amount, killed: least <= 0 }; } return { dealt: d.amount, killed: false }; }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('chairman:hurt', { zone, amount, point: (point ?? this.center).clone() }); }
  /** A governor is gone: its hoist runs on, but not for him. */
  _loseGovernor(h, quiet = false) {
    const r = this.governors[h], { rig } = this, name = `governor_${h}`; if (!r.alive) return; r.alive = false; r.hp = r.open = 0; if (this.targets) this.targets[name].alive = false; this.targetParts = this.targetParts.filter((p) => p !== name); const p = rig.at(name).clone(); rig.smash(h); this.lost++; this.lock(h, false); if (this.govCol) this.govCol[h].enabled = false; if (quiet) return;
    this.fx('governor_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('debris_metal', { pos: p, scale: 2 }); this.loop('smoke_column', { pos: this.arena.world(HOIST[h][0], FLOOR + 0.6, HOIST[h][1]).clone(), scale: 0.45, platform: this.arena.G }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.recline.kick(-0.9); this.part(name, p); this.supply(true); this.temper = 0; if (!this.dying) this.script.run(this._reel(1.6));
  }
  /** A housing is gone. When both of a hand are, it hangs dead from its rail. */
  _loseHousing(k, quiet = false) {
    const r = this.housings[k], { rig } = this, s = k.slice(-1); if (!r.alive) return; r.alive = false; r.hp = r.open = 0; if (this.targets) this.targets[k].alive = false; this.targetParts = this.targetParts.filter((p) => p !== k); const p = rig.at(k).clone(), hand = s === 'l' ? 'pen' : 'press', out = !['wrist', 'elbow'].some((n) => this.housings[`${n}_${s}`].alive), h = rig.hands[hand]; rig.cover[k].target = 1.15; if (out) { h.dead = true; h.own = false; h.limp = 1; h.z = clamp(h.z, -14, 20); } if (quiet) { rig.cover[k].reset(1.15); if (out) { h.z = hand === 'pen' ? -12 : -9; h.p.set(h.x, 3.1, h.z); h.goal.copy(h.p); } return; }
    this.fx('housing_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.8 }); this.loop('smoke_column', { node: rig.loc[k], scale: 0.4 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.recline.kick(-0.9); this.part(k, p); if (out) this.sound('chairman_hands_dead', { node: rig.loc[k], volume: 1 }); this.supply(true); this.temper = 0; if (!this.dying && this.housingsLeft().length) this.script.run(this._reel(1.2));
  }

  // ── the rest of the room
  /** Robots of his own. An usher rides a hoist; anything else comes in at the place farthest from the player. Falls back on the older types while the new ones do not exist. */
  call(type, { hoist = null, marker = null } = {}) {
    const { G } = this.arena, go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'chairman', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } }; if (!marker) { const l = this.arena.player(); let best = -1; for (const m of G.markers.values()) if (/^board_(heavy|heavy_2|[1-8])$/.test(m.name)) { const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z); if (d > best) { best = d; marker = m.name; } } }
    return (hoist ? go(type, { hoist, marker }) : go(type, { marker, intro: 'drop' })) ?? (FALLBACK[type] ? go(FALLBACK[type], { marker }) : null);
  }
  /** An usher, on the car of a hoist that runs: rather one whose governor still stands, where it covers the plate. */
  usher() { const l = HOISTS.filter((h) => this.entry(h)?.state === 'running' && this.entry(h)?.car); if (!l.length) return this.call('usher'); const q = l.filter((h) => this.governors[h].alive), h = this.ctx.rng.pick(q.length ? q : l); return this.call('usher', { hoist: h }); }
  /** A registrar comes up in the car of a hoist that he can spare (its governor is scrap, so the car can go through the pit). Where the hoists bring nobody it walks in. */
  registrar() {
    const h = ['g', 'h'].find((q) => !this.governors[q].alive && this.hoists?.send?.(ROOM, q, { cargo: [{ type: 'registrar', tag: 'chairman' }] })), b = this; this.due = this.script.now + 9; if (!h) { this.due = 0; return this.call('registrar'); }
    this.script.run((function* () { yield 9; b.due = 0; if (b.active && !b.dying && b.count('registrar') < 1) b.call('registrar'); })()); return null;
  }
  count(type) { let n = type !== 'usher' && this.due > this.script.now ? 1 : 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'chairman' && (!type || e.type === type || e.type === FALLBACK[type])) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the hall, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of this.ctx.combat.targets) { if (!t.alive || t.team !== 'enemy' || t.boss || t.platform !== G || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DOWN.clone(), zone: 'body', weapon, team: 'neutral', source: 'chairman', type: 'melee', impulse: 14 }); } }
  /** Ammunition and a repair kit shaken out of the building, near the player. */
  supply(reward = false) { const { arena: A } = this, l = A.player().clone(), P = this.ctx.weapons.pickups; if (!P?.spawn) return; const y = A.riding() ? FLOOR : A.footing(), x = clamp(l.x * 0.9, -20.5, 20.5), z = clamp(l.z + (l.z > 0 ? -2.5 : 2.5), y > BOX - 1 ? -1.4 : -23, y > BOX - 1 ? 7.4 : 34), drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(x + i * 0.9, y + 1.8, z) }); drop('ammo', 0); if (reward) { drop('ammo', 1); if (this.ctx.player.health < 70) drop('health', -1); } }

  // ── effects and sound. The audio module answers chairman:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'chairman', normal: UP.clone() }); }

  // ── every tick
  update(dt) {
    const { rig, glow: G } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.script.update(dt); if (this.active && !this.dying && !this.idle) this._mood(dt); this._parts(dt); rig.update(dt); this._where();
    G.lamp = damp(G.lamp, G.lampT, 5, dt); G.on = G.onT > 0 ? Math.min(1, G.on + dt * 0.75) : Math.max(0, G.on - dt * 1.5); G.other = damp(G.other, G.otherT, 1.5, dt); G.seal = damp(G.seal, G.sealT, 5, dt); for (const k of KEYS) G.tool[k] = damp(G.tool[k], rig.hands[k].dead ? 0 : G.toolT[k], 6, dt); this._materials();
    if (this.awake && !this.dead && !this.dying) { this.voice ??= this.hum('chairman_loop', { node: rig.loc.center, volume: 0.6 }); }
  }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); }
  /** Glasses and housings open and shut. */
  _parts(dt) {
    const g = this.glow, { rig } = this, tick = (r, name) => { if (!(r.open > 0) || r.free) return; r.open -= dt; if (r.open <= 0) { r.open = 0; if (r.alive) this.ctx.events.emit('chairman:open', { name, on: false, time: 0, pos: rig.at(name).clone() }); } };
    for (const h of HOISTS) { const r = this.governors[h], name = `governor_${h}`; tick(r, name); rig.gov[h].glass.target = r.open > 0 ? 1 : 0; g.gov[h] = damp(g.gov[h], !r.alive ? 0 : r.open > 0 ? 1.2 : this.phase === 1 ? (this.locks?.[h] ? 0.9 : 0.3) : this.awake ? 0.25 : 0, 6, dt); const [glass, works] = this.targets[name].hitboxes; works.enabled = r.open > 0; glass.enabled = !works.enabled; }
    for (const k of HOUSINGS) { const r = this.housings[k]; tick(r, k); if (r.alive) rig.cover[k].target = r.open > 0 ? 1 : 0; g.hand[k] = damp(g.hand[k], !r.alive ? 0 : r.open > 0 ? 1.2 : this.phase === 2 ? 0.12 : 0.02, 7, dt); const [clam, coil] = this.targets[k].hitboxes; coil.enabled = r.open > 0; clam.enabled = !coil.enabled; } this.targets.seal.hitboxes[0].enabled = this.open; this.lid.enabled = rig.leaves.x < 0.5;
  }
  /** Left alone he gets impatient: shorter pauses, more canisters, ushers. And he never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 34 && this.temper < 3) { this.calm = 0; this.temper++; this.glow.lamp = 2; this.slap('l'); this.slap('r'); this.tell('rage', 'start', 0); if (this.count() < 2 + this.temper) this.usher(); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() {
    const g = this.glow, t = this.rig.t, L = lamps; L.uClock.value = t; L.uOn.value = g.on; L.uLevel.value = g.lamp * (0.94 + 0.06 * Math.sin(t * 29) * Math.sin(t * 17.3)); L.uDead.value = g.dead || (this.phase === 3 ? (1 - this.sealLeft) * 0.4 : 0); L.uChase.value = g.chase; L.uOther.value = g.other; L.uSeal.value = g.seal; L.uHand.value.set(g.hand.elbow_l, g.hand.wrist_l, g.hand.elbow_r, g.hand.wrist_r); L.uTool.value.set(g.tool.pen, g.tool.press, 0, 0); L.uGov.value.set(g.gov.g, g.gov.h, g.gov.j);
  }

  // ── for tests and tuning
  /** Run one attack on its own: 'drawers', 'bays', 'canisters', 'press', 'pen', 'reach', 'rearrange', 'carpet', 'aisles', 'beam', 'outOfOrder'. Start with sandbox(phase). */
  attack(name, o = {}) { const f = P1[name] ?? HD[name] ?? P2[name] ?? P3[name]; return this.script.run(f(this, o)); }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) { this._clear(); this.awake = this.active = true; this.hoists?.setActive?.(ROOM, true); this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this._wake(true); this.glow.lamp = 1; if (phase === 3) { this.rig.leaves.reset(1); this.glow.sealT = 0.6; this.rig.sealT = 1.6; } this.targetParts = phase === 1 ? this.governorsLeft() : phase === 2 ? this.housingsLeft() : []; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._where(); return this; }
}
export { RIG };
export function create(ctx) { ctx.assets.loadModel('chairman/chairman'); return new Chairman(ctx); }
