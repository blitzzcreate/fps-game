// Number One: the first machine the company ever owned, and the whole front wall of the working face. A shearer on its rail behind a steel cowl, a row of chocks that hold the roof, two booms, three carbide lamps. It never leaves the face; it works the room.
// This module runs the fight and announces it with events. It stands there whenever the pit is on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back. It is fought on foot with the guns, with the roof and with the lamp.
// Body: rig.js, lamps.js. The room: through `ctx.convoyArt` the props, belts and lights. Patterns: phase1.js, booms.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/numberone.md.
import { Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, FLOOR, FRONT, G1, PUMP } from './arena.js';
import { LAMP_HP, Lamps } from './lamps.js';
import { lamps, room } from './materials.js';
import { HOUSINGS, PUMPS, RIG, Rig, SIDES, jointAt } from './rig.js';
import * as P1 from './phase1.js';
import * as BM from './booms.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one pump, one housing of a boom, the whole drum. */ export const HP = { pump: 520, housing: 700, drum: 1800 };
const LINE = { 1: 'Standing order', 2: 'Robbing', 3: 'Last shift' }, BRIEF = { spark_shower: 0.45, drum_sparks: 0.5, smoke_column: 4 }, FALLBACK = { shotfirer: 'skitter', hewer: 'bulwark' }, ROOM = 'face', BAYS = ['p1', 'p2', 'p3', 'k'];
const _v = new Vector3(), _w = new Vector3(), _p = new Vector3(), UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, 0.3, 1).normalize();
const idOf = (e) => e?.platform?.id ?? e?.platform;

export class NumberOne {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.rig = new Rig(ctx); this.lamps = new Lamps(this); this.script = new Script('numberone'); this.fxs = new Set(); this.sounds = new Set(); this.stones = [];
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Names for the HUD: everything there is, and what to shoot now. */ this.parts = [...PUMPS, ...HOUSINGS, 'drum']; this.targetParts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.glow = {}; this.kept = null; this.touched = false;
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('numberone/numberone')); this.stones = P1.makeStones(this);
    this.cowlCol = G.collider('cowl'); this.drumCol = G.collider('shearer'); this.pumpCol = Object.fromEntries(PUMPS.map((k) => [k, G.collider(k)]));
    // The shearer is one block in the layout. Shots have to get at the drum in front of it, so it only fills the carriage.
    const c = this.drumCol; c.center.z = -29.85; c.half.z = 0.75; c.refresh(); G.refreshBounds();
    const on = (n, f) => ctx.events.on(n, f), mine = (e) => idOf(e) === ROOM; on('roof:warn', (e) => mine(e) && this._going(e.bay)); on('roof:fall', (e) => mine(e) && this._fallen(e.bay)); on('belt:set', (e) => { if (mine(e) && e.id === 'd' && e.by === 'player') this.reversed = this.script.now; });
    on('player:death', () => { if (this.active && !this.dying) this.kept = { pumps: this.pumps, housings: this.housings, drum: Math.ceil(this.drumLeft * 3 - 1e-6) / 3, lamps: this.lamps.list.map((l) => l.alive) }; }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this._targets(); this.reset(); this._stage();
  }
  /** Is the pit on stage? */ get here() { return this.ctx.convoy.train === 6; }
  get props() { return this.ctx.convoyArt?.props ?? null; } get belts() { return this.ctx.convoyArt?.belts ?? null; } get lights() { return this.ctx.convoyArt?.lights ?? null; }
  _stage() { const { here } = this; this.rig.show(here); if (!here) return; for (const n of ['cowl', 'shearer', ...PUMPS, ...Array.from({ length: 17 }, (_, i) => `chock_${i + 1}`)]) { const o = this.arena.G.object3D.getObjectByName(n); if (o?.isMesh) o.visible = false; /* the plain boxes a district without art draws for it */ } this.rig.update(1 / 60); this._where(); }

  // ── module interface
  /** Stand idle: the shearer goes up and down behind the cowl, and nobody is looked at. */
  park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** Its lamps light one after another, the chocks step, the booms unfold, three strokes of the bell, and the lamps find the player. Returns the seconds this takes; then it waits, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.62 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) {
    const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.awake = this.active = this.touched = true; this.reached = Math.max(this.reached, phase); this._arm(); this.belts?.setActive?.(ROOM, true); for (const n of BAYS) this.props?.lock?.(ROOM, n, true);
    if (!seen) this._setup(phase); this.raise(this.fallen(), true); this._resume(phase); this._wake(); this.ctx.events.emit('numberone:start', {}); this.script.run(this._fight(phase));
  }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); this.touched = true; this._setup(3); this.awake = this.dead = true; this.drumLeft = 0; this.uncowl(true); wrecked(this); this.belts?.setActive?.(ROOM, false); this.targetParts = []; for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */
  get health() { if (this.dead || !this.pumps) return this.dead ? 0 : 1; const share = (o) => { const l = Object.values(o); return l.reduce((s, r) => s + clamp01(r.hp / r.max), 0) / l.length; }; return clamp01((share(this.pumps) + share(this.housings) + this.drumLeft) / 3); }

  _wake() { this.glow.smallT = 1; this.lamps.all(1); this.lamps.last.copy(this.arena.player()); }
  _clear() {
    const { ctx, rig } = this; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); for (const p of ctx.combat.projectiles) if (p.source === 'numberone') p.alive = false; if (this.stones.length) P1.sweepStones(this, true);
    // What it had changed in the room goes back as well.
    if (this.touched) { const b = this.belts?.get?.(ROOM, 'd'); if (b && this.beltWas) b.speed = this.beltWas; if (this.here) { this.unlockAll(); this.belts?.setActive?.(ROOM, false); this.lights?.set?.(ROOM, true, 0); } } this.touched = false; this.beltWas = 0;
    rig.reset(); this.lamps.reset(); this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; this.targetParts = []; const hp = ctx.difficulty.health, mk = (n) => ({ hp: n * hp, max: n * hp, alive: true, open: 0, free: false }); this.pumps = Object.fromEntries(PUMPS.map((k) => [k, mk(HP.pump)])); this.housings = Object.fromEntries(HOUSINGS.map((k) => [k, mk(HP.housing)]));
    this.drumLeft = 1; this.floorLeft = 2; this.open = this.pierced = this.shock = this.idle = this.kingFree = false; this.stuck = { l: null, r: null }; this.locks = {}; this.lastBoom = 'r'; this.hurtAt = -9; this.reversed = -99; this.temper = this.calm = 0; this.supplyT = 6; this.bumps = new WeakMap(); this.lost = 0; this.voice = this.cutter = null; Object.assign(this.glow, { small: 0.3, smallT: 0.3, drum: 0, drumT: 0, pump: { pump_1: 0, pump_2: 0, pump_3: 0 }, hot: Object.fromEntries(HOUSINGS.map((k) => [k, 0])) });
    for (const t of Object.values(this.targets ?? {})) { ctx.combat.unregister(t); t.alive = false; } if (this.cowlCol) this._solid(); this._materials();
  }
  /** Stop every sound of its own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = this.cutter = null; }
  /** Cowl up, drum away, pumps standing: as the layout has it. Nobody is shut in. */
  _solid() { const { arena: A } = this; if (this.here && !this.cowlCol.enabled) A.clearFront(); this.cowlCol.enabled = true; this.drumCol.enabled = false; for (const k of PUMPS) { const c = this.pumpCol[k]; if (this.here && !c.enabled) A.clearOf(PUMP[k][0], PUMP[k][1], 1.6, FLOOR + 1.6); c.enabled = true; } A.G.refreshBounds(); }
  /** The cowl drops into its slot, piece by piece from the middle, and there is the drum. */
  uncowl(now = false) {
    const { rig, arena: A } = this; if (!this.cowlCol.enabled) return; rig.shearer.goal = 0; if (now) { rig.shearer.x = 0; for (const c of rig.cowl) c.reset(1); } A.clearOf(0, -29.5, 1.7, FLOOR + 2.3); this.cowlCol.enabled = false; this.drumCol.enabled = true; A.G.refreshBounds(); this.glow.drumT = 0.35; if (now) return;
    const b = this; this.sound('numberone_cowl_off', { node: rig.loc.center, volume: 1 }); this.script.run((function* () { for (const [i, j] of [[2, 3], [1, 4], [0, 5]]) { for (const k of [i, j]) { rig.cowl[k].target = 1; b.fx('spark_shower', { pos: rig.at(`cowl_${k + 1}`, _v), scale: 1 }); } b.ctx.cameraRig.shake(0.35, { pos: b.center, radius: 60 }); yield 0.35; } })());
  }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; this.targetParts = []; for (const t of Object.values(this.targets)) t.alive = false; this.arena.clear(); this.ctx.enemies.killAll?.('numberone'); this.unlockAll(); this.ctx.events.emit('numberone:dying', { pos: this.center.clone() }); yield* death(this);
    this.active = this.dying = false; this.dead = true; this.stagger(false); for (const t of Object.values(this.targets)) this.ctx.combat.unregister(t); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('numberone:dead', {});
  }
  *_enter(T, horn) {
    const { rig, ctx, glow, lamps: L } = this, b = this; for (const s of SIDES) rig.booms[s].send(rig.booms[s].q * 3.4, 3.4, -23.2, -rig.booms[s].q * 0.25, -0.9, 0.3, 5); this.lamps.last.copy(this.arena.player()); this.script.run((function* () { yield Math.max(0.05, horn); b.signal('pit_boss_1', [3]); rig.jolt.kick(-3); ctx.cameraRig.shake(0.2); })());
    glow.smallT = 1; rig.drumT = 5; rig.shearer.goal = -8; yield T * 0.12; L.by.lamp_l.want = 1; yield T * 0.12; L.by.lamp_r.want = 1; yield T * 0.16; L.by.crown.want = 1; for (const s of ['a', 'b', 'a']) { rig.step[s].kick(6); ctx.cameraRig.shake(0.15); yield T * 0.1; } b.sound('numberone_servo', { node: rig.loc.center, volume: 1 }); for (const s of SIDES) rig.booms[s].send(rig.booms[s].q * 7, 5, -14, 0, -0.4, 0.9, 13); rig.shearer.goal = 8; yield T * 0.22; for (const s of SIDES) rig.booms[s].home(); for (;;) yield 1;
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { if (phase >= 2) for (const k of PUMPS) this._losePump(k, true); if (phase >= 3) { for (const k of HOUSINGS) this._loseHousing(k, true); for (const s of SIDES) this.lamps.kill(`lamp_${s}`); } this.rig.update(1 / 60); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (!k) return; const back = (now, was, lose) => { for (const n in now) if (now[n].alive) { if (!was[n].alive) lose(n); else now[n].hp = now[n].max * clamp01(was[n].hp / was[n].max); } }; if (phase === 1) back(this.pumps, k.pumps, (n) => this._losePump(n, true)); else if (phase === 2) { back(this.housings, k.housings, (n) => this._loseHousing(n, true)); this.lamps.list.forEach((l, i) => { if (!k.lamps[i]) this.lamps.kill(l.name); }); } else this.drumLeft = clamp(k.drum, 1 / 3, 1); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; this.ctx.events.emit('numberone:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */ windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('numberone:attack', { ...extra, name, stage, time, pos: (pos ?? this.center).clone() }); }
  part(name, pos) { this.ctx.events.emit('numberone:part', { name, pos: pos.clone() }); }
  stagger(on) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('numberone:stagger', { on }); }
  /** It speaks in bells: strokes per group. id: the line of script.json that has these strokes, or 'lower' (roof coming down) and 'raise' (roof going back up). */
  signal(id, pattern, extra = null) { this.rig.bell.kick(5); this.ctx.events.emit('numberone:bells', { ...extra, count: pattern.reduce((p, q) => p + q, 0), pattern, id, pos: this.rig.at('horn').clone() }); }
  /** Where it believes the player to be (frame of the face): where they are, or where its lamps last saw them. */
  seen(out = new Vector3()) { return out.copy(this.lamps.lost ? this.lamps.last : this.arena.player()); }

  // ── the room
  bay(id) { return this.props?.get?.(ROOM, id) ?? null; }
  bayDist(id, l) { const r = this.bay(id)?.rect; return r ? Math.hypot((r[0] + r[2]) / 2 - l.x, (r[1] + r[3]) / 2 - l.z) : 99; }
  release(id, warn) { return !!this.props?.release?.(ROOM, id, 'enemy', { warn }); }
  /** Bays that are down, but not the one whose fall the player is standing on, nor the climb to the left bench. */
  fallen() { const l = this.arena.player(); return (this.props?.bays ?? []).filter((b) => b.platform === ROOM && (b.state === 'down' || b.state === 'clearing') && !(b.id === 'f2') && !(this.bayDist(b.id, l) < 2.6 && l.y > FLOOR + 0.6)).map((b) => b.id); }
  /** Three bells: roof and props go back up. */
  raise(ids, some = false) { const done = ids.filter((id) => this.props?.set?.(ROOM, id)); if (!done.length) return false; this.rig.step.a.kick(-5); this.rig.step.b.kick(5); if (this.phase || !some) this.signal('raise', [3]); return true; }
  /** Lock the props of a bay, or let them go. n: a pump or a bay. */
  lock(n, on) { const id = n.startsWith('pump_') ? `p${n.slice(-1)}` : n; if (!!this.locks[id] === on && this.bay(id)?.locked === on) return; this.locks[id] = on; this.props?.lock?.(ROOM, id, on); const r = this.bay(id)?.rect; if (this.active && r) this.ctx.events.emit('numberone:lock', { bay: id, on, pos: this.arena.world((r[0] + r[2]) / 2, FLOOR + 1.3, (r[1] + r[3]) / 2) }); }
  unlockAll() { for (const id of BAYS) { this.props?.lock?.(ROOM, id, false); if (this.locks[id]) this.lock(id, false); } }
  main(on, seconds) { this.lights?.set?.(ROOM, on, seconds, 'numberone'); }
  /** The gate belt: 1 out towards the breaker, -1 in with robots on it. */
  convoyBelt(dir, speed = 0) { const b = this.belts?.get?.(ROOM, 'd'); if (!b) return; if (speed) { this.beltWas ||= b.speed; b.speed = speed; } this.belts.set(ROOM, 'd', dir, 'numberone'); }
  beltDir() { return this.belts?.get?.(ROOM, 'd')?.want ?? 0; }
  /** A bay begins to go. It learns while the first one is still coming down. */
  _going(id) { if (this.active && this.phase === 1 && id[0] === 'p') for (const k of this.pumpsLeft()) if (k.slice(-1) !== id[1]) this.lock(k, true); }
  _fallen(id) {
    if (!this.active || this.dying) return; const pump = `pump_${id[1]}`; if (this.phase === 1 && id[0] === 'p' && this.pumps[pump]?.alive) { this._hurt(pump, this.pumps[pump].hp, this.rig.at(pump).clone()); this._losePump(pump); return; }
    if (this.phase === 2) for (const s of SIDES) if (this.stuck[s] === id) { this.stuck[s] = null; this._pinned(s); } if (this.phase === 3 && id === 'k') this.jolt();
  }
  /** Phase 3: the roof over the drum has come down. Does nothing while the drum is open anyway. */
  jolt() { if (this.phase !== 3 || this.staggered || this.dying) return; this.calm = 0; this.shock = true; }
  /** The roof has come down on a boom: its housings stay open, and have taken a knock. */
  _pinned(s) { const { rig } = this, at = rig.at(`knuckle_${s}`).clone(); rig.booms[s].shake = 3; this.fx('spark_shower', { pos: at, scale: 2 }); this.fx('debris_metal', { pos: at, scale: 2 }); this.boom(at, 'medium', 4); rig.jolt.kick(-5); this.ctx.game.slowmo?.(0.45, 0.35); for (const n of [`slew_${s}`, `knuckle_${s}`]) { const r = this.housings[n]; if (!r.alive) continue; r.free = true; r.open = Infinity; this.ctx.events.emit('numberone:open', { name: n, on: true, time: Infinity, pos: rig.at(n).clone() }); this._housingHit(n, r.max * 0.25, rig.at(n).clone()); } this.script.run(this._reel(2)); }
  *_reel(s) { this.stagger(true); const dim = this.lamps.list.map((l) => l.want); for (const l of this.lamps.list) l.want *= 0.25; yield s; this.lamps.list.forEach((l, i) => { if (l.alive && !this.dying) l.want = Math.max(l.want, dim[i]); }); if (!this.open && !this.dying) this.stagger(false); }

  // ── things that can be shot
  pumpsLeft() { return PUMPS.filter((k) => this.pumps[k].alive); } housingsLeft() { return HOUSINGS.filter((k) => this.housings[k].alive); }
  _opened(name, r, seconds) { const T = seconds / Math.min(1, this.ctx.difficulty.tempo); r.open = T; this.ctx.events.emit('numberone:open', { name, on: true, time: T, pos: this.rig.at(name).clone() }); return T; }
  openPump(k, seconds = 3) { const r = this.pumps[k]; if (r?.alive && !this.dying) this._opened(k, r, seconds); }
  /** Both housings of a boom lie open. Returns for how long. */ openBoom(s, seconds) { for (const n of [`slew_${s}`, `knuckle_${s}`]) { const r = this.housings[n]; if (r.alive && !r.free) this._opened(n, r, seconds); } return seconds / Math.min(1, this.ctx.difficulty.tempo); }
  _targets() {
    const n = (k) => this.rig.get(k), rb = (node, c, s, o = {}) => { const a = jointAt(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone: 'armor', mult: 1, surface: 'armor', ...o }; }, core = { zone: 'core', surface: 'robot', enabled: false };
    const T = (this.targets = {}), mk = (id, node, radius, hitboxes, onDamage, aim) => (T[id] = { id: `numberone_${id}`, name: 'Number One', type: 'numberone', boss: true, team: 'enemy', alive: false, root: n(node), platform: this.arena.G, radius, hitboxes, onDamage: (d) => (d.weapon === 'roof' ? this._spark() : onDamage(d)), aimPoint: aim, blastRadius: 1 });
    mk('hull', 'numberone', 90, [rb('crown', [0, 9, -31.1], [1.9, 1.9, 1]), rb('spout', [0, 3.4, -30.2], [0.9, 1.6, 0.9]), rb('drum', [0, 1.6, -29.2], [2.3, 2.3, 0.7], { part: 'picks' }), ...SIDES.flatMap((s) => { const x = s === 'l' ? -9 : 9; return [rb(`arm_${s}`, [x, 5.6, -27.6], [0.9, 0.9, 6.4]), ...[1, 2, 3, 4].map((i) => rb(`s${i}_${s}`, [x, 5.6, -27.6], [0.8 - i * 0.08, 0.8 - i * 0.08, 7.4])), rb(`knuckle_${s}`, [x, 5.6, -22.5], [0.6, 0.6, 1.4]), rb(`head_${s}`, [x, 5.6, -20.95], [1.1, 1.1, 1.4])]; })], () => this._spark(), (o) => o.copy(this.center));
    for (const k of PUMPS) { const [x, z] = PUMP[k]; mk(k, k, 3, [rb(k, [x, FLOOR + 0.84, z], [2.32, 1.72, 2.32], { part: 'lid' }), rb(k, [x, FLOOR + 0.84, z], [2.32, 1.72, 2.32], { part: 'works', ...core })], (d) => this._pumpHit(k, d), (o) => this.rig.at(k, o)); }
    for (const k of HOUSINGS) { const s = k.slice(-1), x = s === 'l' ? -9 : 9, slew = k[0] === 's', r = slew ? 0.95 : 0.62; mk(k, k, 3, [rb(k, [x, 5.6, slew ? -31.0 : -23.7], [r * 2, r * 2, r * 2], { part: 'shell' }), { node: n(k), type: 'sphere', c: [0, 0, slew ? 0.3 : 0], r: r * 1.05, part: 'works', ...core, mult: 1 }], (d) => this._housingHit(k, d.hitbox?.part === 'works' || (d.type === 'explosive' && this.housings[k].open > 0) ? d.amount : 0, d.point), (o) => this.rig.at(k, o)); }
    for (const s of SIDES) { const k = `lamp_${s}`; mk(k, k, 1.6, [{ node: n(k), type: 'sphere', c: [0, 0, 0], r: 0.52, zone: 'lamp', mult: 1, surface: 'glass', enabled: false }], (d) => this._lampHit(k, d), (o) => this.rig.at(k, o)); }
    mk('drum', 'shearer', 2.6, [rb('shearer', [0, 1.6, -29], [2.3, 2.3, 1.1], { mult: 1, ...core })], (d) => this._drumHit(d), (o) => this.rig.at('drum_c', o));
  }
  _arm() { for (const t of Object.values(this.targets)) { t.alive = true; this.ctx.combat.register(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _pumpHit(k, d) { const r = this.pumps[k]; if (!r.alive || this.phase !== 1 || !(r.open > 0)) return this._spark(); r.hp -= d.amount; this.glow.pump[k] = 2.2; this._hurt(k, d.amount, d.point); if (r.hp <= 0) this._losePump(k); return { dealt: d.amount, killed: !r.alive }; }
  _housingHit(k, amount, point) { const r = this.housings[k]; if (!r.alive || this.phase !== 2 || !(r.open > 0) || !amount) return this._spark(); r.hp -= amount; this.glow.hot[k] = 2.2; this._hurt(k, amount, point); if (r.hp <= 0) this._loseHousing(k); return { dealt: amount, killed: !r.alive }; }
  _lampHit(k, d) { const l = this.lamps.by[k]; if (!l.alive || this.phase !== 2) return this._spark(); l.hp -= d.amount; this._hurt(k, d.amount, d.point); if (l.hp > 0) return { dealt: d.amount, killed: false }; const p = this.rig.at(k).clone(); this.lamps.kill(k); this.targets[k].alive = false; this.fx('lamp_break', { pos: p, scale: 1 }); this.part(k, p); return { dealt: d.amount, killed: true }; }
  _drumHit(d) { if (!this.open || this.phase !== 3) return this._spark(); const least = this.floorLeft / 3; this.drumLeft = Math.max(least, this.drumLeft - d.amount / (HP.drum * this.ctx.difficulty.health)); this.glow.drum = Math.max(this.glow.drum, 3); this._hurt('drum', d.amount, d.point); if (this.drumLeft <= least + 1e-6) { this.drumLeft = least; this.open = false; this.pierced = true; return { dealt: d.amount, killed: least <= 0 }; } return { dealt: d.amount, killed: false }; }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('numberone:hurt', { zone, amount, point: (point ?? this.center).clone() }); }
  /** A pump is gone. It falls in on itself and is no longer in the way. */
  _losePump(k, quiet = false) {
    const r = this.pumps[k], { rig } = this; if (!r.alive) return; r.alive = false; r.hp = r.open = 0; if (this.targets) this.targets[k].alive = false; this.targetParts = this.targetParts.filter((p) => p !== k); const p = rig.at(k).clone(); rig.smash(k); this.lost++; this.lock(k, false); this.pumpCol[k].enabled = false; if (quiet) return;
    this.fx('pump_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.loop('smoke_column', { pos: this.arena.world(PUMP[k][0], FLOOR + 0.6, PUMP[k][1]).clone(), scale: 0.45, platform: this.arena.G }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-4); this.part(k, p); this.supply(true); this.temper = 0; if (this.pumpsLeft().length) this.signal('pit_p1', [3, 3]); if (!this.dying) this.script.run(this._reel(1.6));
  }
  /** A housing is gone. When both of a boom are, it hangs dead from its ring. */
  _loseHousing(k, quiet = false) {
    const r = this.housings[k], { rig } = this, s = k.slice(-1); if (!r.alive) return; r.alive = false; r.hp = r.open = 0; if (this.targets) this.targets[k].alive = false; this.targetParts = this.targetParts.filter((p) => p !== k); const p = rig.at(k).clone(), h = rig.booms[s], out = !this.housings[`slew_${s}`].alive && !this.housings[`knuckle_${s}`].alive; rig.cover[k].target = 1.15; if (out) { h.dead = true; h.own = false; h.limp = 1; } if (quiet) { rig.cover[k].reset(1.15); if (out) h.p.set(h.q * 8.4, 1.5, -22.6); return; }
    this.fx('housing_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.8 }); this.loop('smoke_column', { node: rig.get(k), scale: 0.4 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-4); this.part(k, p); this.supply(true); this.temper = 0; if (this.housingsLeft().length === 2) this.signal('pit_p2', [2]); if (!this.dying && this.housingsLeft().length) this.script.run(this._reel(1.2));
  }

  // ── the rest of the room
  /** Robots of its own: with belt they ride in on the gate belt, anything else comes in at the place farthest from the player. Falls back on the older types while the new ones do not exist. */
  call(type, { belt = false, marker = null } = {}) {
    const { G } = this.arena, go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'numberone', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } }; if (belt) return go(type, { belt: 'd', intro: 'belt', marker: 'face_belt_1' });
    if (!marker) { const l = this.arena.player(), re = type === 'hewer' ? /^face_heavy/ : /^face_(\d+|heavy.*)$/; let best = -1; for (const m of G.markers.values()) if (re.test(m.name)) { const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z); if (d > best && d > 8) { best = d; marker = m.name; } } marker ??= 'face_10'; }
    return go(type, { marker, intro: 'drop' }) ?? (FALLBACK[type] ? go(FALLBACK[type], { marker, intro: 'drop' }) : null);
  }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'numberone' && (!type || e.type === type || e.type === FALLBACK[type])) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the district, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of this.ctx.combat.targets) { if (!t.alive || t.team !== 'enemy' || t.boss || t.platform !== G || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DOWN.clone(), zone: 'body', weapon, team: 'neutral', source: 'numberone', type: 'melee', impulse: 14 }); } }
  /** Ammunition and a repair kit shaken out of the roof, near the player. */
  supply(reward = false) { const { arena: A } = this, l = A.player().clone(), P = this.ctx.weapons.pickups; if (!P?.spawn) return; const y = l.y > G1 - 1 ? G1 : FLOOR; let x = clamp(l.x * 0.92, -20.5, 20.5), z = clamp(l.z + (l.z > 0 ? -2.5 : 2.5), -23, 29); if (!A.clearAt(x, z, y, 0.8)) { x = l.x; z = l.z; } const drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(x + i * 0.9, y + 1.8, z) }); drop('ammo', 0); if (reward) { drop('ammo', 1); if (this.ctx.player.health < 70) drop('health', -1); } }

  // ── effects and sound. The audio module answers numberone:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'numberone', normal: UP.clone() }); }

  // ── every tick
  update(dt) {
    const { rig, glow: G } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.script.update(dt); if (!this.active && !this.awake && !this.dead) this._idle(); if (this.active && !this.dying && !this.idle) this._mood(dt); this._parts(dt); rig.update(dt); this.lamps.update(dt); this._where(); G.small = damp(G.small, G.smallT, 3, dt); G.drum = damp(G.drum, G.drumT, 5, dt); this._materials();
    if (this.awake && !this.dead && !this.dying) { this.voice ??= this.hum('numberone_loop', { node: rig.loc.center, volume: 0.6 }); this.cutter ??= this.hum('numberone_shearer_loop', { node: rig.get('shearer'), volume: 0.7 }); }
  }
  /** Nobody has come yet: it works. The props over the pumps and the drum hold until the fight begins, whoever shoots at them. */
  _idle() { const S = this.rig.shearer; if (Math.abs(S.x - S.goal) < 0.4) S.goal = S.goal > 0 ? -16 : 16; S.max = 2.2; this.rig.drumT = 4; for (const id of BAYS) if (this.bay(id)?.locked === false) this.props.lock(ROOM, id, true); }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); }
  /** Lids and shells open and shut. */
  _parts(dt) {
    const g = this.glow, { rig } = this, tick = (r, name) => { if (!(r.open > 0) || r.free) return; r.open -= dt; if (r.open <= 0) { r.open = 0; if (r.alive) this.ctx.events.emit('numberone:open', { name, on: false, time: 0, pos: rig.at(name).clone() }); } };
    for (const k of PUMPS) { const r = this.pumps[k]; tick(r, k); rig.pumps[k].lid.target = r.open > 0 ? 1 : 0; if (r.alive) rig.pumps[k].vT = this.active ? (this.locks[`p${k.slice(-1)}`] ? 16 : 9) : 5; g.pump[k] = damp(g.pump[k], !r.alive ? 0 : r.open > 0 ? 1.2 : this.phase === 1 ? 0.12 : 0.03, 6, dt); const [lid, works] = this.targets[k].hitboxes; works.enabled = r.open > 0; lid.enabled = !works.enabled; }
    for (const k of HOUSINGS) { const r = this.housings[k]; tick(r, k); if (r.alive) rig.cover[k].target = r.open > 0 ? 1 : 0; g.hot[k] = damp(g.hot[k], !r.alive ? 0 : r.open > 0 ? 1.2 : this.phase === 2 ? 0.08 : 0.02, 7, dt); const [shell, works] = this.targets[k].hitboxes; works.enabled = r.open > 0; shell.enabled = !works.enabled; }
    for (const s of SIDES) this.targets[`lamp_${s}`].hitboxes[0].enabled = this.phase === 2 && this.lamps.by[`lamp_${s}`].alive; this.targets.drum.hitboxes[0].enabled = this.open; this.targets.hull.hitboxes[2].enabled = !this.open && !this.cowlCol.enabled;
  }
  /** Left alone it gets impatient: shorter pauses, more blocks, more robots. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 36 && this.temper < 3) { this.calm = 0; this.temper++; this.signal('rage', [1, 1, 1, 1], { count: false }); this.rig.jolt.kick(-4); this.tell('rage', 'start', 0); if (this.count() < 2 + this.temper) this.call('drudge'); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() {
    const g = this.glow, L = lamps, by = this.lamps.by; L.uClock.value = this.rig.t; L.uEye.value.set(by.lamp_l.level, by.crown.level, by.lamp_r.level); L.uHot.value.set(g.hot.slew_l, g.hot.knuckle_l, g.hot.slew_r, g.hot.knuckle_r); L.uPump.value.set(g.pump.pump_1, g.pump.pump_2, g.pump.pump_3); L.uDrum.value = g.drum; L.uSmall.value = g.small;
    room.uMain.value = this.here ? (this.lights?.mains?.find((m) => idOf(m) === ROOM)?.level ?? 1) : 1; room.uHeat.value = Math.min(3, g.drum) * 0.9; this.rig.at('drum_c', room.uDrumAt.value).z += 1.2;
  }

  // ── for tests and tuning
  /** Run one attack on its own: 'blocks', 'strike', 'sweep', 'rob', 'feed', 'rows', 'fan', 'volley', 'choke'. Start with sandbox(phase). */
  attack(name, o = {}) { const f = P1[name] ?? BM[name] ?? P3[name] ?? P2[name]; return this.script.run(f(this, o)); }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) {
    this._clear(); this.awake = this.active = this.touched = true; this._arm(); this._setup(phase); this.belts?.setActive?.(ROOM, true); this.raise(this.fallen(), true); this.phase = phase; this.idle = true; this._wake(); this.main(phase !== 2, 0); if (phase === 3) { this.uncowl(true); } this.targetParts = phase === 1 ? this.pumpsLeft() : phase === 2 ? this.housingsLeft() : []; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._where(); return this;
  }
}
export { HOUSINGS, LAMP_HP, FRONT, RIG };
export function create(ctx) { ctx.assets.loadModel('numberone/numberone'); return new NumberOne(ctx); }
