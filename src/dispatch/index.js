// Dispatch: the signal tower of the company's marshalling yard, the last boss, fought on foot with the guns and with the points. This module runs the whole fight and announces it with events.
//   The tower always stands in the section `tower`, dark; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js. Patterns: phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/dispatch.md.
import { Group, Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Blaze } from '../boss/blaze.js';
import { Script } from '../boss/script.js';
import { Arena, FLOOR } from './arena.js';
import { Containers, Scrap, Span, Wrecks } from './hazards.js';
import { arcs as arcGlow, lamps, wires } from './materials.js';
import { DOWN, FEEDERS, RELAYS, REST, RIG, Rig, SHUTTERS, jointAt } from './rig.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one relay cabinet, one feeder, the whole core. */ export const HP = { relay: 420, feeder: 700, core: 1500 };
const LINE = { 1: 'All roads', 2: 'Overhead line', 3: 'Last departure' }, BRIEF = { spark_shower: 0.45, steam_jet: 0.8, smoke_column: 4 };
/** Whose wire a wagon in this road's buffer brings down: the first feeder of the list that is still armoured. */ const PULLS = { g: ['r2', 'l2'], h: ['l4', 'l2'], j: ['r4', 'l4'] }, ROADS = ['g', 'h', 'j'];
const _v = new Vector3(), _w = new Vector3(), _s = new Vector3();

export class Dispatch {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.rig = new Rig(ctx); this.script = new Script('dispatch'); this.fxs = new Set(); this.sounds = new Set(); this.boxes = new Containers(this); this.wrecks = new Wrecks(this); /** Two spans of overhead wire: at the rear end of the arena and in front of the tower. */ this.spans = [new Span(this, 'rear', 35.6), new Span(this, 'front', -22.6)];
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Names for the HUD: everything there is, and what to shoot now. */ this.parts = [...RELAYS.map((i) => `relay_${i}`), ...FEEDERS.map((k) => `feeder_${k}`), 'core']; this.targetParts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.focus = new Vector3();
    this.glow = {}; this.rolling = new Map(); /** Wagons whose crash, and whose run, have been dealt with. */ this.taken = new WeakSet(); this.done = new WeakSet();
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('boss/dispatch')); this.wreckage = new Group(); this.wreckage.name = 'dispatch_wreckage'; ctx.scene.add(this.wreckage); this.scrap = new Scrap(this, this.wreckage); this.boxes.init(); this.wrecks.init(); for (const s of this.spans) s.init();
    this.cabinCol = G.addCollider({ name: 'dispatch_cabin', kind: 'machinery', surface: 'armor', c: [0, REST + 2, -30.4], s: [9.8, 4, 9.4], tags: ['dynamic'] });
    /** What sweeps the arena low enough to hit a head, so that robots get out of its way. */ this.load = G.addCollider({ name: 'dispatch_load', kind: 'load', c: [0, 30, 0], s: [1, 0.3, 1], solid: false, tags: ['dynamic'], enabled: false });
    const on = (n, f) => ctx.events.on(n, f), mine = (e) => (e.platform?.id ?? e.platform ?? e.wagon?.platform) === 'tower'; on('wagon:halt', (e) => mine(e) && this._unload(e)); for (const n of ['wagon:gone', 'wagon:crash']) on(n, (e) => { if (!mine(e)) return; if (n === 'wagon:crash' && e.relay) this.onWagon(e); this._carried(e.wagon, n === 'wagon:crash'); });
    on('player:death', () => { if (this.active && this.phase === 2 && !this.dying) this.kept = this.feeders; }); on('run:start', () => (this.kept = null)); on('explosion', (e) => this._blast(e)); on('convoy:train', () => this._stage()); this._targets(); this.reset(); this._stage();
  }
  /** Is the yard on stage? */ get here() { return this.ctx.convoy.train === 3; }
  _stage() { this.rig.show(this.here); this.wreckage.visible = this.here; }

  // ── module interface
  /** Stand dark: the way the tower is until somebody wakes it. */
  park() { this._clear(); this.rig.update(1 / 60); }
  /** The lamps light one after another, the arms go up, it finds the player, and speaks. Returns the seconds this takes; then it waits, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.7 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) {
    const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.awake = this.active = true; this.reached = Math.max(this.reached, phase); this._arm(); if (!seen) { this._setup(phase); this._resume(phase); } this._wake(!seen); this.ctx.events.emit('dispatch:start', {}); this.script.run(this._fight(phase));
  }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); for (const i of RELAYS) this._loseRelay(i, true); for (const k of FEEDERS) this._loseFeeder(k, true); this.awake = true; this.coreLeft = 0; wrecked(this); this.dead = true; this.targetParts = []; for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._colliders(); this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */
  get health() { if (this.dead || !this.relays) return this.dead ? 0 : 1; const share = (o) => { const l = Object.values(o); return l.reduce((s, r) => s + clamp01(r.hp / r.max), 0) / l.length; }; return clamp01((share(this.relays) + share(this.feeders) + this.coreLeft) / 3); }

  _wake(now) { const G = this.glow; G.onT = 1; if (now) G.on = 1; G.lampT = 1; G.roomT = this.phase === 3 ? 1.1 : 0.55; G.other = 1; this.rig.head.target = () => this.ctx.player.eyePos; this.rig.brow.target = 0; }
  _clear() {
    this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); for (const s of this.sounds) s.stop?.(0.1); this.sounds.clear(); this.scrap?.clear(); this.boxes.clear(); if (this.wreckage) this.wrecks.clear(); for (const s of this.spans) s.reset(); this.rig.reset(); this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; this.targetParts = [];
    const hp = this.ctx.difficulty.health, mk = (n) => ({ hp: n * hp, max: n * hp, alive: true, open: 0, free: false, missed: 0 }); this.relays = Object.fromEntries(RELAYS.map((i) => [i, mk(HP.relay)])); this.feeders = Object.fromEntries(FEEDERS.map((k) => [k, mk(HP.feeder)])); this.coreLeft = 1; this.floor = 2; this.open = this.pierced = this.shock = this.idle = false; this.hurtAt = -9; this.temper = 0; this.calm = 0; this.supplyT = 6; this.bumps = new WeakMap(); this.rolling.clear(); this.travel = this.voice = null; this.pts = 0;
    Object.assign(this.glow, { on: 0, onT: 0, dead: 0, lamp: 0, lampT: 0, violet: 0, violetT: 0, chase: 0, other: 0.25, core: 0.02, coreT: 0.02, room: 0.05, roomT: 0.05, feed: { l2: 0, r2: 0, l4: 0, r4: 0 }, feedT: { l2: 0, r2: 0, l4: 0, r4: 0 }, vent: { 1: 0, 2: 0, 3: 0 } });
    for (const t of Object.values(this.targets ?? {})) { this.ctx.combat.unregister(t); t.alive = false; } if (this.load) { this.load.enabled = false; this._colliders(); } this._materials();
  }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() { this.dying = true; this.targetParts = []; for (const t of Object.values(this.targets)) t.alive = false; this.arena.clear(); this.ctx.enemies.killAll?.('dispatch'); this.ctx.events.emit('dispatch:dying', { pos: this.center.clone() }); yield* death(this); this.active = false; this.dying = false; this.dead = true; for (const t of Object.values(this.targets)) this.ctx.combat.unregister(t); for (const s of this.sounds) s.stop?.(1.5); this.sounds.clear(); this.travel = this.voice = null; this.ctx.events.emit('dispatch:dead', {}); }
  *_enter(T, horn) {
    const { rig, ctx, glow } = this, b = this; rig.head.speed = 1.6; yield T * 0.1; glow.other = 1; glow.roomT = 0.55; this.script.run((function* () { yield Math.max(0.05, horn - T * 0.1); b.sound('dispatch_horn', { node: rig.loc.horn, volume: 1 }); b.lampsUp(1.8); b.signal(true); rig.nod.kick(0.12); ctx.cameraRig.shake(0.2); })());
    glow.onT = 1; glow.lampT = 1; b.sound('dispatch_lamps', { node: rig.loc.eyes }); yield T * 0.38; rig.brow.target = 0.45; rig.moodT = -0.4; rig.head.target = () => ctx.player.eyePos; rig.head.speed = 3; yield T * 0.3; rig.brow.target = 0; rig.moodT = 0.7; rig.head.speed = 5; yield T * 0.22; b.signal(false); rig.moodT = 0; for (;;) yield 1;
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { const { rig } = this; if (phase >= 2) for (const i of RELAYS) this._loseRelay(i, true); if (phase >= 3) { for (const k of FEEDERS) this._loseFeeder(k, true); this.craneOut(true); rig.lower(DOWN); } rig.update(1 / 60); this._colliders(); }
  /** Phase 2 again after the player has died in it: feeders that were broken stay broken, the others keep half of the damage. */
  _resume(phase) { const k = this.kept; this.kept = null; if (phase !== 2 || !k) return; for (const f of FEEDERS) if (!k[f].alive) this._loseFeeder(f, true); else this.feeders[f].hp = (this.feeders[f].max * (1 + clamp01(k[f].hp / k[f].max))) / 2; }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = 0; this.calm = 0; this.ctx.events.emit('dispatch:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */
  gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */
  windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('dispatch:attack', { ...extra, name, stage, time, pos: (pos ?? this.center).clone() }); }
  part(name, pos) { this.ctx.events.emit('dispatch:part', { name, pos: pos.clone() }); }
  stagger(on) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('dispatch:stagger', { on }); }

  // ── its face: lamps, brows, roof signals
  lampsUp(k = 1.4) { this.glow.lamp = Math.max(this.glow.lamp, k); }
  /** Its electricity runs through the lamp ring. */ violet(k) { this.glow.violetT = k; }
  anger(k) { this.rig.moodT = k; }
  /** The two signals on the roof clear a train. */ signal(on) { this.rig.sema.l.target = this.rig.sema.r.target = on ? 1 : 0; }

  // ── the yard: roads, points, wagons
  /** Send a wagon. The yard refuses while the road or its pool is taken: then nothing happens. A yard without wagons (the stub) never sends any: there the road counts as used all the same, so that the fight does not wait for one. */
  send(road, o) { const W = this.ctx.convoyArt?.wagons, w = W?.send?.('tower', road, { kind: o.kind, speed: o.speed, warn: o.warn, ...(o.cargo ? { cargo: { at: this.ctx.rng.range(15, 24), hold: 3.6 } } : {}) }) ?? null; if (!w && W?.list?.length) return null; const key = w ?? { ghost: true }; this.rolling.set(key, { road, cargo: o.cargo, t: w ? 24 : (o.warn ?? 1.6) + 44 / (o.speed ?? 9) }); return w; }
  busy(road) { for (const r of this.rolling.values()) if (r.road === road) return true; return false; }
  points(road, state) { return this.ctx.convoyArt?.points?.set?.('tower', `p${road}`, state, 'enemy'); }
  _road(w) { const t = w?.track?.id ?? w?.track; return this.rolling.get(w)?.road ?? (typeof t === 'string' && ROADS.includes(t[0]) ? t[0] : null); }
  /** A road has done its work: its relay runs hot and has to breathe, and the points go back. */
  _carried(w, crashed) {
    if (this.done.has(w)) return; this.done.add(w); const road = this._road(w); this.rolling.delete(w); if (!road || !this.active || this.dying) return; if (this.phase === 1 && !crashed) this.openRelay(ROADS.indexOf(road) + 1);
    if (!this.idle) this._back(road, crashed ? 1.2 : 2.2);
  }
  /** Put the points of a road back, as soon as they can be thrown. */
  _back(road, wait) {
    const b = this; this.script.run((function* () { yield wait; for (let i = 0; i < 12 && b.active && !b.dying && !b.busy(road) && b.ctx.convoyArt?.points?.state?.('tower', `p${road}`) === 1; i++) { if (b.points(road, 0) !== false) return; /* refused while a wagon is near the blades */ yield 0.5; } })());
  }
  /** A box wagon has stopped and opened its doors. */
  _unload({ wagon, local: doors = [] }) { const c = this.rolling.get(wagon)?.cargo; if (!c || !this.active || this.dying) return; c.forEach((type, i) => { const pos = doors[i % Math.max(1, doors.length)]; /* in the frame of the section */ if (!pos) return; try { this.ctx.enemies.spawn(type, { platform: 'tower', pos: pos.clone().add(new Vector3((i >> 1) * 1.1, 0, 0)), tag: 'dispatch', intro: 'stand', delay: 0.5 + i * 0.35 }); } catch { /* not in the game yet */ } }); }
  /** The hazards of the yard call this when a wagon has gone into the buffer in front of a relay cabinet. */
  onWagon({ relay, wagon, pos } = {}) {
    if (!this.active || this.dying) return false; if (wagon && typeof wagon === 'object') { if (this.taken.has(wagon)) return false; this.taken.add(wagon); } const i = +String(relay ?? '').slice(-1), road = ROADS[i - 1]; if (!road) return false;
    if (this.phase === 1) { if (!this.relays[i].alive) return false; this._hurt(`relay_${i}`, this.relays[i].hp, pos); this._loseRelay(i); return true; }
    if (this.phase === 2) { const k = PULLS[road].find((q) => this.feeders[q].alive && !this.feeders[q].free); if (!k) return false; this._pull(k); return true; }
    if (this.phase === 3 && road === 'j') { this.jolt(); return true; } return false;
  }
  /** Phase 3: something heavy has hit the tower. Does nothing while the core is open anyway. */
  jolt() { if (this.phase !== 3 || this.staggered || this.dying) return; this.calm = 0; this.shock = true; }
  _blast(e) { if (!this.active || this.phase !== 3 || this.dying || e.source === 'dispatch' || (e.kind !== 'large' && e.kind !== 'tank')) return; const l = this.arena.G.toLocal(e.pos, _s); if (Math.hypot(l.x, l.z + 27.5) < 14) this.jolt(); }
  /** Where current comes from for a strike at x, z: the nearer contact wire, or the lamp ring near the tower. */
  source(x, z) { return this.phase === 3 && z < 0 ? this.rig.at('eyes').clone() : this.arena.world(x < 0 ? -17.5 : 17.5, 8.6, clamp(z, -30, 31)); }
  feedPoint(k, s) { return k ? this.rig.at(`feedtop_${k}`).clone() : this.arena.world(s * 17.5, 8.6, 0); }
  /** Is there nothing solid between a point and the player? */
  sees(from) { const p = this.ctx.player, phys = this.ctx.physics; if (phys.clearLine(from, p.eyePos)) return true; _w.copy(p.body.pos); _w.y += p.body.height * 0.55; return phys.clearLine(from, _w); }

  // ── things that can be shot
  relaysLeft() { return RELAYS.filter((i) => this.relays[i].alive).map((i) => `relay_${i}`); } feedersLeft() { return FEEDERS.filter((k) => this.feeders[k].alive).map((k) => `feeder_${k}`); }
  /** The feeder that drives the next span: the one that has been hurt most, so that nothing is wasted, then the one nearest to the player; those still armoured first. One that lay open and was left alone goes to the back of the queue: perhaps it cannot be seen from there. */
  nextFeeder() { const l = FEEDERS.filter((k) => this.feeders[k].alive), shut = l.filter((k) => !this.feeders[k].free); const q = shut.length ? shut : l; const p = this.ctx.player.eyePos, far = (k) => this.feeders[k].missed * 1e4 + this.feeders[k].hp + this.rig.at(`feed_${k}`, _v).distanceTo(p); return q.length ? q.map((k) => [k, far(k)]).sort((a, b) => a[1] - b[1])[0][0] : null; }
  openRelay(i, seconds = 3 / Math.min(1, this.ctx.difficulty.tempo)) { const r = this.relays[i]; if (!r.alive || this.dying) return; r.open = seconds; r.missed++; this.ctx.events.emit('dispatch:vent', { name: `relay_${i}`, on: true, time: seconds, pos: this.rig.at(`relay_${i}`).clone() }); }
  openFeeder(k, seconds = 4) { const r = this.feeders[k]; if (!r.alive || r.free || this.dying) return; r.open = seconds / Math.min(1, this.ctx.difficulty.tempo); r.missed++; this.ctx.events.emit('dispatch:vent', { name: `feeder_${k}`, on: true, time: r.open, pos: this.rig.at(`feed_${k}`).clone() }); }
  /** A wagon has pulled this feeder's wire down: its armour stays open, and it has taken a knock. */
  _pull(k) { const r = this.feeders[k], p = this.rig.at(`feed_${k}`).clone(); r.free = true; r.open = 1e9; this.rig.dropWire(k); this.fx('wire_fall', { from: this.rig.at(`feedtop_${k}`).clone(), to: this.arena.world(p.x < 0 ? -16 : 16, 0.1, this.arena.G.toLocal(p, _s).z + 2.6), pos: p }); this.fx('spark_shower', { pos: p, scale: 1.8 }); this.ctx.events.emit('dispatch:wire', { name: `feeder_${k}`, pos: p }); this.ctx.events.emit('dispatch:vent', { name: `feeder_${k}`, on: true, time: Infinity, pos: p }); this.rig.lean.kick(0.15); this._feederHit(k, r.max * 0.5, p); }
  _targets() {
    const n = (k) => this.rig.get(k), rb = (node, c, s, o = {}) => { const a = jointAt(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone: 'armor', mult: 1, surface: 'armor', ...o }; };
    const T = (this.targets = {}), mk = (id, node, radius, hitboxes, onDamage, aim) => (T[id] = { id: `dispatch_${id}`, name: 'Dispatch', type: 'dispatch', boss: true, team: 'enemy', alive: false, root: n(node), platform: this.arena.G, radius, hitboxes, onDamage, aimPoint: aim, blastRadius: 1 });
    mk('hull', 'dispatch', 60, [rb('cabin', [0, 15.1, -30.4], [9.9, 4, 9.5]), rb('cabin', [0, 18, -30.4], [6.5, 1.6, 6]), rb('cabin', [0, 13.42, -24.4], [4.8, 0.5, 2.8]), rb('bridge', [0, 12.05, -1.72], [36, 1.2, 0.5]), rb('bridge', [0, 12.05, 1.72], [36, 1.2, 0.5]), rb('trolley', [0, 13.4, 0], [3, 1.2, 3.8]), rb('grab', [0, 9.5, 0], [3, 0.7, 2]), { node: n('head'), type: 'sphere', c: [0, 0, -0.25], r: 1.45, zone: 'armor', mult: 1, surface: 'armor' }], () => this._spark(), (o) => o.copy(this.center));
    for (const i of RELAYS) { const [x, y, z] = jointAt(`vent_${i}`), q = i === 2 ? 1 : -1; mk(`relay_${i}`, `vent_${i}`, 2, [rb(`vent_${i}`, [x + q * 0.1, y, z], [0.3, 1.0, 2.5], { zone: 'core', surface: 'robot', part: 'vent' })], (d) => this._relayHit(i, d), (o) => this.rig.at(`relay_${i}`, o)); }
    for (const k of FEEDERS) { const [x, y, z] = jointAt(`feeder_${k}`), q = k[0] === 'l' ? 1 : -1; mk(`feeder_${k}`, `feeder_${k}`, 2, [rb(`feeder_${k}`, [x + q * 0.75, y - 0.1, z], [1.25, 1.7, 1.25], { part: 'clam' }), rb(`feeder_${k}`, [x + q * 0.75, y - 0.1, z], [0.95, 1.5, 0.95], { zone: 'core', surface: 'robot', part: 'coil', enabled: false })], (d) => this._feederHit(k, d.hitbox?.part === 'coil' || (d.type === 'explosive' && this.feeders[k].open > 0) ? d.amount : 0, d.point), (o) => this.rig.at(`feed_${k}`, o)); }
    mk('core', 'core', 1.6, [{ node: n('core'), type: 'sphere', c: [0, 0, 0.2], r: 0.85, zone: 'core', mult: 1, surface: 'robot', enabled: false }], (d) => this._coreHit(d), (o) => this.rig.at('core_c', o));
  }
  _arm() { for (const t of Object.values(this.targets)) { t.alive = true; this.ctx.combat.register(t); } for (const i of RELAYS) this.targets[`relay_${i}`].alive = this.relays[i].alive; for (const k of FEEDERS) this.targets[`feeder_${k}`].alive = this.feeders[k].alive; }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _relayHit(i, d) { const r = this.relays[i]; if (!r.alive || this.phase !== 1 || !(r.open > 0)) return this._spark(); r.hp -= d.amount; r.missed = 0; this.glow.vent[i] = 2; this._hurt(`relay_${i}`, d.amount, d.point); if (r.hp <= 0) this._loseRelay(i); return { dealt: d.amount, killed: !r.alive }; }
  _feederHit(k, amount, point) { const r = this.feeders[k]; if (!r.alive || this.phase !== 2 || !(r.open > 0) || !amount) return this._spark(); r.hp -= amount; r.missed = 0; this.glow.feed[k] = 2; this._hurt(`feeder_${k}`, amount, point); if (r.hp <= 0) this._loseFeeder(k); return { dealt: amount, killed: !r.alive }; }
  _coreHit(d) {
    if (!this.open || this.phase !== 3) return this._spark(); const least = this.floor / 3, a = d.amount / (HP.core * this.ctx.difficulty.health); this.coreLeft = Math.max(least, this.coreLeft - a); this.glow.core = Math.max(this.glow.core, 3); this._hurt('core', d.amount, d.point); if (this.coreLeft <= least + 1e-6) { this.coreLeft = least; this.open = false; this.pierced = true; return { dealt: d.amount, killed: least <= 0 }; } return { dealt: d.amount, killed: false };
  }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('dispatch:hurt', { zone, amount, point: (point ?? this.center).clone() }); }
  /** A relay cabinet is gone, and with it the current of its shutter: that one hangs loose from now on. */
  _loseRelay(i, quiet = false) {
    const r = this.relays[i], { rig } = this; if (!r.alive) return; r.alive = false; r.hp = 0; r.open = 0; if (this.targets) this.targets[`relay_${i}`].alive = false; this.targetParts = this.targetParts.filter((p) => p !== `relay_${i}`); const p = rig.at(`relay_${i}`).clone(); rig.get(`vent_${i}`).scale.setScalar(1e-3); this.wrecks.set(i, true); if (quiet) { rig.slack[i].reset(1); return; } rig.slack[i].target = 1; rig.slack[i].kick(3);
    this.fx('relay_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('debris_metal', { pos: p, scale: 2 }); const c = this.arena.G.collider(`relay_${i}`).center; this.loop('smoke_column', { pos: this.arena.G.toWorld(_v.copy(c)).clone(), scale: 0.6, platform: this.arena.G }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); const at = rig.at(`shut_${i}`).clone(); this.fx('spark_shower', { pos: at, scale: 1.6 }); rig.lean.kick(i === 1 ? 0.2 : -0.2); this.part(`relay_${i}`, p); this.supply(true); this.temper = 0; if (!this.dying) this.script.run(this._reel(1.4)); if (!this.idle) for (const q of ROADS) this._back(q, 1);
  }
  _loseFeeder(k, quiet = false) {
    const r = this.feeders[k], { rig } = this; if (!r.alive) return; r.alive = false; r.hp = 0; r.open = 0; if (this.targets) this.targets[`feeder_${k}`].alive = false; this.targetParts = this.targetParts.filter((p) => p !== `feeder_${k}`); this.glow.feedT[k] = 0; const p = rig.at(`feed_${k}`).clone(); rig.dropWire(k, quiet); rig.clam[k].target = 1; if (quiet) { rig.clam[k].reset(1); return; }
    this.fx('feeder_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.8 }); this.loop('smoke_column', { node: rig.loc[`feedtop_${k}`], scale: 0.5 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); this.part(`feeder_${k}`, p); this.supply(true); this.temper = 0; if (!this.dying && this.feedersLeft().length) this.script.run(this._reel(1.2));
  }
  *_reel(s) { this.stagger(true); this.glow.lampT = 0.25; this.rig.moodT = -1; this.rig.brow.target = 0.25; yield s; this.glow.lampT = 1; this.rig.moodT = 0; if (!this.open && !this.dying) { this.rig.brow.target = 0; this.stagger(false); } }
  /** A shutter comes off its hangers. */
  tearShutter(i, quiet = false) { const { rig } = this, name = `shut_${i}`; if (rig.isDetached(name)) return; const o = rig.detach(name, this.wreckage); if (quiet) { o.scale.setScalar(1e-3); return; } const p = o.getWorldPosition(new Vector3()); this.scrap.add(o, { vel: i === 4 || i === 5 ? new Vector3(i === 4 ? -5 : 5, 2, 1) : new Vector3((i - 2) * 5 + (i === 2 ? 1.5 : 0), 4, 6.5), spin: 2.6, r: 0.16, face: i > 3 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), axis: new Vector3(1, 0.2, i - 2) }); this.fx('spark_shower', { pos: p, scale: 1.8 }); this.fx('debris_metal', { pos: p, scale: 1.6 }); this.ctx.cameraRig.shake(0.2, { pos: p, radius: 60 }); rig.nod.kick(0.2); if (i <= 3) this.part(`shutter_${i}`, p); }
  /** The crane is dead: one end off the rail, claws open. */
  craneOut(quiet = false) { const { rig } = this; for (const s of this.spans) { s.on = false; s.cut = true; } /* no current: the spans are down for good */ rig.craneSag.target = 1; rig.claws.target = 0.8; rig.grab.rate = 2; rig.grab.goal = 1.2; if (quiet) { rig.place(10, -8); rig.craneSag.reset(1); rig.claws.reset(0.8); rig.grab.d = 1.2; } else this.loop('smoke_column', { node: rig.loc.trolley_c, scale: 0.7 }); }

  // ── the rest of the arena
  /** Robots of its own. Returns null when that kind does not exist (yet). away: at the wall marker farthest from the player. */
  call(type, { marker, away = false } = {}) { const { G } = this.arena; if (away) { const l = this.arena.player(); let best = -1; for (const m of G.markers.values()) { const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z); if (/^twr_wall_/.test(m.name) && d > best) { best = d; marker = m.name; } } } if (!G.markers.has(marker)) return null; let e = null; const warn = console.warn; try { console.warn = () => {}; e = this.ctx.enemies.spawn(type, { platform: G.id, marker, tag: 'dispatch' }); } catch { e = null; } finally { console.warn = warn; } return e ?? null; }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (type ? e.type === type && e.tag === 'dispatch' : e.platform === 'tower' || e.platform === this.arena.G || e.tag === 'dispatch') n++; return n; }
  /** Anything of the enemy's that is in the way. test gets {x, z, h (top of it above the floor)}. */
  crush(test, amount, weapon) {
    const { G } = this.arena, now = this.script.now; for (const t of this.ctx.combat.targets) { if (!t.alive || t.team !== 'enemy' || t.boss || t.platform !== G || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); const p = _w.clone(); G.toLocal(p, p); p.h = p.y - FLOOR + 0.4; if (!test(p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(0, 0.3, 1).normalize(), zone: 'body', weapon, team: 'neutral', source: 'dispatch', type: 'melee', impulse: 14 }); }
  }
  /** Ammunition and a repair kit shaken out of the wreckage, near the player and on clear floor. */
  supply(reward = false) { const { arena: A } = this, l = A.player().clone(), P = this.ctx.weapons.pickups; if (!P?.spawn) return; const f = A.free(clamp(l.x * 0.8, -15, 15), clamp(l.z + (l.z > 0 ? -3 : 3), -20, 34), 1.4, 0.5), drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(f.x + i * 0.9, 2.4, f.z) }); drop('ammo', 0); if (reward) { drop('ammo', 1); if (this.ctx.player.health < 70) drop('health', -1); } }
  _colliders() {
    const c = this.cabinCol, { rig, load: L } = this; c.center.y = REST + 2 - rig.cabin.d; c.refresh(); const S = this.spans.find((s) => s.on && s.h < 3), low = rig.grab.d > 4 && rig.claws.target > 0.5 && Math.abs(rig.crane.v) > 1; L.enabled = this.active && (!!S || low); if (S) { L.center.set(0, FLOOR + S.h, S.z); L.half.set(19, 0.1, 0.5); } else if (low) { rig.here('grab_tip', _v); L.center.set(_v.x, _v.y, _v.z); L.half.set(1.6, 0.2, 1); } if (L.enabled) L.refresh(); this.arena.G.refreshBounds();
  }

  // ── effects and sound. The audio module answers dispatch:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */
  loop(name, o) { const h = name === 'fire' && o.node ? new Blaze(this.ctx, o.node, o) : this.ctx.fx.spawn(name, o); this.fxs.add(h); return h; }
  /** Fire at a locator of the cabin. */
  burn(loc, scale) { const n = this.rig.loc[loc]; n.updateWorldMatrix(true, false); const pos = this.rig.at(loc).clone(); this.loop('fire', { node: n, pos, scale }); this.loop('smoke_column', { node: n, pos: pos.clone(), scale: scale * 0.6 }); }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */
  boom(pos, kind = 'medium', radius = { small: 2.5, medium: 5, large: 8 }[kind]) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'dispatch', normal: new Vector3(0, 1, 0) }); }

  // ── every tick
  update(dt) {
    const { rig, ctx, glow } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.scrap.update(dt); this.script.update(dt);
    if (this.active && !this.dying) { for (const [w, r] of [...this.rolling]) if ((r.t -= dt) <= 0) this._carried(w, false); if (!this.idle) this._mood(dt); }
    rig.update(dt); for (const h of this.fxs) h.update?.(dt); for (const s of this.spans) s.update(dt); this.boxes.update(dt); this._colliders(); rig.at('center', this.center); rig.at('eyes', this.eyes); this.focus.copy(this.center); this._parts(dt);
    glow.lamp = damp(glow.lamp, glow.lampT, 5, dt); glow.on = glow.onT > 0 ? Math.min(1, glow.on + dt * 0.75) : Math.max(0, glow.on - dt * 1.5); glow.violet = damp(glow.violet, glow.violetT, 7, dt); glow.core = damp(glow.core, glow.coreT, 5, dt); glow.room = damp(glow.room, glow.roomT, 2, dt); this._materials();
    if (this.awake && !this.dead) { const v = Math.abs(rig.crane.v) + Math.abs(rig.trolley.v), near = clamp01(1 - this.center.distanceTo(ctx.camera.position) / 40); if (this.active) ctx.cameraRig.setRumble((0.03 + 0.12 * Math.abs(rig.cabin.v)) * near); this.travel ??= this.hum('dispatch_crane_loop', { node: rig.loc.trolley_c, volume: 0 }); this.travel.set?.({ volume: rig.craneSag.target ? 0 : clamp01(v / 8), rate: 0.75 + v * 0.03 }); this.voice ??= this.hum('dispatch_loop', { node: rig.loc.center, volume: 0.6 }); }
  }
  /** Vents and clams open and shut. */
  _parts(dt) {
    const g = this.glow, { rig } = this, shut = (name, loc) => this.ctx.events.emit('dispatch:vent', { name, on: false, time: 0, pos: rig.at(loc).clone() }); for (const i of RELAYS) { const r = this.relays[i], was = r.open > 0; if (was) { r.open -= dt; if (r.open <= 0 && r.alive) shut(`relay_${i}`, `relay_${i}`); } rig.flap[i].target = r.open > 0 ? 1 : 0; g.vent[i] = damp(g.vent[i], r.alive && r.open > 0 ? 1.1 : r.alive && this.phase === 1 ? 0.08 : 0, 7, dt); const h = this.targets[`relay_${i}`].hitboxes[0]; h.enabled = r.open > 0; }
    for (const k of FEEDERS) { const r = this.feeders[k], was = r.open > 0; if (was && !r.free) { r.open -= dt; if (r.open <= 0 && r.alive) shut(`feeder_${k}`, `feed_${k}`); } if (r.alive) rig.clam[k].target = r.open > 0 ? 1 : 0; g.feed[k] = damp(g.feed[k], !r.alive ? 0 : r.open > 0 ? 1.1 : this.phase === 2 ? Math.max(0.12, g.feedT[k]) : 0.02, 7, dt); const [clam, coil] = this.targets[`feeder_${k}`].hitboxes; coil.enabled = r.open > 0; clam.enabled = !coil.enabled; } this.targets.core.hitboxes[0].enabled = this.open;
  }
  /** Left alone it gets impatient: shorter pauses, extra attacks, wasps. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 34 && this.temper < 3) { this.calm = 0; this.temper++; this.lampsUp(2); this.tell('rage', 'start', 0); for (let i = this.count('wasp'); i < Math.min(2, this.temper); i++) this.call('wasp', { marker: i ? 'twr_air_1' : 'twr_air_2' }); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() {
    const g = this.glow, t = this.rig.t; lamps.uClock.value = t; lamps.uOn.value = g.on; lamps.uLevel.value = g.lamp * (0.94 + 0.06 * Math.sin(t * 29) * Math.sin(t * 17.3)); lamps.uDead.value = g.dead || (this.phase === 3 ? (1 - this.coreLeft) * 0.4 : 0); lamps.uViolet.value = g.violet; lamps.uChase.value = g.chase; lamps.uOther.value = g.other;
    arcGlow.uCore.value = g.core; arcGlow.uRoom.value = g.room; arcGlow.uFeed.value.set(g.feed.l2, g.feed.r2, g.feed.l4, g.feed.r4); arcGlow.uVent.value.set(g.vent[1], g.vent[2], g.vent[3]); for (const s of this.spans) wires[s.name].uLive.value = s.live;
  }

  // ── for tests and tuning
  /** Run one attack on its own: 'wagons', 'container', 'arcs', 'wire', 'grab', 'beam', 'overheat'. Start with sandbox(phase). */
  attack(name, o = {}) { const f = P1[name] ?? P2[name] ?? P3[name]; return this.script.run(f(this, o)); }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) { this._clear(); this.awake = this.active = true; this._setup(phase); this.phase = phase; this._arm(); this.idle = true; this._wake(true); this.glow.lamp = 1; if (phase === 3) for (const i of [1, 2, 3]) this.tearShutter(i, true); this.targetParts = phase === 1 ? this.relaysLeft() : phase === 2 ? this.feedersLeft() : []; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._colliders(); this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); return this; }
}
export { RIG, SHUTTERS };
export function create(ctx) { ctx.assets.loadModel('boss/dispatch'); return new Dispatch(ctx); }
